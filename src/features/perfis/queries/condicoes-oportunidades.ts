import { and, eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { atendimentos, perfisProfissionais } from '@/db/schema'
import { obterAutorDaSessao } from '@/features/conhecimento/lib/autorizacao'
import { prestadorCobraDiretamente } from '@/features/profissionais/lib/honorarios'
import { fotoDoCard } from '@/features/profissionais/lib/vitrine-publica'
import { obterPrestadorSessao } from '@/features/usuarios/lib/obter-prestador-sessao'
import type { CondicoesOportunidades } from '../lib/oportunidades-crescimento'

/**
 * O que **quem está logado** já pode usar em "Vá ainda mais longe".
 *
 * Sem parâmetro, como a nota: não há como perguntar por outra pessoa. Cada
 * resposta vem da regra que já autoriza o recurso, para o painel nunca oferecer
 * algo que a tela de destino recusaria.
 */
export async function obterMinhasCondicoesOportunidades(): Promise<CondicoesOportunidades | null> {
  const prestador = await obterPrestadorSessao()
  if (!prestador) return null

  const [autor, advocacia, [concluido], [perfil]] = await Promise.all([
    obterAutorDaSessao(),
    prestadorCobraDiretamente(db, prestador.usuarioId),
    db
      .select({ id: atendimentos.id })
      .from(atendimentos)
      .where(and(eq(atendimentos.prestadorId, prestador.usuarioId), eq(atendimentos.status, 'concluido')))
      .limit(1),
    db
      .select({ avatarUrl: perfisProfissionais.avatarUrl, fotoDestaqueUrl: perfisProfissionais.fotoDestaqueUrl })
      .from(perfisProfissionais)
      .where(eq(perfisProfissionais.usuarioId, prestador.usuarioId))
      .limit(1),
  ])
  const semFoto = !fotoDoCard(perfil?.avatarUrl ?? null, perfil?.fotoDestaqueUrl ?? null)

  return {
    artigos: autor?.elegivelParaPublicar ? 'liberado' : autor && semFoto ? 'falta_foto' : 'perfil_nao_publicado',
    temAtendimentoConcluido: Boolean(concluido),
    advocacia,
    temCatalogo: prestador.tipoPrestador !== 'colaborador',
  }
}
