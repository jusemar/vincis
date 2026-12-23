import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Token do link de cancelamento: o id do envio, assinado.
 *
 * O id é aleatório e não diz nada sobre a pessoa; quem é o destinatário só o
 * banco sabe. A assinatura impede fabricar um token para outro envio. É
 * determinístico de propósito: numa retentativa o e-mail precisa ser idêntico
 * para o provedor reconhecer a repetição e não entregar duas vezes.
 */
const PADRAO = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([\w-]{43})$/

const assinar = (envioId: string, segredo: string) =>
  createHmac('sha256', segredo).update(`cancelar-avisos:${envioId}`).digest()

export function criarTokenCancelamento(envioId: string, segredo: string) {
  return `${envioId}.${assinar(envioId, segredo).toString('base64url')}`
}

/** O id do envio, ou `null` para qualquer token que não tenha saído daqui. */
export function lerTokenCancelamento(token: unknown, segredo: string): string | null {
  const partes = typeof token === 'string' ? PADRAO.exec(token) : null
  if (!partes) return null
  const recebida = Buffer.from(partes[2], 'base64url')
  const esperada = assinar(partes[1], segredo)
  return recebida.length === esperada.length && timingSafeEqual(recebida, esperada) ? partes[1] : null
}
