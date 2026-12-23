import { relations } from 'drizzle-orm'
import { usuarios } from '../usuarios/tabela'
import { notificacaoPreferencias } from './tabela'

export const notificacaoPreferenciasRelations = relations(notificacaoPreferencias, ({ one }) => ({
  usuario: one(usuarios, {
    fields: [notificacaoPreferencias.usuarioId],
    references: [usuarios.id],
  }),
}))
