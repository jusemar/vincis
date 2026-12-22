import { z } from 'zod'
import { headers } from 'next/headers'
import { mesmaOrigem } from '@/features/usuarios/lib/auth-http'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'

// O ID da tela só evita que um formulário antigo opere na conta que acabou
// de entrar em outra aba. Apenas o cookie autenticado determina a identidade.
export async function obterIdentidadeSessao(usuarioEsperado: string): Promise<string | null> {
  if (!z.string().uuid().safeParse(usuarioEsperado).success || !mesmaOrigem(await headers())) return null
  const usuario = await obterSessaoServidor()
  return usuario && usuario.id === usuarioEsperado ? usuario.id : null
}
