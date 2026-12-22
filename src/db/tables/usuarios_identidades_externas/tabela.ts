import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import { usuarios } from '../usuarios/tabela'

// Identidade global. A empresa e os poderes do usuário continuam nos vínculos internos.
export const identidadesExternas = pgTable(
  'usuarios_identidades_externas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references((): AnyPgColumn => usuarios.id),
    provedor: varchar('provedor', { length: 32 }).notNull(),
    emissor: varchar('emissor', { length: 255 }).notNull(),
    sub: varchar('sub', { length: 255 }).notNull(),
    emailProvedor: varchar('email_provedor', { length: 255 }),
    emailVerificado: boolean('email_verificado').default(false).notNull(),
    vinculadoEm: timestamp('vinculado_em').defaultNow().notNull(),
    ultimoAcessoEm: timestamp('ultimo_acesso_em'),
    revogadoEm: timestamp('revogado_em'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    // A chave única admite várias linhas históricas (NULL), mas só uma ativa por usuário.
    usuarioAtivoId: uuid('usuario_ativo_id')
      .generatedAlwaysAs(sql`case when revogado_em is null then usuario_id end`)
      .unique('identidade_usuario_ativo_unique'),
  },
  (t) => ({
    identidade: uniqueIndex('identidade_externa_ativa_unique')
      .on(t.provedor, t.emissor, t.sub)
      .where(sql`${t.revogadoEm} is null`),
    origem: check(
      'identidade_google_valida',
      sql`${t.provedor} = 'google' and ${t.emissor} = 'https://accounts.google.com' and ${t.sub} ~ '^[!-~]+$'`,
    ),
    email: check(
      'identidade_email_coerente',
      sql`not ${t.emailVerificado} or ${t.emailProvedor} is not null`,
    ),
  }),
)
