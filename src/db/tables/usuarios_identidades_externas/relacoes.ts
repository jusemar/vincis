import { relations } from 'drizzle-orm'
import { usuarios } from '../usuarios/tabela'
import { identidadesExternas } from './tabela'

export const identidadesExternasRelations = relations(identidadesExternas, ({ one }) => ({
  usuario: one(usuarios, { fields: [identidadesExternas.usuarioId], references: [usuarios.id] }),
}))
