'use server'

import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { usuarios } from '@/db/schema'
import { SEM_AUTORIZACAO } from '@/features/usuarios/constants/autorizacao'
import { ipDaRequisicao } from '@/features/usuarios/lib/limite-recuperacao'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { tipoPrestadorDoPerfil } from '@/features/usuarios/lib/tipos-pessoa'
import { CANAIS_ENVIO, EVENTOS_ENVIO } from '../constants/envios'
import { avisoAtivo, cancelarPorToken, salvarPreferencia } from '../lib/preferencias'

const EVENTO = EVENTOS_ENVIO.novaOportunidade
const CANAL = CANAIS_ENVIO.email

/** A preferência da conta logada; `null` para quem não presta serviço. */
export async function obterAvisosDeOportunidade() {
  const sessao = await obterSessaoServidor()
  if (!sessao || !tipoPrestadorDoPerfil(sessao.perfilTipo)) return null
  const [ativo, [conta]] = await Promise.all([
    avisoAtivo(sessao.id, EVENTO, CANAL),
    db
      .select({ email: usuarios.email, verificado: usuarios.emailVerificado })
      .from(usuarios)
      .where(eq(usuarios.id, sessao.id))
      .limit(1),
  ])
  return { ativo, emailConfirmado: conta?.verificado ? conta.email : null }
}

export async function salvarAvisosDeOportunidade(entrada: unknown) {
  const sessao = await obterSessaoServidor()
  if (!sessao || !tipoPrestadorDoPerfil(sessao.perfilTipo)) return SEM_AUTORIZACAO
  const validacao = z.object({ ativo: z.boolean() }).strict().safeParse(entrada)
  if (!validacao.success) return { sucesso: false as const, mensagem: 'Preferência inválida.' }

  await salvarPreferencia({
    usuarioId: sessao.id,
    evento: EVENTO,
    canal: CANAL,
    ativo: validacao.data.ativo,
    origem: 'perfil',
    ip: await ipDaRequisicao(),
  })
  return {
    sucesso: true as const,
    mensagem: validacao.data.ativo
      ? 'Você voltará a receber novas oportunidades por e-mail.'
      : 'Você não receberá mais novas oportunidades por e-mail.',
  }
}

/** Botão da página de cancelamento. O token do e-mail é a única credencial. */
export async function confirmarCancelamentoDeAvisos(token: unknown) {
  try {
    return { sucesso: await cancelarPorToken(token, 'link_email', await ipDaRequisicao()) }
  } catch {
    return { sucesso: false, tentarNovamente: true }
  }
}
