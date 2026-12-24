import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db/connection'
import { servicos } from '@/db/schema'

/** Quem, da lista, tem serviço gratuito ativo e público. Uma consulta por página. */
export async function prestadoresComServicoGratuito(prestadorIds: string[]): Promise<Set<string>> {
  if (prestadorIds.length === 0) return new Set()
  const linhas = await db
    .selectDistinct({ prestadorId: servicos.prestadorId })
    .from(servicos)
    .where(
      and(
        inArray(servicos.prestadorId, prestadorIds),
        eq(servicos.ativo, true),
        eq(servicos.publico, true),
        // Mesma regra de `servicoGratuito`: preço fixo explicitamente zero.
        eq(servicos.modeloPreco, 'fixo'),
        eq(servicos.valorCentavos, 0),
      ),
    )
  return new Set(linhas.map(({ prestadorId }) => prestadorId))
}
