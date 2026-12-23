import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { Resend } from 'resend'
import { z } from 'zod'
import { db } from '@/db/connection'
import { notificacaoEnvios } from '@/db/schema'
import { TAG_ENVIO } from '@/integracoes/email/enviar-aviso-email'

/**
 * O que cada aviso do provedor significa e o que ele pode substituir.
 *
 * Os avisos podem repetir ou chegar fora de ordem: um atraso que chega tarde
 * não apaga uma entrega, e uma reclamação vale mais que tudo.
 */
const SITUACOES: Record<string, { entrega: string; substitui: string[] }> = {
  'email.delivery_delayed': { entrega: 'atrasada', substitui: [] },
  'email.delivered': { entrega: 'entregue', substitui: ['atrasada'] },
  'email.bounced': { entrega: 'devolvida', substitui: ['atrasada', 'entregue'] },
  'email.suppressed': { entrega: 'devolvida', substitui: ['atrasada'] },
  'email.failed': { entrega: 'falhou', substitui: ['atrasada'] },
  'email.complained': { entrega: 'reclamada', substitui: ['atrasada', 'entregue', 'devolvida', 'falhou'] },
}

const EventoSchema = z.object({
  type: z.string(),
  created_at: z.coerce.date(),
  data: z.object({
    to: z.union([z.string().transform((email) => [email]), z.array(z.string())]),
    tags: z.object({ [TAG_ENVIO]: z.uuid() }),
  }),
})

/**
 * Registra a entrega ao destinatário original.
 *
 * O provedor informa em `to` os endereços afetados. Só vale o aviso que cita o
 * endereço usado no envio: o que fala apenas da cópia oculta é ignorado.
 */
export async function registrarEntrega(evento: unknown) {
  const lido = EventoSchema.safeParse(evento)
  // A conta também avisa dos e-mails essenciais, que não têm a marca.
  const situacao = lido.success ? SITUACOES[lido.data.type] : undefined
  if (!lido.success || !situacao) return false
  const { data, created_at } = lido.data
  const enderecos = data.to.map((texto) => (/<([^>]+)>/.exec(texto)?.[1] ?? texto).trim().toLowerCase())
  if (!enderecos.length) return false

  const t = notificacaoEnvios
  const alteradas = await db
    .update(t)
    .set({ entrega: situacao.entrega, entregaEm: created_at })
    .where(
      and(
        eq(t.id, data.tags[TAG_ENVIO]),
        or(isNull(t.entrega), situacao.substitui.length ? inArray(t.entrega, situacao.substitui) : undefined),
        inArray(sql`lower(${t.destino})`, enderecos),
      ),
    )
    .returning({ id: t.id })
  return alteradas.length > 0
}

/** Webhook do Resend: só um corpo assinado com a chave da conta é aceito. */
export async function responderWebhookEntrega(request: Request) {
  const segredo = process.env.RESEND_WEBHOOK_SECRET?.trim()
  if (!segredo) return new Response(null, { status: 404 })

  const payload = await request.text()
  let evento: unknown
  try {
    evento = new Resend('re_somente_verificacao').webhooks.verify({
      payload,
      headers: {
        id: request.headers.get('svix-id') ?? '',
        timestamp: request.headers.get('svix-timestamp') ?? '',
        signature: request.headers.get('svix-signature') ?? '',
      },
      webhookSecret: segredo,
    })
  } catch {
    return new Response(null, { status: 401 })
  }

  try {
    await registrarEntrega(evento)
    return new Response(null, { status: 200 })
  } catch {
    // Erro nosso: o provedor tenta de novo.
    console.error('[AVISOS_EMAIL] Aviso de entrega não registrado')
    return new Response(null, { status: 503 })
  }
}
