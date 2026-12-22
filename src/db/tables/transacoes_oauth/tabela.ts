import { sql } from 'drizzle-orm'
import { check, index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { usuarios } from '../usuarios/tabela'

// Nenhum código, token do provedor ou dado de perfil é necessário nesta etapa.
export const transacoesOauth = pgTable(
  'transacoes_oauth',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    finalidade: varchar('finalidade', { length: 16, enum: ['login', 'cadastro', 'vinculacao'] }).notNull(),
    usuarioId: uuid('usuario_id').references(() => usuarios.id, { onDelete: 'cascade' }),
    estadoHash: varchar('estado_hash', { length: 64 }).notNull().unique(),
    navegadorHash: varchar('navegador_hash', { length: 64 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    expiraEm: timestamp('expira_em').notNull(),
    consumidaEm: timestamp('consumida_em'),
    canceladaEm: timestamp('cancelada_em'),
  },
  (t) => ({
    validade: index('transacoes_oauth_expiracao_idx').on(t.expiraEm),
    alvo: check(
      'oauth_finalidade_valida',
      sql`(${t.finalidade} in ('login','cadastro') and ${t.usuarioId} is null) or (${t.finalidade} = 'vinculacao' and ${t.usuarioId} is not null)`,
    ),
    estado: check(
      'oauth_estado_valido',
      sql`${t.expiraEm} > ${t.createdAt} and ${t.expiraEm} <= ${t.createdAt} + interval '10 minutes' and (${t.consumidaEm} is null or ${t.canceladaEm} is null)`,
    ),
    hashes: check(
      'oauth_hashes_validos',
      sql`${t.estadoHash} ~ '^[0-9a-f]{64}$' and ${t.navegadorHash} ~ '^[0-9a-f]{64}$'`,
    ),
  }),
)
