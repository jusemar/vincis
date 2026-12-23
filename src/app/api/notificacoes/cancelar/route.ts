import { NextResponse, type NextRequest } from 'next/server'
import { ROTA_CANCELAR_AVISOS } from '@/features/notificacoes/constants/envios'
import { cancelarPorToken } from '@/features/notificacoes/lib/preferencias'
import { ipDaRequisicao } from '@/features/usuarios/lib/limite-recuperacao'

/**
 * Cancelamento em um clique (RFC 8058): o botão "Cancelar inscrição" do próprio
 * provedor de e-mail faz este POST. Sem sessão nem origem a conferir — o token
 * assinado é a credencial. Só o POST cancela.
 */
export async function POST(request: NextRequest) {
  try {
    const valido = await cancelarPorToken(
      request.nextUrl.searchParams.get('token'),
      'provedor_email',
      await ipDaRequisicao(),
    )
    return new NextResponse(null, { status: valido ? 200 : 400 })
  } catch {
    return new NextResponse(null, { status: 503 })
  }
}

/** Quem abre o endereço (pessoa ou verificador de links) cai na página que pergunta. */
export function GET(request: NextRequest) {
  const destino = new URL(ROTA_CANCELAR_AVISOS, request.url)
  const token = request.nextUrl.searchParams.get('token')
  if (token) destino.searchParams.set('token', token)
  return NextResponse.redirect(destino, 303)
}
