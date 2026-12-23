import { relations } from 'drizzle-orm'
import { usuarios } from '../usuarios/tabela'
import { notificacaoEnvios } from './tabela'

export const notificacaoEnviosRelations = relations(notificacaoEnvios, ({ one }) => ({
  destinatario: one(usuarios, {
    fields: [notificacaoEnvios.destinatarioId],
    references: [usuarios.id],
  }),
}))
