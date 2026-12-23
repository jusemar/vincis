import { sql } from 'drizzle-orm'
import { check, index, integer, jsonb, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core'
import { emissorEmpresas } from '../emissor_empresas/tabela'
import { usuarios } from '../usuarios/tabela'

/**
 * Quem pode agir no emissor em nome de cada empresa, e como.
 *
 * É uma autorização interna da Vincis. Não é procuração e não autoriza ninguém
 * perante a prefeitura, a Receita Federal ou o sistema nacional da NFS-e.
 * Registros nunca são apagados: revogar muda o status e preserva o histórico.
 */
export const emissorAcessos = pgTable(
  'emissor_acessos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => emissorEmpresas.empresaId),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id),
    papel: varchar('papel', { length: 20 }).notNull(),
    /** Ações que o papel admite, mas não traz ligadas. */
    extras: jsonb('extras').$type<string[]>().notNull().default([]),
    status: varchar('status', { length: 20 }).notNull().default('pendente'),
    /** Muda a cada alteração, para a auditoria dizer com que acesso cada ato foi feito. */
    versao: integer('versao').notNull().default(1),
    /** Prazo para aceitar o convite. */
    expiraEm: timestamp('expira_em'),
    /** Fim do próprio acesso, quando foi concedido por tempo determinado. */
    validoAte: timestamp('valido_ate'),
    concedidoPorId: uuid('concedido_por_id')
      .notNull()
      .references(() => usuarios.id),
    respondidoEm: timestamp('respondido_em'),
    revogadoEm: timestamp('revogado_em'),
    revogadoPorId: uuid('revogado_por_id').references(() => usuarios.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    vivoUnique: uniqueIndex('emissor_acessos_vivo_unique')
      .on(t.empresaId, t.usuarioId)
      .where(sql`${t.status} in ('pendente', 'ativo')`),
    usuarioStatusIdx: index('emissor_acessos_usuario_status_idx').on(t.usuarioId, t.status),
    papelValido: check(
      'emissor_acessos_papel_valido',
      sql`${t.papel} in ('proprietario', 'administrador', 'contador', 'emissor', 'consulta')`,
    ),
    statusValido: check(
      'emissor_acessos_status_valido',
      sql`${t.status} in ('pendente', 'ativo', 'recusado', 'revogado')`,
    ),
  }),
)
