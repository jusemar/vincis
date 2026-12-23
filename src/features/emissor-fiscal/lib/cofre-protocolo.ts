import { createCipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Conversa entre o cofre (Railway) e a Vincis (Vercel).
 *
 * A chave que abre o cofre só existe quando as duas metades se juntam, dentro
 * do cofre. Este lado guarda uma metade e nunca vê a outra. O módulo é puro,
 * sem banco nem Next, para a prova do cofre usar exatamente este código.
 */
const JANELA_MS = 30_000
const HEX32 = /^[a-f0-9]{64}$/
const bytes = (hex: string) => {
  if (!HEX32.test(hex)) throw new Error('COFRE_CONFIGURACAO')
  return Buffer.from(hex, 'hex')
}

/** O propósito faz parte da assinatura: um pedido de cópia nunca serve para pedir a metade. */
function assinaturaValida(acesso: string, proposito: 'metade' | 'copia', instante: unknown, nonce: unknown, marca: unknown, resumo = '') {
  if (typeof instante !== 'number' || !Number.isSafeInteger(instante) || Math.abs(Date.now() - instante) > JANELA_MS) return false
  if (typeof nonce !== 'string' || !HEX32.test(nonce) || typeof marca !== 'string' || !HEX32.test(marca)) return false
  const esperada = createHmac('sha256', bytes(acesso)).update(`cofre:${proposito}:${instante}:${nonce}:${resumo}`).digest()
  return timingSafeEqual(Buffer.from(marca, 'hex'), esperada)
}

/**
 * Entrega a metade, cifrada com uma chave que só vale para este pedido. Assim
 * ela não aparece em registros, e repetir um pedido antigo não serve a quem não
 * tem o segredo de acesso.
 */
export function responderMetade(pedido: { instante?: unknown; nonce?: unknown; marca?: unknown }, config: { acesso: string; metade: string }) {
  if (!assinaturaValida(config.acesso, 'metade', pedido.instante, pedido.nonce, pedido.marca)) return null
  const sessao = Buffer.from(hkdfSync('sha256', bytes(config.acesso), Buffer.from(pedido.nonce as string, 'hex'), 'vincis metade do cofre', 32))
  const iv = randomBytes(12)
  const cifra = createCipheriv('aes-256-gcm', sessao, iv)
  const corpo = Buffer.concat([cifra.update(bytes(config.metade)), cifra.final()])
  return Buffer.concat([iv, cifra.getAuthTag(), corpo]).toString('base64')
}

/** Confere autoria e conteúdo da cópia. Cabeçalho: instante.nonce.abertura.marca */
export function conferirCopia(cabecalho: string | null, conteudo: Uint8Array, acesso: string) {
  const [instante, nonce, abertura, marca, sobra] = (cabecalho ?? '').split('.')
  if (sobra !== undefined || !/^\d{13}$/.test(instante) || !/^[a-f0-9]{16}$/.test(abertura ?? '')) return null
  const sha256 = createHash('sha256').update(conteudo).digest('hex')
  return assinaturaValida(acesso, 'copia', Number(instante), nonce, marca, `${sha256}:${abertura}`) ? { sha256, abertura } : null
}
