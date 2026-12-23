import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core'

/**
 * Cópias do cofre que guarda a chave mestra dos certificados.
 *
 * Global de propósito, sem `empresaId`: o cofre é um só para a plataforma. A
 * cópia chega cifrada pelo próprio cofre e a Vincis não consegue abri-la. Aqui
 * fica só o que permite achar a cópia, conferir que está inteira e avisar
 * quando a rotina parar.
 */
export const emissorCofreCopias = pgTable(
  'emissor_cofre_copias',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Caminho no armazenamento privado. */
    chave: varchar('chave', { length: 200 }).notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    tamanho: integer('tamanho').notNull(),
    /** Nome da chave de abertura em uso. Diz qual via de emergência abre esta cópia, sem revelar a chave. */
    abertura: varchar('abertura', { length: 16 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    conteudoUnico: uniqueIndex('emissor_cofre_copias_sha256_unique').on(t.sha256),
    recentesIdx: index('emissor_cofre_copias_created_idx').on(t.createdAt),
    tamanhoValido: check('emissor_cofre_copias_tamanho_valido', sql`${t.tamanho} > 0`),
  }),
)
