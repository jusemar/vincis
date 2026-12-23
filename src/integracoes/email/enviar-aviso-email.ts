import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Resend } from 'resend'
import { pastaArmazenamentoLocal } from '@/integracoes/armazenamento/config'
import type { ConfiguracaoEmailAvisos } from '@/features/notificacoes/lib/configuracao-email'

export type EmailDeAviso = {
  /** Id do envio: identifica a mensagem e impede a repetição no provedor. */
  id: string
  destinatario: string
  assunto: string
  html: string
  texto: string
  /** Endereço do cancelamento em um clique (RFC 8058). */
  urlCancelarUmClique: string
}

export type MotivoFalhaAviso =
  | 'provedor_indisponivel'
  | 'limite_ritmo'
  | 'cota_diaria'
  | 'cota_mensal'
  | 'configuracao'
  | 'recusado'

export type ResultadoAviso = { sucesso: true; id: string | null } | { sucesso: false; motivo: MotivoFalhaAviso }

/** Marca que liga o aviso de entrega do provedor ao registro na fila. */
export const TAG_ENVIO = 'aviso_envio'

export type EmailSimulado = EmailDeAviso & { copiaOculta: string | null }

const TIMEOUT_MS = 10_000

/** Traduz o erro do Resend para o que a fila precisa decidir. */
export function classificarErro(nome: string, status: number | null | undefined): MotivoFalhaAviso | 'ja_enviado' {
  if (nome === 'daily_quota_exceeded') return 'cota_diaria'
  if (nome === 'monthly_quota_exceeded') return 'cota_mensal'
  // Mesma chave com conteúdo diferente: a primeira tentativa já foi aceita.
  if (nome === 'invalid_idempotent_request') return 'ja_enviado'
  if (nome === 'concurrent_idempotent_requests') return 'provedor_indisponivel'
  if (status === 429) return 'limite_ritmo'
  if (status === 401 || status === 403) return 'configuracao'
  if (status && status >= 400 && status < 500) return 'recusado'
  return 'provedor_indisponivel'
}

export async function enviarAvisoPorEmail(
  config: ConfiguracaoEmailAvisos,
  email: EmailDeAviso,
): Promise<ResultadoAviso> {
  // Quem acompanha também pode ser profissional: o próprio e-mail já basta.
  const copiaOculta =
    config.copiaOculta?.toLowerCase() === email.destinatario.toLowerCase() ? null : config.copiaOculta
  if (config.modo === 'simulado') return gravarSimulado({ ...email, copiaOculta })

  let limite: NodeJS.Timeout | undefined
  try {
    const envio = new Resend(config.apiKey).emails.send(
      {
        from: config.remetente,
        // Sempre uma pessoa só: ninguém vê o endereço de outro profissional, e a
        // cópia oculta não aparece para quem recebe.
        to: email.destinatario,
        ...(copiaOculta ? { bcc: copiaOculta } : {}),
        // Volta nos avisos de entrega e identifica o envio.
        tags: [{ name: TAG_ENVIO, value: email.id }],
        subject: email.assunto,
        html: email.html,
        text: email.texto,
        headers: {
          'List-Unsubscribe': `<${email.urlCancelarUmClique}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      },
      { idempotencyKey: `aviso/${email.id}` },
    )
    const estouro = new Promise<never>((_, rejeitar) => {
      limite = setTimeout(() => rejeitar(new Error('tempo esgotado')), TIMEOUT_MS)
    })
    const { data, error } = await Promise.race([envio, estouro])
    if (!error) return { sucesso: true, id: data?.id ?? null }

    const motivo = classificarErro(error.name, error.statusCode)
    if (motivo === 'ja_enviado') return { sucesso: true, id: null }
    // Sem destinatário no log: a mensagem do provedor pode repetir o endereço.
    console.error('[AVISOS_EMAIL] Falha do provedor', { envio: email.id, nome: error.name, status: error.statusCode })
    return { sucesso: false, motivo }
  } catch {
    return { sucesso: false, motivo: 'provedor_indisponivel' }
  } finally {
    clearTimeout(limite)
  }
}

/** Pasta dos e-mails simulados (fora do Git), só em desenvolvimento. */
export const pastaEmailsSimulados = () =>
  path.join(/*turbopackIgnore: true*/ pastaArmazenamentoLocal(), 'emails-simulados')

async function gravarSimulado(email: EmailSimulado): Promise<ResultadoAviso> {
  const pasta = pastaEmailsSimulados()
  await mkdir(/*turbopackIgnore: true*/ pasta, { recursive: true })
  await writeFile(/*turbopackIgnore: true*/ path.join(pasta, `${email.id}.json`), JSON.stringify(email, null, 2))
  return { sucesso: true, id: `simulado-${email.id}` }
}
