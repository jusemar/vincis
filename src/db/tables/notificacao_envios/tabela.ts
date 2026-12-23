import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core'
import { usuarios } from '../usuarios/tabela'

/**
 * Fila e registro dos avisos enviados para fora da plataforma.
 *
 * Uma linha por destinatário, fato e canal, gravada na **mesma transação** do
 * fato: ou a oportunidade e os envios pendentes existem, ou nenhum dos dois. O
 * envio acontece depois, então uma falha do provedor nunca atrasa nem desfaz a
 * publicação — e o que ficou pendente continua aqui para ser recuperado.
 *
 * O índice único impede um segundo aviso do mesmo fato para a mesma pessoa. O
 * conteúdo nunca é guardado; o endereço, só a partir da tentativa de envio.
 *
 * Sem `empresa_id`: o destinatário é o usuário global, como em `notificacoes`.
 */
export const notificacaoEnvios = pgTable(
  'notificacao_envios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    destinatarioId: uuid('destinatario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    evento: varchar('evento', { length: 40 }).notNull(),
    canal: varchar('canal', { length: 20 }).notNull(),
    recursoId: uuid('recurso_id').notNull(),
    /**
     * Para onde foi: o e-mail hoje, o número quando houver WhatsApp. Fica
     * gravado porque o cadastro pode mudar depois. Nulo: nada foi tentado.
     */
    destino: varchar('destino', { length: 255 }),
    /**
     * `pendente` | `enviando` | `enviado` | `falhou` | `cancelado`. `enviado` é
     * só "aceito pelo provedor": se chegou à pessoa, quem diz é `entrega`.
     */
    status: varchar('status', { length: 12 }).notNull().default('pendente'),
    /** Código fechado da falha ou do cancelamento — nunca a mensagem do provedor. */
    motivo: varchar('motivo', { length: 40 }),
    tentativas: integer('tentativas').notNull().default(0),
    primeiraTentativaEm: timestamp('primeira_tentativa_em'),
    ultimaTentativaEm: timestamp('ultima_tentativa_em'),
    proximaTentativaEm: timestamp('proxima_tentativa_em').defaultNow().notNull(),
    enviadoEm: timestamp('enviado_em'),
    /** Identificador da mensagem no provedor, para rastrear uma reclamação. */
    provedorId: varchar('provedor_id', { length: 100 }),
    /**
     * O que aconteceu depois do aceite, **só com o destinatário original** — a
     * cópia oculta nunca mexe aqui: `atrasada`, `entregue`, `devolvida`,
     * `falhou` ou `reclamada`. Nulo: o provedor ainda não informou.
     */
    entrega: varchar('entrega', { length: 12 }),
    entregaEm: timestamp('entrega_em'),
    /** Quanto consome da cota: o provedor cobra um por endereço, cópia inclusive. */
    mensagens: integer('mensagens').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    fatoUnico: uniqueIndex('notificacao_envios_fato_unico').on(
      t.destinatarioId,
      t.evento,
      t.canal,
      t.recursoId,
    ),
    filaIdx: index('notificacao_envios_fila_idx').on(t.canal, t.status, t.proximaTentativaEm),
    // O teto diário e o ritmo contam as tentativas recentes.
    ritmoIdx: index('notificacao_envios_ritmo_idx').on(t.canal, t.ultimaTentativaEm),
    statusValido: check(
      'notificacao_envios_status_valido',
      sql`${t.status} in ('pendente', 'enviando', 'enviado', 'falhou', 'cancelado')`,
    ),
    entregaValida: check(
      'notificacao_envios_entrega_valida',
      sql`${t.entrega} is null or ${t.entrega} in ('atrasada', 'entregue', 'devolvida', 'falhou', 'reclamada')`,
    ),
  }),
)
