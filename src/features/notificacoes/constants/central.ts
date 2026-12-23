import { CANAIS_ENVIO, type CanalEnvio } from './envios'

/**
 * Vocabulário da Central de Notificações.
 *
 * A situação exibida junta o envio (`status`) e a entrega (`entrega`) num só
 * estado, sem nunca promover "aceito pelo provedor" a "entregue".
 */
export const SITUACOES_NOTIFICACAO = [
  'pendente',
  'enviado',
  'entregue',
  'atrasado',
  'falha',
  'cancelado',
] as const
export type SituacaoNotificacao = (typeof SITUACOES_NOTIFICACAO)[number]

export const ROTULO_SITUACAO: Record<SituacaoNotificacao, { um: string; varios: string; ajuda: string }> = {
  pendente: { um: 'Pendente', varios: 'Pendentes', ajuda: 'Aguardando envio' },
  enviado: { um: 'Enviado', varios: 'Enviadas', ajuda: 'Aceitas, sem confirmação de entrega' },
  entregue: { um: 'Entregue', varios: 'Entregues', ajuda: 'Recebidas pelo servidor de destino' },
  atrasado: { um: 'Atrasado', varios: 'Atrasadas', ajuda: 'Problema temporário na entrega' },
  falha: { um: 'Falha', varios: 'Falhas', ajuda: 'Não enviadas, devolvidas ou denunciadas' },
  cancelado: { um: 'Cancelado', varios: 'Canceladas', ajuda: 'Descartadas antes do envio' },
}

export const ROTULO_CANAL: Record<CanalEnvio, string> = { [CANAIS_ENVIO.email]: 'E-mail' }

/** Período em dias corridos, contando hoje; `null` é sem limite. */
export const PERIODOS = {
  hoje: { rotulo: 'Hoje', dias: 1 },
  '7d': { rotulo: 'Últimos 7 dias', dias: 7 },
  '30d': { rotulo: 'Últimos 30 dias', dias: 30 },
  '90d': { rotulo: 'Últimos 90 dias', dias: 90 },
  todos: { rotulo: 'Todo o período', dias: null },
} as const
export type PeriodoNotificacoes = keyof typeof PERIODOS

export const NOTIFICACOES_POR_PAGINA = 20

/** Motivos gravados pela fila e o que dizer deles a quem administra. */
export const ROTULO_MOTIVO: Record<string, string> = {
  resultado_incerto: 'Não foi possível confirmar se o envio saiu',
  provedor_indisponivel: 'Provedor indisponível',
  limite_ritmo: 'Muitos envios ao mesmo tempo',
  cota_diaria: 'Cota diária do provedor esgotada',
  cota_mensal: 'Cota mensal do provedor esgotada',
  configuracao: 'Provedor recusou a configuração de envio',
  recusado: 'Provedor recusou a mensagem',
  oportunidade_indisponivel: 'Oportunidade encerrada antes do envio',
  destinatario_nao_elegivel: 'Avisos desativados, oportunidade já respondida ou cadastro não elegível',
}

export const ROTULO_ENTREGA: Record<string, string> = {
  atrasada: 'O servidor de destino ainda não aceitou',
  devolvida: 'Devolvido pelo servidor de destino',
  falhou: 'O provedor não conseguiu entregar',
  reclamada: 'Denunciado como spam pelo destinatário',
}
