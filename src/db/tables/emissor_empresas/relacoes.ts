import { relations } from 'drizzle-orm'
import { emissorAcessos } from '../emissor_acessos/tabela'
import { emissorMarcas } from '../emissor_marcas/tabela'
import { empresas } from '../empresas/tabela'
import { usuarios } from '../usuarios/tabela'
import { emissorEmpresas } from './tabela'

export const emissorEmpresasRelations = relations(emissorEmpresas, ({ one, many }) => ({
  empresa: one(empresas, { fields: [emissorEmpresas.empresaId], references: [empresas.id] }),
  criadaPor: one(usuarios, { fields: [emissorEmpresas.criadaPorId], references: [usuarios.id] }),
  acessos: many(emissorAcessos),
  marcas: many(emissorMarcas),
}))
