import { afterEach, expect, it, vi } from 'vitest'
import { classificarErro, enviarAvisoPorEmail } from '@/integracoes/email/enviar-aviso-email'

/** O adaptador do Resend com a rede trocada: nada sai da máquina. */
const config = {
  modo: 'resend' as const,
  apiKey: 're_teste',
  remetente: 'Vincis <avisos@exemplo.com>',
  appUrl: 'https://exemplo.com',
  segredo: 's'.repeat(32),
  limiteDiario: 50,
  limiteMensal: 1500,
  copiaOculta: null as string | null,
}
const email = {
  id: '11111111-1111-4111-8111-111111111111',
  destinatario: 'pessoa@exemplo.com',
  assunto: 'Assunto',
  html: '<p>oi</p>',
  texto: 'oi',
  urlCancelarUmClique: 'https://exemplo.com/api/notificacoes/cancelar?token=t',
}
const responder = (corpo: unknown, status = 200) => {
  const rede = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(corpo), { status }))
  vi.stubGlobal('fetch', rede)
  return rede
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('envia a uma pessoa só, com chave de repetição e cancelamento em um clique', async () => {
  const rede = responder({ id: 'msg-1' })
  expect(await enviarAvisoPorEmail(config, email)).toEqual({ sucesso: true, id: 'msg-1' })
  const [, opcoes] = rede.mock.calls[0]
  const corpo = JSON.parse(String(opcoes?.body))
  expect(corpo.to).toEqual(email.destinatario)
  expect(corpo.headers).toEqual({
    'List-Unsubscribe': `<${email.urlCancelarUmClique}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  })
  expect(new Headers(opcoes?.headers).get('idempotency-key')).toBe(`aviso/${email.id}`)
})

it('a cópia vai só em BCC, e não se repete quando é o próprio destinatário', async () => {
  const rede = responder({ id: 'msg-1' })
  const corpo = (n: number) => JSON.parse(String(rede.mock.calls[n][1]?.body))
  await enviarAvisoPorEmail({ ...config, copiaOculta: 'acompanha@exemplo.com' }, email)
  await enviarAvisoPorEmail({ ...config, copiaOculta: 'Pessoa@exemplo.com' }, email)
  await enviarAvisoPorEmail(config, email)
  expect(corpo(0)).toMatchObject({ to: email.destinatario, bcc: 'acompanha@exemplo.com' })
  expect(corpo(0).tags).toEqual([{ name: 'aviso_envio', value: email.id }])
  const { bcc, ...visivel } = corpo(0)
  expect(bcc).toBeTruthy()
  expect(JSON.stringify(visivel)).not.toContain('acompanha@')
  expect(corpo(1).bcc).toBeUndefined()
  expect(corpo(2).bcc).toBeUndefined()
})

it('falha de rede e do provedor viram motivo, sem expor o destinatário no log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  responder({ name: 'daily_quota_exceeded', message: 'pessoa@exemplo.com', statusCode: 429 }, 429)
  expect(await enviarAvisoPorEmail(config, email)).toEqual({ sucesso: false, motivo: 'cota_diaria' })
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('rede'))))
  expect(await enviarAvisoPorEmail(config, email)).toEqual({ sucesso: false, motivo: 'provedor_indisponivel' })
  expect(JSON.stringify(log.mock.calls)).not.toContain('pessoa@')
})

it('classifica o que repetir, o que parar e o que já saiu', () => {
  expect(classificarErro('rate_limit_exceeded', 429)).toBe('limite_ritmo')
  expect(classificarErro('monthly_quota_exceeded', 429)).toBe('cota_mensal')
  expect(classificarErro('invalid_idempotent_request', 409)).toBe('ja_enviado')
  expect(classificarErro('invalid_api_key', 403)).toBe('configuracao')
  expect(classificarErro('validation_error', 422)).toBe('recusado')
  expect(classificarErro('application_error', null)).toBe('provedor_indisponivel')
})
