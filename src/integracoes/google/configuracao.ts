import { z } from 'zod'

export const retornoGoogle = '/api/auth/google/callback'

const esquema = z.object({
  // `restrito` só aceita as contas listadas; `true` abre para todos.
  GOOGLE_AUTH_ENABLED: z.enum(['true', 'restrito']),
  GOOGLE_CLIENT_ID: z.string().regex(/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/),
  GOOGLE_CLIENT_SECRET: z.string().regex(/^\S+$/),
  GOOGLE_REDIRECT_URI: z.string().url(),
  GOOGLE_OAUTH_STATE_SECRET: z.string().regex(/^\S{32,}$/),
})

// Ler a cada requisição permite desativar o fluxo sem depender de um singleton.
export function configuracaoGoogle() {
  const resultado = esquema.safeParse(process.env)
  if (!resultado.success) return null
  const {
    GOOGLE_CLIENT_ID: id,
    GOOGLE_CLIENT_SECRET: segredo,
    GOOGLE_REDIRECT_URI: retorno,
    GOOGLE_OAUTH_STATE_SECRET: chave,
  } = resultado.data
  let contas: string[] | null = null
  if (resultado.data.GOOGLE_AUTH_ENABLED === 'restrito') {
    // Lista ausente ou com erro mantém tudo desligado. Nunca abre para todos.
    const lista = z
      .array(z.string().email())
      .min(1)
      .safeParse((process.env.GOOGLE_AUTH_CONTAS_TESTE ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean))
    if (!lista.success) return null
    contas = lista.data
  }
  const url = new URL(retorno)
  if (
    retorno !== url.origin + retornoGoogle ||
    (url.protocol !== 'https:' && url.origin !== 'http://localhost:5173')
  )
    return null
  if (process.env.APP_URL && process.env.APP_URL.replace(/\/$/, '') !== url.origin) return null
  return { id, segredo, retorno, chave, origem: url.origin, seguro: url.protocol === 'https:', contas }
}

export type ConfiguracaoGoogle = NonNullable<ReturnType<typeof configuracaoGoogle>>

/** No modo restrito, vale o e-mail que o próprio Google confirmou. */
export const identidadeAutorizada = (c: ConfiguracaoGoogle, i: { email: string | null; emailVerificado: boolean }) =>
  !c.contas || (i.emailVerificado && i.email !== null && c.contas.includes(i.email))

/** A conta Vincis pode ver a opção de vincular em "Minha conta". */
export const contaAutorizada = (c: ConfiguracaoGoogle, email: string | null) =>
  !c.contas || (email !== null && c.contas.includes(email.trim().toLowerCase()))
