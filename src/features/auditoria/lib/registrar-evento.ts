import type { PgTransaction } from 'drizzle-orm/pg-core'
import { db } from '@/db/connection'
import { eventosAuditoria } from '@/db/schema'

/**
 * Ações auditadas da plataforma. Lista fechada para que o nome do evento não
 * varie entre chamadas e as consultas de auditoria continuem confiáveis.
 */
export const ACOES_AUDITORIA = {
  googleInicio: 'google_inicio',
  googleRetorno: 'google_retorno',
  googleLogin: 'google_login',
  googleVinculoSolicitado: 'google_vinculo_codigo_solicitado',
  googleVinculoErro: 'google_vinculo_codigo_incorreto',
  googleVinculado: 'google_vinculado',
  contaCriadaPorGoogle: 'conta_criada_por_google',
  googleDesvinculado: 'google_desvinculado',
  googleDesvinculoErro: 'google_desvinculo_senha_incorreta',
  senhaCriacaoSolicitada: 'senha_criacao_codigo_solicitado',
  senhaCriacaoErro: 'senha_criacao_codigo_incorreto',
  senhaCriada: 'senha_criada_na_conta',
  contaVerificadaViaWhatsappGestao: 'conta_verificada_via_whatsapp_gestao',
  atendimentoCriado: 'atendimento_criado',
  arquivoAnexadoAoAtendimento: 'arquivo_anexado_ao_atendimento',
  atendimentoConcluido: 'atendimento_concluido',
  atendimentoAvaliado: 'atendimento_avaliado',
  ajusteSolicitado: 'ajuste_solicitado',
  ajusteAnalisado: 'ajuste_analisado',
  atendimentoReaberto: 'atendimento_reaberto',
  oportunidadeCriada: 'oportunidade_criada',
  /** Aviso externo ligado ou desligado, pelo perfil ou pelo link do e-mail. */
  preferenciaNotificacaoAlterada: 'preferencia_notificacao_alterada',
  propostaOportunidadeEnviada: 'proposta_oportunidade_enviada',
  propostaOportunidadeAceita: 'proposta_oportunidade_aceita',
  contrapropostaCriada: 'contraproposta_oportunidade_criada',
  contrapropostaAceita: 'contraproposta_oportunidade_aceita',
  contrapropostaRecusada: 'contraproposta_oportunidade_recusada',
  /** O Profissional disse "quero conversar" — o aceite do fluxo direto. */
  interesseOportunidadeConfirmado: 'interesse_oportunidade_confirmado',
  /** Pagamento **simulado** aprovado. O nome diz o que é, no próprio registro. */
  pagamentoSimuladoAprovado: 'pagamento_simulado_aprovado',
  /** Cobrança Pix real emitida na Efí. Ainda não é dinheiro. */
  cobrancaPixCriada: 'cobranca_pix_criada',
  /** A Efí confirmou o Pix, conferido por consulta autenticada. */
  pagamentoPixConfirmado: 'pagamento_pix_confirmado',
  /** Dinheiro recebido sem efeito possível — exige estorno manual. */
  pagamentoPixEmConflito: 'pagamento_pix_conflito',
  /** A Gestão encerrou um Atendimento parado. Sem efeito financeiro. */
  atendimentoEncerradoSemConclusao: 'atendimento_encerrado_sem_conclusao',
  /** Ciclo pós-agendamento da Consultoria: desfeita, ou movida de horário. */
  consultoriaCancelada: 'consultoria_cancelada',
  consultoriaRemarcada: 'consultoria_remarcada',
  consultoriaConcluida: 'consultoria_concluida',
  /** O Profissional mexeu na própria agenda: faixas, bloqueios, preço, duração. */
  agendaConsultoriaAlterada: 'agenda_consultoria_alterada',
  /** O Gestor alterou a precificação dos planos da plataforma. */
  precificacaoAlterada: 'precificacao_alterada',
  /** O Profissional gravou o rascunho da própria tabela de preços. */
  precificacaoProfissionalSalva: 'precificacao_profissional_salva',
  /** O Profissional publicou (ou tirou do ar) a própria tabela de preços. */
  precificacaoProfissionalPublicada: 'precificacao_profissional_publicada',
  modeloContratacaoAlterado: 'modelo_contratacao_alterado',
  contadorResponsavelAlterado: 'contador_responsavel_alterado',
  comissaoServicosAvulsosAlterada: 'comissao_servicos_avulsos_alterada',
  /** A Gestão registrou o repasse manual da parte do profissional. */
  repasseProfissionalRegistrado: 'repasse_profissional_registrado',
  /** A Gestão cadastrou o webhook Pix da Vincis na Efí (sem token nem chave nos metadados). */
  webhookEfiCadastrado: 'webhook_efi_cadastrado',
  capacidadeContadorAlterada: 'capacidade_contador_alterada',
  /**
   * O Gestor alterou um prazo do Programa de Parceiros.
   *
   * Auditado desde o primeiro dia porque este número vai lastrear comissão: uma
   * atribuição contestada precisa poder ser explicada por quem mudou o quê e
   * quando, e `updated_at` só guarda o último toque.
   */
  prazoParceiroAlterado: 'prazo_parceiro_alterado',
  /**
   * O parceiro pediu para sacar o saldo disponível.
   *
   * Auditado desde o primeiro pedido porque é o momento em que dinheiro real
   * fica reservado: os metadados guardam o valor e **quais comissões** o
   * sustentam, para que uma contestação futura possa ser respondida sem
   * depender de reconstruir a conta.
   */
  saqueParceiroSolicitado: 'saque_parceiro_solicitado',
  /**
   * A Gestão registrou que pagou um saque.
   *
   * O pagamento acontece **fora** da Vincis — a plataforma não move dinheiro.
   * Esta trilha guarda quem registrou, quanto e quais comissões foram quitadas,
   * que é exatamente o que uma conferência posterior precisa reconstruir.
   */
  saqueParceiroPago: 'saque_parceiro_pago',
  /**
   * A Gestão encerrou um saque sem pagá-lo, devolvendo o valor ao parceiro.
   *
   * Guarda o motivo, quando houver, e as comissões liberadas: é o registro que
   * explica por que um saldo que estava reservado voltou a aparecer.
   */
  saqueParceiroRecusado: 'saque_parceiro_recusado',
  /**
   * O parceiro trocou os dados para onde recebe.
   *
   * Guarda o tipo da chave e os quatro últimos dígitos — nunca a chave inteira:
   * a trilha tem outra regra de acesso, e repetir o dado pessoal aqui o
   * espalharia de graça. É o bastante para reconstituir "quando mudou e para
   * qual formato".
   */
  recebimentoParceiroAlterado: 'recebimento_parceiro_alterado',
  /**
   * O cliente contratou um plano da própria Vincis em `/precos`.
   *
   * Registra o ato comercial — plano, período e valores congelados —, não um
   * pagamento: a assinatura nasce aguardando pagamento, e é assim que a trilha
   * a descreve.
   */
  assinaturaVincisContratada: 'assinatura_vincis_contratada',
  /**
   * Dinheiro confirmado para uma assinatura, por origem financeira válida.
   * Registra provedor, valor e meses cobertos — nunca identificador ou dado
   * sensível de gateway.
   */
  assinaturaPagamentoConfirmado: 'assinatura_pagamento_confirmado',
  /** O primeiro pagamento confirmado começou a vigência do contrato. */
  assinaturaAtivada: 'assinatura_ativada',
  /** O dinheiro confirmado de uma assinatura voltou. */
  assinaturaPagamentoEstornado: 'assinatura_pagamento_estornado',
  /** O plano recorrente foi cancelado (pelo cliente ou pela Gestão). */
  assinaturaCancelada: 'assinatura_cancelada',
  /** A primeira assinatura da conta nasceu sob o parceiro que a originou. */
  assinaturaAtribuidaParceiro: 'assinatura_atribuida_parceiro',
  /** Um mês de assinatura foi prestado. */
  competenciaAssinaturaCumprida: 'competencia_assinatura_cumprida',
  /** O mês seguinte do plano mensal foi disponibilizado para pagamento (renovação). */
  mensalidadeDisponibilizada: 'mensalidade_disponibilizada',
  /** Mês cumprido e pago: a comissão recorrente nasceu, disponível. */
  comissaoRecorrenteCriada: 'comissao_recorrente_criada',
  /** O pagamento do mês foi estornado antes de a comissão ser paga. */
  comissaoRecorrenteCanceladaPorEstorno: 'comissao_recorrente_cancelada_estorno',
  /** O pagamento do mês foi estornado depois de a comissão ser paga. */
  comissaoRecorrentePagaComEstorno: 'comissao_recorrente_paga_estorno',
  /** Um saque solicitado perdeu comissão por estorno e teve o valor refeito. */
  saqueParceiroAjustadoPorEstorno: 'saque_parceiro_ajustado_estorno',
  /** Um saque solicitado perdeu a última comissão por estorno. */
  saqueParceiroCanceladoPorEstorno: 'saque_parceiro_cancelado_estorno',
  /** A Gestão publicou uma nova versão da configuração de níveis. */
  parceiroNiveisConfigurados: 'parceiro_niveis_configurados',
  /** O nível de um parceiro mudou — subida, queda ou efeito de configuração. */
  parceiroNivelAlterado: 'parceiro_nivel_alterado',
  /** A Gestão criou, editou, publicou ou cancelou uma campanha de parceiros. */
  campanhaParceiroCriada: 'campanha_parceiro_criada',
  campanhaParceiroEditada: 'campanha_parceiro_editada',
  campanhaParceiroPublicada: 'campanha_parceiro_publicada',
  campanhaParceiroCancelada: 'campanha_parceiro_cancelada',
  /** Meta atingida com fatos válidos: recompensa gerada. */
  recompensaCampanhaConcedida: 'recompensa_campanha_concedida',
  /** A meta deixou de estar sustentada antes do pagamento: recompensa desfeita. */
  recompensaCampanhaRevertida: 'recompensa_campanha_revertida',
  /** A meta deixou de estar sustentada depois do pagamento: compensação pendente. */
  recompensaCampanhaPagaInvalidada: 'recompensa_campanha_paga_invalidada',
  pontosParceiroCreditados: 'pontos_parceiro_creditados',
  pontosParceiroRevertidos: 'pontos_parceiro_revertidos',
  /**
   * Central Fiscal. Os metadados passam por
   * `features/documentos-fiscais/lib/auditoria` — nunca XML, itens, partes ou
   * valores do documento.
   */
  documentoFiscalEnviado: 'documento_fiscal_enviado',
  documentoFiscalProcessado: 'documento_fiscal_processado',
  documentoFiscalVisualizado: 'documento_fiscal_visualizado',
  documentoFiscalBaixado: 'documento_fiscal_baixado',
  documentoFiscalRevisado: 'documento_fiscal_revisado',
  documentoFiscalAlterado: 'documento_fiscal_alterado',
  documentoFiscalExcluido: 'documento_fiscal_excluido',
  /** Conteúdo fiscal saiu para serviço externo (OCR, integração). */
  documentoFiscalEnviadoServicoExterno: 'documento_fiscal_enviado_servico_externo',
  /**
   * CMS institucional — só o Gestor escreve. Os metadados levam slug, status
   * e a operação, nunca o conteúdo da página.
   */
  cmsPaginaCriada: 'cms_pagina_criada',
  cmsPaginaEditada: 'cms_pagina_editada',
  cmsPaginaPublicada: 'cms_pagina_publicada',
  cmsPaginaDespublicada: 'cms_pagina_despublicada',
  cmsPaginaArquivada: 'cms_pagina_arquivada',
  /** Grupo ou item de navegação criado, editado, ligado/desligado ou reordenado. */
  cmsNavegacaoAlterada: 'cms_navegacao_alterada',
  /** Card da Home criado, editado, ligado/desligado, reordenado ou excluído (lógico). */
  cmsCardHomeAlterado: 'cms_card_home_alterado',
  /**
   * Central de Conhecimento. Metadados: versão, slug e a observação da Gestão
   * — nunca o texto do artigo, que está na própria versão.
   */
  conhecimentoArtigoCriado: 'conhecimento_artigo_criado',
  conhecimentoArtigoEnviado: 'conhecimento_artigo_enviado',
  conhecimentoArtigoEnvioCancelado: 'conhecimento_artigo_envio_cancelado',
  conhecimentoArtigoAprovado: 'conhecimento_artigo_aprovado',
  conhecimentoArtigoDevolvido: 'conhecimento_artigo_devolvido',
  conhecimentoArtigoRejeitado: 'conhecimento_artigo_rejeitado',
  conhecimentoArtigoDespublicado: 'conhecimento_artigo_despublicado',
  conhecimentoArtigoRepublicado: 'conhecimento_artigo_republicado',
  conhecimentoArtigoArquivado: 'conhecimento_artigo_arquivado',
  conhecimentoArtigoDestaqueAlterado: 'conhecimento_artigo_destaque_alterado',
  conhecimentoRevisaoDescartada: 'conhecimento_revisao_descartada',
  conhecimentoImagemEnviada: 'conhecimento_imagem_enviada',
  conhecimentoCategoriaAlterada: 'conhecimento_categoria_alterada',
  /** Artigo escolhido (ou retirado) para um card da Home. O card original não muda. */
  conhecimentoDestaqueHomeAlterado: 'conhecimento_destaque_home_alterado',
  /** Gestão retirou (ou devolveu) um perfil da vitrine pública. Nada é apagado. */
  perfilVitrineOcultado: 'perfil_vitrine_ocultado',
  perfilVitrineReexibido: 'perfil_vitrine_reexibido',
  /** Gestão trocou a identidade pública (pessoal × equipe Vincis). Não mexe em permissões. */
  identidadePublicaAlterada: 'identidade_publica_alterada',
  // Pedido de recuperação de senha (e-mail ou SMS): auditoria e base dos limites por IP/identificador.
  recuperacaoSenhaSolicitada: 'recuperacao_senha_solicitada',
  // Código de recuperação por SMS: erro (base do limite de tentativas) e acerto.
  recuperacaoSenhaCodigoIncorreto: 'recuperacao_senha_codigo_incorreto',
  recuperacaoSenhaCodigoValidado: 'recuperacao_senha_codigo_validado',
  // Cadastro por celular (código por SMS) e e-mail adicionado depois.
  cadastroCelularSolicitado: 'cadastro_celular_solicitado',
  cadastroCelularCodigoIncorreto: 'cadastro_celular_codigo_incorreto',
  cadastroCelularCodigoValidado: 'cadastro_celular_codigo_validado',
  contaCriadaPorCelular: 'conta_criada_por_celular',
  emailAdicionalSolicitado: 'email_adicional_solicitado',
  emailAdicionalConfirmado: 'email_adicional_confirmado',
  // Verificação do celular pelo próprio usuário (código por SMS na área logada).
  verificacaoCelularSolicitada: 'verificacao_celular_solicitada',
  verificacaoCelularCodigoIncorreto: 'verificacao_celular_codigo_incorreto',
  celularVerificadoPorSms: 'celular_verificado_por_sms',
  // Emissor de NFS-e: quem pode agir por cada empresa. Os atos fiscais ficam no banco fiscal.
  empresaFiscalAberta: 'empresa_fiscal_aberta',
  empresaFiscalComprovada: 'empresa_fiscal_comprovada',
  empresaFiscalConflito: 'empresa_fiscal_cnpj_em_conflito',
  acessoFiscalConvidado: 'acesso_fiscal_convidado',
  acessoFiscalAceito: 'acesso_fiscal_aceito',
  acessoFiscalRecusado: 'acesso_fiscal_recusado',
  acessoFiscalAlterado: 'acesso_fiscal_alterado',
  acessoFiscalRevogado: 'acesso_fiscal_revogado',
  // Cofre dos certificados: abertura e cópias. Sem empresa, porque o cofre é um só.
  cofreFiscalAberto: 'cofre_fiscal_metade_entregue',
  cofreFiscalCopiado: 'cofre_fiscal_copiado',
} as const

export type AcaoAuditoria =
  (typeof ACOES_AUDITORIA)[keyof typeof ACOES_AUDITORIA]

type Executor = Pick<typeof db, 'insert'>

export type EventoAuditoria = {
  acao: AcaoAuditoria
  entidade: string
  registroAfetado?: string | null
  /** Quem executou a ação. */
  autorId?: string | null
  /** Conta afetada pela ação. */
  usuarioId?: string | null
  empresaId?: string | null
  origem: 'gestao_vincis' | 'admin' | 'sistema'
  ip?: string | null
  /** Só o mínimo estruturado da decisão. Nunca conteúdo de conversa. */
  metadados?: Record<string, unknown> | null
}

/**
 * Grava um evento de auditoria.
 *
 * Aceita uma transação para que o registro caia junto com a alteração que ele
 * documenta: auditar um fato que não chegou a ser gravado seria pior do que não
 * auditar.
 */
export async function registrarEventoAuditoria(
  evento: EventoAuditoria,
  executor: Executor | PgTransaction<never, never, never> = db,
) {
  const [registro] = await (executor as Executor)
    .insert(eventosAuditoria)
    .values({
      acao: evento.acao,
      entidade: evento.entidade,
      registroAfetado: evento.registroAfetado ?? null,
      autorId: evento.autorId ?? null,
      usuarioId: evento.usuarioId ?? null,
      empresaId: evento.empresaId ?? null,
      origem: evento.origem,
      ip: evento.ip ?? null,
      metadados: evento.metadados ?? null,
    })
    .returning({ id: eventosAuditoria.id })

  return registro
}
