import { responderWebhookEntrega } from '@/features/notificacoes/lib/registrar-entrega'

/** Avisos de entrega do Resend. Assinatura e regras ficam no domínio. */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const POST = responderWebhookEntrega
