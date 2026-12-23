'use server'

import { eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { oportunidades } from '@/db/schema'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { tipoPrestadorDoPerfil } from '@/features/usuarios/lib/tipos-pessoa'
import { obterVinculoComOportunidade } from '../lib/autorizacao'
import { oportunidadeExpirada } from '../lib/vigencia'
import { OportunidadeIdSchema } from '../schemas/oportunidade'

export type SituacaoAoAbrir = 'precisa_entrar' | 'disponivel' | 'encerrada' | 'sem_acesso'

/**
 * O que acontece com quem chega por um link de oportunidade.
 *
 * Nada do pedido volta daqui, só a situação. "Encerrada" só é dito de uma
 * pública e a um prestador: para qualquer outro caso a resposta é a mesma de uma
 * solicitação que não existe.
 */
export async function situacaoAoAbrirOportunidade(oportunidadeId: unknown): Promise<SituacaoAoAbrir> {
  const sessao = await obterSessaoServidor()
  if (!sessao) return 'precisa_entrar'

  const validacao = OportunidadeIdSchema.safeParse({ oportunidadeId })
  if (!validacao.success || !tipoPrestadorDoPerfil(sessao.perfilTipo)) return 'sem_acesso'
  const { oportunidadeId: id } = validacao.data

  if ((await obterVinculoComOportunidade(id, sessao.id)) === 'prestador') return 'disponivel'

  const [linha] = await db
    .select({
      status: oportunidades.status,
      expiraEm: oportunidades.expiraEm,
      visibilidade: oportunidades.visibilidade,
    })
    .from(oportunidades)
    .where(eq(oportunidades.id, id))
    .limit(1)
  const encerrada =
    linha?.visibilidade === 'publica' && (linha.status !== 'aberta' || oportunidadeExpirada(linha))
  return encerrada ? 'encerrada' : 'sem_acesso'
}
