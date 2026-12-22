import type { NextRequest } from 'next/server'
import { COOKIE_SESSAO } from '@/features/usuarios/constants/sessao'
import { respostaAuth } from '@/features/usuarios/lib/auth-http'
import { validarSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_SESSAO)?.value
    if (!token) return respostaAuth({ sucesso: false, mensagem: 'Sessão ausente' }, { status: 401 })

    const sessao = await validarSessaoServidor(token)
    if (sessao.status !== 200) {
      return respostaAuth({ sucesso: false, mensagem: 'Sessão indisponível' }, { status: sessao.status })
    }

    return respostaAuth({
      sucesso: true,
      dados: { usuario: { ...sessao.usuario, destino: sessao.destino } },
    })
  } catch {
    console.error('[AUTH_SESSAO]')
    return respostaAuth({ sucesso: false, mensagem: 'Erro interno do servidor' }, { status: 500 })
  }
}
