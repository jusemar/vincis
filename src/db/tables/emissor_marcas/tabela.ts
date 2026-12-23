import { sql } from 'drizzle-orm'
import { bigint, check, integer, pgTable, primaryKey, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { emissorEmpresas } from '../emissor_empresas/tabela'

/**
 * Maior número de DPS já visto por empresa, ambiente e série.
 *
 * Testemunha guardada fora do banco fiscal. Se aquele banco for restaurado de
 * uma cópia antiga, o serviço recebe daqui um número maior que o dele, suspende
 * a emissão e confere o sistema nacional antes de numerar de novo. O inverso é
 * inofensivo: restaurar este banco apenas deixa a marca menor. Quem numera é
 * sempre o banco fiscal, nunca esta tabela.
 */
export const emissorMarcas = pgTable(
  'emissor_marcas',
  {
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => emissorEmpresas.empresaId),
    ambiente: varchar('ambiente', { length: 10 }).notNull(),
    serie: integer('serie').notNull(),
    ultimo: bigint('ultimo', { mode: 'number' }).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.empresaId, t.ambiente, t.serie] }),
    ambienteValido: check('emissor_marcas_ambiente_valido', sql`${t.ambiente} in ('restrita', 'producao')`),
  }),
)
