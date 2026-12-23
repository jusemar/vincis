import { boolean, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core'
import { usuarios } from '../usuarios/tabela'

/**
 * Preferência de recebimento de um aviso fora da plataforma.
 *
 * A linha só nasce quando a pessoa **escolhe** algo: sem linha, vale o padrão
 * do evento (`PADRAO_ATIVO`). É o que permite habilitar inicialmente quem já
 * tem conta sem gravar um consentimento que ninguém deu.
 *
 * Evento e canal são colunas separadas para que um canal futuro (WhatsApp)
 * tenha preferência própria sem mudar o modelo.
 *
 * Sem `empresa_id`: a preferência é do usuário global, não de um escritório.
 */
export const notificacaoPreferencias = pgTable(
  'notificacao_preferencias',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    evento: varchar('evento', { length: 40 }).notNull(),
    canal: varchar('canal', { length: 20 }).notNull(),
    ativo: boolean('ativo').notNull(),
    /** Por onde a escolha foi feita: `perfil`, `link_email` ou `provedor_email`. */
    origem: varchar('origem', { length: 20 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    unica: uniqueIndex('notificacao_preferencias_unica').on(t.usuarioId, t.evento, t.canal),
  }),
)
