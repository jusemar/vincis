import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { atendimentos, contratacoesServico, servicos } from '@/db/schema'
import { garantirAtendimentoDaContratacao } from '@/features/atendimentos/lib/criar-atendimento-da-contratacao'
import type { ExecutorDb, TransacaoDb } from '@/features/atendimentos/lib/executor'
import { garantirClienteNaCarteira } from '@/features/clientes/lib/garantir-cliente-na-carteira'
import { TIPOS_NOTIFICACAO } from '@/features/notificacoes/constants/notificacao'
import { emitirNotificacoes, resumirTexto } from '@/features/notificacoes/lib/emitir'
import { servicoGratuito } from './formatar-preco'

/** A contratação viva deste serviço por este Cliente, se houver. Uma por vez. */
export async function buscarContratacaoViva(executor: ExecutorDb, servicoId: string, clienteUsuarioId: string) {
  const [viva] = await executor
    .select({ atendimentoId: atendimentos.id, protocolo: atendimentos.protocolo })
    .from(contratacoesServico)
    .leftJoin(atendimentos, eq(atendimentos.contratacaoId, contratacoesServico.id))
    .where(
      and(
        eq(contratacoesServico.servicoId, servicoId),
        eq(contratacoesServico.clienteUsuarioId, clienteUsuarioId),
        inArray(contratacoesServico.status, ['pendente', 'em_andamento', 'aguardando_orcamento']),
      ),
    )
    .limit(1)
  return viva
}

/**
 * Uma contratação por vez deste serviço por este Cliente, paga ou gratuita.
 * Vale até o fim da transação; confira `buscarContratacaoViva` depois dela.
 */
export async function travarContratacao(tx: TransacaoDb, servicoId: string, clienteUsuarioId: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('contratacao_servico'), hashtext(${`${servicoId}:${clienteUsuarioId}`}))`,
  )
}

/**
 * Contratação de um serviço **gratuito**: a mesma contratação e o mesmo
 * Atendimento do serviço pago, sem a cobrança.
 *
 * Não há Pix, repasse, comissão nem lançamento: `cobranca_id` e o retrato de
 * comissão ficam nulos, que é como o resto do sistema já reconhece "sem
 * pagamento" (repasses e a jornada do Atendimento partem da cobrança).
 *
 * No serviço pago quem impede a duplicidade é a unicidade da cobrança. Aqui não
 * há cobrança, então uma trava por serviço e Cliente faz esse papel, e a regra
 * é conferida de novo dentro dela: dois cliques criam um Atendimento só.
 */
export async function criarContratacaoGratuita(dados: {
  servicoId: string
  clienteUsuarioId: string
  mensagem: string
}): Promise<
  | { situacao: 'criada'; atendimentoId: string; protocolo: string }
  | { situacao: 'ja_contratado'; atendimentoId: string | null; protocolo: string | null }
  | { situacao: 'indisponivel' }
> {
  const resultado = await db.transaction(async (tx) => {
    await travarContratacao(tx, dados.servicoId, dados.clienteUsuarioId)
    const viva = await buscarContratacaoViva(tx, dados.servicoId, dados.clienteUsuarioId)
    if (viva) return { situacao: 'ja_contratado' as const, ...viva }

    // Travado até o fim: o preço não muda entre a conferência e a gravação.
    const [servico] = await tx.select().from(servicos).where(eq(servicos.id, dados.servicoId)).limit(1).for('share')
    if (!servico?.ativo || !servico.publico || !servicoGratuito(servico)) return { situacao: 'indisponivel' as const }

    const clienteCarteiraId = await garantirClienteNaCarteira(tx, {
      prestadorId: servico.prestadorId,
      clienteUsuarioId: dados.clienteUsuarioId,
    })
    const [contratacao] = await tx
      .insert(contratacoesServico)
      .values({
        servicoId: servico.id,
        prestadorId: servico.prestadorId,
        clienteUsuarioId: dados.clienteUsuarioId,
        clienteCarteiraId,
        nomeServicoSnapshot: servico.nome,
        modeloPrecoSnapshot: servico.modeloPreco,
        valorSnapshotCentavos: 0,
        prazoEstimadoDias: servico.prazoEstimadoDias,
        status: 'pendente',
      })
      .returning({ id: contratacoesServico.id })
    const atendimento = await garantirAtendimentoDaContratacao(tx, contratacao.id, dados.mensagem || null)
    return { situacao: 'criada' as const, atendimentoId: atendimento.id, protocolo: atendimento.protocolo, servico }
  })
  if (resultado.situacao !== 'criada') return resultado

  const { atendimentoId, protocolo, servico } = resultado
  await emitirNotificacoes(db, {
    destinatarios: [servico.prestadorId],
    autorId: dados.clienteUsuarioId,
    tipo: TIPOS_NOTIFICACAO.servicoGratuitoSolicitado,
    titulo: 'Serviço gratuito solicitado',
    resumo: resumirTexto(`${protocolo} · ${servico.nome}`, 200),
    recursoTipo: 'atendimento',
    recursoId: atendimentoId,
    atendimentoId,
    protocolo,
    destino: { pagina: 'atendimentos', atendimento: protocolo },
    chaveDedupe: `${TIPOS_NOTIFICACAO.servicoGratuitoSolicitado}:${atendimentoId}`,
  })
  return { situacao: 'criada', atendimentoId, protocolo }
}
