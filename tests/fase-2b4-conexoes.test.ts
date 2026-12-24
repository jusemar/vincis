import { eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { db } from '@/db/connection'
import { assinaturas, cobrancasPix } from '@/db/schema'
import { iniciarPagamentoDoPlano } from '@/features/assinaturas/actions/pagamento-plano'
import { sincronizarCobranca } from '@/features/pagamentos/lib/cobrancas'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { efiDeTeste } from './setup/efi-de-teste'
import { criarPlano, limparPlanos, tornarContadorVincis } from './setup/planos-de-teste'
import { entrarComo, sairDaSessao } from './setup/sessao'

/**
 * Mais pagamentos de plano ao mesmo tempo do que conexões no pool (10): quem
 * segura uma conexão não pode ficar esperando outra.
 */
const SUFIXO = '@fase2b4-conexoes.teste'
const QUANTOS = 14
let c: Record<'contador' | 'a', ContaDeTeste>

beforeAll(async () => {
  c = await criarContas(SUFIXO, { contador: { perfil: 'profissional', prestador: 'profissional' }, a: { perfil: 'cliente' } }, '119486')
  await tornarContadorVincis(c.contador.id)
}, 60_000)
beforeEach(() => {
  efiDeTeste.limpar()
  entrarComo(c.a.token)
})
afterAll(async () => {
  sairDaSessao()
  await limparPlanos([c.a.id])
  await limparContas(SUFIXO)
}, 60_000)

async function emitidos() {
  const ids: string[] = []
  for (let i = 0; i < QUANTOS; i++) {
    const id = await criarPlano({ clienteId: c.a.id, prestadorId: c.contador.id })
    if ((await iniciarPagamentoDoPlano({ assinaturaId: id })).situacao !== 'cobranca') throw new Error('sem cobrança')
    ids.push(id)
  }
  return { ids, cobrancas: await db.select().from(cobrancasPix).where(inArray(cobrancasPix.referenciaId, ids)) }
}

it('confirmações simultâneas de planos diferentes', async () => {
  const { ids, cobrancas } = await emitidos()
  cobrancas.forEach(({ txid }) => efiDeTeste.pagar(txid))
  await Promise.all(cobrancas.map(({ id }) => sincronizarCobranca(id, { forcar: true })))
  expect((await db.select().from(assinaturas).where(inArray(assinaturas.id, ids))).every((a) => a.status === 'ativa')).toBe(true)
}, 20_000)

it('novos Pix simultâneos de planos do mesmo contador, depois de vencidos', async () => {
  const { ids, cobrancas } = await emitidos()
  await db.update(cobrancasPix).set({ status: 'expirada' }).where(inArray(cobrancasPix.id, cobrancas.map(({ id }) => id)))
  const respostas = await Promise.all(ids.map((assinaturaId) => iniciarPagamentoDoPlano({ assinaturaId })))
  expect(respostas.every(({ situacao }) => situacao === 'cobranca')).toBe(true)
  expect(await db.select().from(cobrancasPix).where(eq(cobrancasPix.status, 'aguardando_pagamento'))).toHaveLength(QUANTOS)
}, 20_000)
