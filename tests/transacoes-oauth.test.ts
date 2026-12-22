import { afterAll, expect, it } from 'vitest'
import { eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { transacoesOauth as tabela } from '@/db/schema'
import { hashSegredo } from '@/features/usuarios/lib/gerar-token'
import {
  criarTransacaoOauth,
  finalizarTransacaoOauth,
  limparTransacoesExpiradas,
} from '@/features/usuarios/lib/identidades/transacoes-oauth'
import { criarContas, limparContas } from './setup/contas-de-teste'

const login = { finalidade: 'login' } as const
const hashes: string[] = []
async function iniciar() {
  const prova = await criarTransacaoOauth(login)
  hashes.push(hashSegredo(prova.estado))
  return prova
}

afterAll(async () => {
  await db.delete(tabela).where(inArray(tabela.estadoHash, hashes))
})

it('guarda apenas hashes e exige navegador, estado e finalidade originais', async () => {
  const a = await iniciar()
  const b = await iniciar()
  const [linha] = await db
    .select()
    .from(tabela)
    .where(eq(tabela.estadoHash, hashSegredo(a.estado)))
  expect(linha.navegadorHash === hashSegredo(a.navegador)).toBe(true)
  expect([a.estado, a.navegador].some((s) => JSON.stringify(linha).includes(s))).toBe(false)
  expect(await finalizarTransacaoOauth(login, { ...a, navegador: b.navegador }, 'consumir')).toBe(false)
  expect(await finalizarTransacaoOauth({ finalidade: 'cadastro' }, a, 'consumir')).toBe(false)
  expect(await finalizarTransacaoOauth(login, a, 'cancelar')).toBe(true)
  expect(await finalizarTransacaoOauth(login, a, 'consumir')).toBe(false)
})

it('somente uma operação simultânea consome a transação', async () => {
  const prova = await iniciar()
  const resultados = await Promise.all(
    Array.from({ length: 6 }, () => finalizarTransacaoOauth(login, prova, 'consumir')),
  )
  expect(resultados.filter(Boolean)).toHaveLength(1)
  expect(await finalizarTransacaoOauth(login, prova, 'cancelar')).toBe(false)
})

it('transações de vinculação não podem mudar de conta', async () => {
  const sufixo = '@fluxo-oauth.teste'
  const { a, b } = await criarContas(
    sufixo,
    { a: { perfil: 'cliente' }, b: { perfil: 'cliente' } },
    '119392',
  )
  try {
    const alvo = { finalidade: 'vinculacao', usuarioId: a.id } as const
    const prova = await criarTransacaoOauth(alvo)
    expect(await finalizarTransacaoOauth({ ...alvo, usuarioId: b.id }, prova, 'consumir')).toBe(false)
    expect(await finalizarTransacaoOauth(alvo, prova, 'consumir')).toBe(true)
  } finally {
    await limparContas(sufixo)
  }
})

it('expiradas são recusadas e limpas sem apagar a transação válida', async () => {
  const expirada = await iniciar()
  const valida = await iniciar()
  await db
    .update(tabela)
    .set({
      createdAt: sql`now() - interval '11 minutes'`,
      expiraEm: sql`now() - interval '1 minute'`,
    })
    .where(eq(tabela.estadoHash, hashSegredo(expirada.estado)))
  expect(await finalizarTransacaoOauth(login, expirada, 'consumir')).toBe(false)
  expect(await limparTransacoesExpiradas()).toHaveLength(1)
  expect(await finalizarTransacaoOauth(login, valida, 'consumir')).toBe(true)
})
