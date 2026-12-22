import { relations } from 'drizzle-orm'
import { usuarios } from '../usuarios/tabela'
import { transacoesOauth } from './tabela'

export const transacoesOauthRelations = relations(transacoesOauth, ({ one }) => ({
  usuario: one(usuarios, { fields: [transacoesOauth.usuarioId], references: [usuarios.id] }),
}))
