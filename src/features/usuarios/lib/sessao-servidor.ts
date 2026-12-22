import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { db } from '@/db/connection'
import { sessoesUsuario, usuarios } from '@/db/schema'
import { resolverAcessoUsuario } from '../queries/obter-destino-apos-login'
import { COOKIE_SESSAO } from '../constants/sessao'
import { montarUsuarioAutenticado } from './dados-usuario-autenticado'
import type { DadosUsuarioAutenticado } from '../types'

export async function obterSessaoServidor(): Promise<DadosUsuarioAutenticado | null> {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value
  if (!token) return null
  const resultado = await validarSessaoServidor(token)
  return resultado.status === 200 ? resultado.usuario : null
}

// Devolve o vencimento original da sessão. Uma leitura nunca renova o
// cookie, evitando que uma resposta atrasada substitua outra sessão.
export async function validarSessaoServidor(token: string) {
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const [usuario] = await db
    .select({
      id: usuarios.id,
      nome: usuarios.nome,
      email: usuarios.email,
      whatsapp: usuarios.whatsapp,
      status: usuarios.status,
      expiraEm: sessoesUsuario.expiraEm,
    })
    .from(sessoesUsuario)
    .innerJoin(usuarios, eq(usuarios.id, sessoesUsuario.usuarioId))
    .where(
      and(
        eq(sessoesUsuario.tokenHash, tokenHash),
        isNull(sessoesUsuario.encerradaEm),
        gt(sessoesUsuario.expiraEm, new Date()),
      ),
    )
    .limit(1)

  if (!usuario) return { status: 401 } as const

  // resolverAcessoUsuario relê o estado, a verificação e as capacidades.
  if (usuario.status !== 'ativo') return { status: 403 } as const
  const acesso = await resolverAcessoUsuario(usuario.id)
  if (!acesso) return { status: 403 } as const

  return {
    status: 200,
    usuario: montarUsuarioAutenticado(usuario, acesso),
    destino: acesso.destino,
    expiraEm: usuario.expiraEm,
  } as const
}
