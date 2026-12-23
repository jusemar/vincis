/**
 * Vocabulário dos avisos que saem da plataforma.
 *
 * Evento (o que aconteceu) e canal (por onde avisar) são independentes: um
 * canal novo reaproveita os eventos, a escolha de destinatários e a fila. Hoje
 * só existe o e-mail; o WhatsApp entraria como outro valor de `CANAIS_ENVIO` e
 * outro transporte em `lib/processar-envios`.
 */
export const EVENTOS_ENVIO = { novaOportunidade: 'nova_oportunidade' } as const
export type EventoEnvio = (typeof EVENTOS_ENVIO)[keyof typeof EVENTOS_ENVIO]

export const CANAIS_ENVIO = { email: 'email' } as const
export type CanalEnvio = (typeof CANAIS_ENVIO)[keyof typeof CANAIS_ENVIO]

/** O que vale para quem nunca escolheu. */
export const PADRAO_ATIVO: Record<EventoEnvio, boolean> = {
  nova_oportunidade: true,
}

export type OrigemPreferencia = 'perfil' | 'link_email' | 'provedor_email'

/** Página que confirma o cancelamento e endpoint do cancelamento em um clique. */
export const ROTA_CANCELAR_AVISOS = '/cancelar-avisos'
export const ROTA_CANCELAR_UM_CLIQUE = '/api/notificacoes/cancelar'
