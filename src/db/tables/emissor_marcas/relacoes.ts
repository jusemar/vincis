import { relations } from 'drizzle-orm'
import { emissorEmpresas } from '../emissor_empresas/tabela'
import { emissorMarcas } from './tabela'

export const emissorMarcasRelations = relations(emissorMarcas, ({ one }) => ({
  empresa: one(emissorEmpresas, { fields: [emissorMarcas.empresaId], references: [emissorEmpresas.empresaId] }),
}))
