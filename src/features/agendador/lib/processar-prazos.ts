import { processarInatividadeDosAtendimentos } from '@/features/atendimentos/lib/atendimentos-parados'
import { expirarConvitesVencidos } from '@/features/atendimentos/lib/convites'
import { processarEnviosPendentes } from '@/features/notificacoes/lib/processar-envios'
import { processarAvisosDePrazo } from '@/features/notificacoes/lib/avisos-de-prazo'
import { processarOportunidadesVencidas } from '@/features/oportunidades/lib/processar-vencidas'
import { reconciliarCobrancasPix } from '@/features/pagamentos/lib/webhook-efi'
import { prepararMensalidadesDosPlanos } from '@/features/assinaturas/lib/mensalidades'
import { conferirCopiasDoCofre } from '@/features/emissor-fiscal/lib/cofre'
import { processarLembretesDeConsultoria } from './processar-lembretes-consultoria'

/**
 * O que uma execução do agendador fez.
 *
 * Só números e nomes de rotina. Nada daqui identifica Cliente, prestador,
 * Atendimento ou solicitação: o resumo existe para responder "rodou? demorou
 * quanto? processou o quê?", e essas três perguntas não precisam de dado
 * pessoal para serem respondidas.
 */
export type ResumoDoAgendador = {
  duracaoMs: number
  oportunidadesExpiradas: number
  avisosDeExpiracao: number
  convitesExpirados: number
  avisosDePrazo: number
  /** Lembretes de consultoria emitidos (soma dos dois lados). */
  lembretesDeConsultoria: number
  /** Avisos de inatividade emitidos (3 e 7 dias) e casos levados à revisão (14). */
  inatividade: { lembretes: number; inativos: number; emRevisao: number }
  /** Cobranças Pix vencidas conferidas na Efí (rede de segurança do webhook). */
  cobrancasPixConferidas: number
  /** Mensalidades de planos mensais disponibilizadas e meses pagos iniciados. */
  mensalidades: { criadas: number; iniciadas: number }
  /** E-mails de aviso recuperados da fila. */
  emailsDeAviso: number
  /** Rotinas que falharam, pelo nome. A causa vai para o log do servidor. */
  falhas: string[]
}

/** Uma rotina temporal, com o nome que aparece no resumo e no log. */
type Rotina<T> = {
  nome: string
  executar: () => Promise<T>
}

/**
 * Executa uma rotina sem deixar que a falha dela derrube as outras.
 *
 * Falha parcial é o caso normal de um agendador: uma consulta que estourou o
 * tempo não pode impedir que os avisos de prazo saiam. O erro **não** é
 * engolido — ele vai para o log do servidor com o nome da rotina, e o nome
 * volta no resumo para que a resposta do endpoint já diga o que não rodou.
 */
async function isolar<T>(rotina: Rotina<T>, padrao: T, falhas: string[]) {
  try {
    return await rotina.executar()
  } catch (erro) {
    falhas.push(rotina.nome)
    console.error('[AGENDADOR]', {
      rotina: rotina.nome,
      nome: erro instanceof Error ? erro.name : 'Erro desconhecido',
      mensagem: erro instanceof Error ? erro.message : undefined,
    })
    return padrao
  }
}

/**
 * A varredura temporal da plataforma.
 *
 * ## Uma rotina, e não uma por regra
 *
 * As três coisas que dependem do relógio na Vincis — solicitações vencidas,
 * convites vencidos e prazos de Atendimento — têm a mesma cadência natural
 * (horas e dias) e o mesmo custo (uma consulta indexada cada). Três agendamentos
 * separados seriam três lugares para configurar, três para monitorar e três
 * para esquecer. Quando alguma delas precisar de outra frequência, é aqui que a
 * separação nasce.
 *
 * ## O que ela **não** faz
 *
 * Não valida tempo no lugar de ninguém. As Server Actions continuam recusando
 * proposta vencida, contraproposta de solicitação expirada e pagamento fora do
 * prazo por conta própria, comparando o relógio na hora da escrita. Esta rotina
 * **materializa** estado e emite os avisos que dependem do relógio; entre duas
 * execuções, a corretude continua sendo das transações.
 *
 * ## Idempotência
 *
 * Nenhuma das três produz efeito diferente quando executada duas vezes: as duas
 * expirações filtram pelo estado que vão mudar, e os dois tipos de aviso levam
 * chave de deduplicação conferida pelo índice único de `notificacoes`. Duas
 * execuções concorrentes disputam as mesmas linhas no banco, e o `returning` do
 * `UPDATE` decide qual delas avisa.
 *
 * `agora` é injetável para os testes conseguirem simular vencimento sem esperar
 * o relógio — em produção é sempre a hora do servidor, em UTC, comparada com
 * `timestamp` do Postgres.
 */
export async function processarPrazos(agora = new Date()): Promise<ResumoDoAgendador> {
  const inicio = Date.now()
  const falhas: string[] = []

  const oportunidades = await isolar(
    {
      nome: 'oportunidades-vencidas',
      executar: () => processarOportunidadesVencidas(agora),
    },
    { expiradas: 0, avisos: 0 },
    falhas,
  )

  const convitesExpirados = await isolar(
    { nome: 'convites-vencidos', executar: () => expirarConvitesVencidos() },
    0,
    falhas,
  )

  const avisosDePrazo = await isolar(
    { nome: 'avisos-de-prazo', executar: () => processarAvisosDePrazo(agora) },
    0,
    falhas,
  )

  /**
   * Os lembretes das consultorias.
   *
   * Entram na rotina que já existe em vez de ganharem um cron próprio: é o
   * mesmo endpoint, a mesma autorização e o mesmo isolamento de falhas, e um
   * segundo agendamento seria mais uma coisa para configurar, monitorar e
   * esquecer. Como todas as rotinas daqui, esta é idempotente — repetir o
   * disparo não repete o aviso.
   */
  const lembretesDeConsultoria = await isolar(
    {
      nome: 'lembretes-consultoria',
      executar: () => processarLembretesDeConsultoria(agora),
    },
    0,
    falhas,
  )

  /**
   * A reconciliação das cobranças Pix.
   *
   * Rede de segurança do webhook: Pix vencido ainda sem desfecho é conferido
   * na Efí — pago vira confirmado, não pago vira expirado. Mesmo motivo dos
   * lembretes para morar aqui: endpoint, autorização e isolamento já existem.
   */
  const cobrancasPix = await isolar(
    { nome: 'reconciliar-cobrancas-pix', executar: () => reconciliarCobrancasPix(agora) },
    { consultadas: 0, pagas: 0, encerradas: 0 },
    falhas,
  )

  /**
   * A régua de inatividade dos Atendimentos (3, 7 e 14 dias sem interação).
   *
   * Mesmo endpoint e mesmo isolamento das demais. Idempotente pela chave do
   * aviso — repetir o disparo no mesmo dia não repete notificação. Não muda
   * status, não cancela e não estorna: só avisa quem precisa agir.
   */
  const inatividade = await isolar(
    { nome: 'inatividade-atendimentos', executar: () => processarInatividadeDosAtendimentos(agora) },
    { analisados: 0, lembretes: 0, inativos: 0, emRevisao: 0 },
    falhas,
  )

  /**
   * A renovação dos planos mensais.
   *
   * Disponibiliza o mês seguinte quando a janela de antecedência abre e põe em
   * andamento o mês pago cujo período começou. Não cobra, não debita e não
   * cancela ninguém: o cliente paga pelo Pix em "Meus planos". Idempotente —
   * a trava da assinatura e o índice único do mês impedem duplicar.
   */
  const mensalidades = await isolar(
    { nome: 'mensalidades-planos', executar: () => prepararMensalidadesDosPlanos(agora) },
    { analisadas: 0, criadas: 0, iniciadas: 0, falhas: 0 },
    falhas,
  )
  if (mensalidades.falhas > 0) falhas.push('mensalidades-planos')

  /**
   * As cópias do cofre dos certificados.
   *
   * Só confere se chegou cópia recente e avisa a Gestão quando não chegou.
   * Sem o cofre configurado, não faz nada. Cópia atrasada conta como falha,
   * para aparecer também no painel de execuções.
   */
  const cofre = await isolar(
    { nome: 'copias-do-cofre', executar: () => conferirCopiasDoCofre(agora) },
    { emDia: true, avisos: 0 },
    falhas,
  )
  if (!cofre.emDia) falhas.push('copias-do-cofre')

  /**
   * Os e-mails de aviso que ficaram para trás.
   *
   * O envio normal acontece logo após a publicação; aqui entra só o que falhou
   * ou esperou a cota do dia seguinte. Por último, porque é o único que espera
   * um provedor em sequência.
   */
  const emails = await isolar(
    { nome: 'emails-de-aviso', executar: () => processarEnviosPendentes({ prazoMs: 20_000 }) },
    { enviados: 0, cancelados: 0, falhas: 0 },
    falhas,
  )

  return {
    duracaoMs: Date.now() - inicio,
    oportunidadesExpiradas: oportunidades.expiradas,
    avisosDeExpiracao: oportunidades.avisos,
    convitesExpirados,
    avisosDePrazo,
    lembretesDeConsultoria,
    inatividade: {
      lembretes: inatividade.lembretes,
      inativos: inatividade.inativos,
      emRevisao: inatividade.emRevisao,
    },
    cobrancasPixConferidas: cobrancasPix.consultadas,
    mensalidades: { criadas: mensalidades.criadas, iniciadas: mensalidades.iniciadas },
    emailsDeAviso: emails.enviados,
    falhas,
  }
}
