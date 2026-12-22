import { and, eq, isNotNull, isNull, or } from 'drizzle-orm'
import type { db } from '@/db/connection'
import { identidadesExternas, usuarios } from '@/db/schema'
import { IdentidadeExternaSchema } from '../../schemas/identidade-externa'

type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Pré-condições internas para uma futura alteração na mesma transação.
// O UUID deve vir da sessão já comprovada, nunca do e-mail do provedor.
// A unicidade no banco decide disputas entre usuários diferentes.
export async function prepararIdentidadeExterna(tx: Transacao, usuarioId: string, dados: unknown) {
  const identidade = IdentidadeExternaSchema.parse(dados)
  const [conta] = await tx
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.status, 'ativo')))
    .for('update')
  if (!conta) return null

  const [conflito] = await tx
    .select({ id: identidadesExternas.id })
    .from(identidadesExternas)
    .where(
      and(
        isNull(identidadesExternas.revogadoEm),
        eq(identidadesExternas.provedor, identidade.provedor),
        or(
          eq(identidadesExternas.usuarioId, conta.id),
          and(
            eq(identidadesExternas.emissor, identidade.emissor),
            eq(identidadesExternas.sub, identidade.sub),
          ),
        ),
      ),
    )
    .limit(1)
  return conflito ? null : { ...identidade, usuarioId: conta.id }
}

// Com um único provedor, só há alternativa de acesso se existir senha.
export async function podeRevogarIdentidade(tx: Transacao, usuarioId: string, identidadeId: string) {
  const [vinculo] = await tx
    .select({ id: identidadesExternas.id })
    .from(usuarios)
    .innerJoin(identidadesExternas, eq(identidadesExternas.usuarioId, usuarios.id))
    .where(
      and(
        eq(usuarios.id, usuarioId),
        eq(usuarios.status, 'ativo'),
        isNotNull(usuarios.senhaHash),
        eq(identidadesExternas.id, identidadeId),
        isNull(identidadesExternas.revogadoEm),
      ),
    )
    .for('update')
  return Boolean(vinculo)
}
