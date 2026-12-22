import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db/connection'
import { transacoesOauth as tabela } from '@/db/schema'
import { FinalidadeOauthSchema } from '../../schemas/identidade-externa'
import { gerarToken, hashSegredo } from '../gerar-token'

type Finalidade = z.infer<typeof FinalidadeOauthSchema>
const segredo = z.string().regex(/^[a-f0-9]{64}$/)

// Limpeza oportunista em lotes pequenos. Não depende de cron nem mantém
// bloqueios sobre transações que outra instância já está limpando.
export async function limparTransacoesExpiradas() {
  return db
    .delete(tabela)
    .where(
      sql`${tabela.id} in (
    select id from ${tabela} where expira_em <= now()
    order by expira_em limit 100 for update skip locked
  )`,
    )
    .returning({ id: tabela.id })
}

// Uso interno no servidor. O segredo do navegador destina-se exclusivamente
// a um cookie HttpOnly futuro, separado do estado enviado ao provedor.
export async function criarTransacaoOauth(entrada: Finalidade) {
  const alvo = FinalidadeOauthSchema.parse(entrada)
  const estado = gerarToken()
  const navegador = gerarToken()
  await limparTransacoesExpiradas()
  await db.insert(tabela).values({
    ...alvo,
    estadoHash: estado.hash,
    navegadorHash: navegador.hash,
    expiraEm: sql`now() + interval '10 minutes'`,
  })
  return { estado: estado.token, navegador: navegador.token }
}

// A transição terminal é um único UPDATE condicional. Consumir e cancelar
// disputam a mesma linha, sem intervalo entre a validação e a escrita.
export async function finalizarTransacaoOauth(
  entrada: Finalidade,
  prova: { estado: string; navegador: string },
  desfecho: 'consumir' | 'cancelar',
) {
  const alvo = FinalidadeOauthSchema.parse(entrada)
  if (!segredo.safeParse(prova.estado).success || !segredo.safeParse(prova.navegador).success) return false
  const [registro] = await db
    .update(tabela)
    .set(
      desfecho === 'consumir'
        ? { consumidaEm: sql`clock_timestamp()` }
        : { canceladaEm: sql`clock_timestamp()` },
    )
    .where(
      and(
        eq(tabela.estadoHash, hashSegredo(prova.estado)),
        eq(tabela.navegadorHash, hashSegredo(prova.navegador)),
        eq(tabela.finalidade, alvo.finalidade),
        alvo.finalidade === 'vinculacao' ? eq(tabela.usuarioId, alvo.usuarioId) : isNull(tabela.usuarioId),
        gt(tabela.expiraEm, sql`clock_timestamp()`),
        isNull(tabela.consumidaEm),
        isNull(tabela.canceladaEm),
      ),
    )
    .returning({ id: tabela.id })
  return Boolean(registro)
}
