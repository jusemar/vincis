import { relations } from 'drizzle-orm'
import { usuarios } from '../usuarios/tabela'
import { googlePendencias } from './tabela'

export const googlePendenciasRelations = relations(googlePendencias, ({ one }) => ({
  usuario: one(usuarios, { fields: [googlePendencias.usuarioId], references: [usuarios.id] }),
}))
