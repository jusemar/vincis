import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { usuarios } from '../usuarios/tabela'

/**
 * Identidade Google já comprovada, mas ainda sem conta: aguarda a pessoa criar
 * a conta ou provar que é dona de uma conta existente.
 *
 * - O navegador guarda só um segredo aleatório em cookie HttpOnly; aqui fica o
 *   hash dele. Identidade, e-mail e conta nunca vêm da tela.
 * - O código (SMS ou e-mail) só existe como hash, e as tentativas são contadas
 *   NESTA linha, travada: pedidos simultâneos não ganham tentativas extras.
 * - `usuario_id` nulo com código pedido é a busca manual que não encontrou
 *   conta apta: o fluxo responde igual, sem revelar quem é cliente.
 * - Uso único (`concluida_em`) e vida curta; vencidas são apagadas.
 */
export const googlePendencias = pgTable(
  'google_pendencias',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    provaHash: varchar('prova_hash', { length: 64 }).notNull().unique(),
    sub: varchar('sub', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    /** `email_verified` informado pelo Google. */
    emailVerificado: boolean('email_verificado').notNull(),
    /** O Google também tem autoridade sobre o endereço (Gmail ou Workspace). */
    emailAutoritativo: boolean('email_autoritativo').notNull(),
    nome: varchar('nome', { length: 255 }),

    usuarioId: uuid('usuario_id').references(() => usuarios.id, { onDelete: 'cascade' }),
    codigoHash: varchar('codigo_hash', { length: 64 }),
    codigoEnviadoEm: timestamp('codigo_enviado_em'),
    codigoExpiraEm: timestamp('codigo_expira_em'),
    tentativas: integer('tentativas').notNull().default(0),
    envios: integer('envios').notNull().default(0),

    expiraEm: timestamp('expira_em').notNull(),
    concluidaEm: timestamp('concluida_em'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    validade: index('google_pendencias_expiracao_idx').on(t.expiraEm),
    usuario: index('google_pendencias_usuario_idx').on(t.usuarioId),
    limites: check(
      'google_pendencias_limites_validos',
      sql`${t.tentativas} between 0 and 5 and ${t.envios} between 0 and 5`,
    ),
    email: check('google_pendencias_email_coerente', sql`not ${t.emailAutoritativo} or ${t.emailVerificado}`),
    // Um código sem conta não pode existir: só a conta localizada recebe um.
    codigo: check(
      'google_pendencias_codigo_coerente',
      sql`${t.codigoHash} is null or (${t.usuarioId} is not null and ${t.codigoExpiraEm} is not null)`,
    ),
  }),
)
