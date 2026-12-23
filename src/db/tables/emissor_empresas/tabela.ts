import { sql } from 'drizzle-orm'
import { check, index, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core'
import { empresas } from '../empresas/tabela'
import { usuarios } from '../usuarios/tabela'

/**
 * Empresa que emite NFS-e. Complementa `empresas` (mesma identificação) e é
 * separada de `empresa_membros` de propósito: aquele vínculo abre o escritório
 * do prestador, e quem só emite nota não trabalha em escritório nenhum.
 *
 * O `empresa_id` é também o dono dos dados no banco fiscal independente. Não há
 * chave estrangeira entre os dois bancos: o CNPJ é conferido a cada pedido.
 */
export const emissorEmpresas = pgTable(
  'emissor_empresas',
  {
    empresaId: uuid('empresa_id')
      .primaryKey()
      .references(() => empresas.id),
    /** Nulo até o cadastro fiscal ser salvo no emissor. */
    cnpj: varchar('cnpj', { length: 14 }),
    /** `pendente` até o certificado A1 comprovar o CNPJ. */
    situacao: varchar('situacao', { length: 20 }).notNull().default('pendente'),
    comprovadaEm: timestamp('comprovada_em'),
    comprovadaPorId: uuid('comprovada_por_id').references(() => usuarios.id),
    criadaPorId: uuid('criada_por_id')
      .notNull()
      .references(() => usuarios.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    // Digitar um CNPJ não reserva nada: só a comprovação é exclusiva.
    cnpjComprovadoUnique: uniqueIndex('emissor_empresas_cnpj_comprovado_unique')
      .on(t.cnpj)
      .where(sql`${t.situacao} = 'comprovada'`),
    criadaPorIdx: index('emissor_empresas_criada_por_idx').on(t.criadaPorId),
    situacaoValida: check('emissor_empresas_situacao_valida', sql`${t.situacao} in ('pendente', 'comprovada')`),
    cnpjValido: check('emissor_empresas_cnpj_valido', sql`${t.cnpj} is null or ${t.cnpj} ~ '^[0-9A-Z]{12}[0-9]{2}$'`),
    comprovacaoCompleta: check(
      'emissor_empresas_comprovacao_completa',
      sql`${t.situacao} <> 'comprovada' or (${t.cnpj} is not null and ${t.comprovadaEm} is not null)`,
    ),
  }),
)
