import { relations } from 'drizzle-orm'
import { emissorEmpresas } from '../emissor_empresas/tabela'
import { usuarios } from '../usuarios/tabela'
import { emissorAcessos } from './tabela'

export const emissorAcessosRelations = relations(emissorAcessos, ({ one }) => ({
  empresa: one(emissorEmpresas, { fields: [emissorAcessos.empresaId], references: [emissorEmpresas.empresaId] }),
  usuario: one(usuarios, {
    fields: [emissorAcessos.usuarioId],
    references: [usuarios.id],
    relationName: 'acessosFiscaisRecebidos',
  }),
  concedidoPor: one(usuarios, {
    fields: [emissorAcessos.concedidoPorId],
    references: [usuarios.id],
    relationName: 'acessosFiscaisConcedidos',
  }),
}))
