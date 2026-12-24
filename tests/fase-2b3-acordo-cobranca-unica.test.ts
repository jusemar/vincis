import { and, eq, inArray, sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/connection'
import { atendimentos, cobrancasPix, oportunidadePagamentos, oportunidadePropostas, oportunidades } from '@/db/schema'
import { acompanharPagamentoDoAcordo, iniciarPagamentoDoAcordo } from '@/features/pagamentos/actions/pagamento-acordo'
import { sincronizarCobranca } from '@/features/pagamentos/lib/cobrancas'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { efiDeTeste } from './setup/efi-de-teste'
import { limparAtendimentosDosPrestadores } from './setup/limpeza-atendimentos'
import { comSessao, entrarComo, sairDaSessao } from './setup/sessao'

/**
 * Acordo de orçamento: um acordo, uma cobrança, um pagamento, um Atendimento.
 * As mesmas garantias do serviço pago (`fase-2b2-cobranca-unica`). Efí
 * simulada, banco real.
 */
const pausa = vi.hoisted(() => ({ antesDeAbrir: null as null | (() => Promise<void>) }))
vi.mock('@/features/pagamentos/lib/cobrancas', async (original) => {
  const real = await original<typeof import('@/features/pagamentos/lib/cobrancas')>()
  return {
    ...real,
    // O instante exato da corrida: depois de `jaPago`, antes da cobrança.
    abrirCobrancaPix: async (pedido: Parameters<typeof real.abrirCobrancaPix>[0]) => {
      const esperar = pausa.antesDeAbrir
      pausa.antesDeAbrir = null
      await esperar?.()
      return real.abrirCobrancaPix(pedido)
    },
  }
})

const SUFIXO = '@fase2b3.teste'
let c: Record<'pro' | 'a' | 'b', ContaDeTeste>

async function criarAcordo(dono: ContaDeTeste = c.a, valor = 90_000) {
  const [oportunidade] = await db
    .insert(oportunidades)
    .values({ clienteUsuarioId: dono.id, categoria: 'contabilidade', titulo: 'Regularização do CNPJ', descricao: 'Preciso regularizar o CNPJ da empresa.', visibilidade: 'privada', destinatarioId: c.pro.id })
    .returning({ id: oportunidades.id })
  await db.insert(oportunidadePropostas).values({ oportunidadeId: oportunidade.id, prestadorId: c.pro.id, mensagem: 'Faço em dez dias.', valorCentavos: valor, valorAcordadoCentavos: valor, status: 'aceita' })
  return oportunidade.id
}
const iniciar = (oportunidadeId: string) => iniciarPagamentoDoAcordo({ oportunidadeId })
const cobrancas = (id: string) => db.select().from(cobrancasPix).where(and(eq(cobrancasPix.finalidade, 'acordo'), eq(cobrancasPix.referenciaId, id)))
const pagamentos = (id: string) => db.select().from(oportunidadePagamentos).where(eq(oportunidadePagamentos.oportunidadeId, id))
const atendimentosDe = (id: string) => db.select().from(atendimentos).where(eq(atendimentos.oportunidadeId, id))
async function emitir(id: string) {
  const r = await iniciar(id)
  if (r.situacao !== 'cobranca') throw new Error(r.situacao)
  return r.cobranca
}
async function pagar(cobrancaId: string) {
  const [linha] = await db.select().from(cobrancasPix).where(eq(cobrancasPix.id, cobrancaId))
  efiDeTeste.pagar(linha.txid)
  return sincronizarCobranca(cobrancaId, { forcar: true })
}

beforeAll(async () => {
  c = await criarContas(SUFIXO, { pro: { perfil: 'profissional', prestador: 'profissional' }, a: { perfil: 'cliente' }, b: { perfil: 'cliente' } }, '119483')
}, 60_000)
beforeEach(() => {
  efiDeTeste.limpar()
  entrarComo(c.a.token)
})
afterEach(async () => {
  pausa.antesDeAbrir = null
  sairDaSessao()
  const clientes = [c.a.id, c.b.id]
  await limparAtendimentosDosPrestadores([c.pro.id])
  await db.delete(oportunidadePagamentos).where(inArray(oportunidadePagamentos.clienteUsuarioId, clientes))
  await db.delete(oportunidades).where(inArray(oportunidades.clienteUsuarioId, clientes))
  await db.delete(cobrancasPix).where(inArray(cobrancasPix.clienteUsuarioId, clientes))
})
afterAll(() => limparContas(SUFIXO), 60_000)

describe('requisições que se cruzam', () => {
  it('pago entre a conferência e a emissão: não nasce outra cobrança', async () => {
    const id = await criarAcordo()
    pausa.antesDeAbrir = async () => {
      expect((await pagar((await emitir(id)).id))?.efeito).toBe('aplicado')
    }
    expect(await iniciar(id)).toMatchObject({ situacao: 'pago', protocolo: expect.any(String) })
    expect(await cobrancas(id)).toHaveLength(1)
    expect(efiDeTeste.total).toBe(1)
    expect(await pagamentos(id)).toHaveLength(1)
    expect(await atendimentosDe(id)).toHaveLength(1)
  })

  it('dez requisições simultâneas: uma cobrança, emitida uma vez', async () => {
    const id = await criarAcordo()
    const respostas = await Promise.all(Array.from({ length: 10 }, () => iniciar(id)))
    expect(respostas.every(({ situacao }) => ['cobranca', 'gerando'].includes(situacao))).toBe(true)
    expect(await cobrancas(id)).toHaveLength(1)
    expect(efiDeTeste.emissoes).toBe(1)
  })

  it('confirmação e novos pedidos ao mesmo tempo, 25 vezes: nunca duplica nem trava', async () => {
    for (let i = 0; i < 25; i++) {
      const id = await criarAcordo()
      const cobranca = await emitir(id)
      await Promise.all([pagar(cobranca.id), iniciar(id), iniciar(id), sincronizarCobranca(cobranca.id, { forcar: true }), iniciar(id)])
      expect(await cobrancas(id)).toHaveLength(1)
      expect(await pagamentos(id)).toHaveLength(1)
      expect(await atendimentosDe(id)).toHaveLength(1)
    }
  }, 60_000)

  it('Pix antigo sendo confirmado enquanto outra cobrança é aberta: a confirmação vence', async () => {
    for (let i = 0; i < 15; i++) {
      const id = await criarAcordo()
      const antiga = await emitir(id)
      await db.update(cobrancasPix).set({ status: 'expirada' }).where(eq(cobrancasPix.id, antiga.id))
      await Promise.all([pagar(antiga.id), iniciar(id), iniciar(id)])
      expect(await pagamentos(id)).toHaveLength(1)
      expect(await atendimentosDe(id)).toHaveLength(1)
      expect(await iniciar(id)).toMatchObject({ situacao: 'pago', protocolo: expect.any(String) })
    }
  }, 60_000)
})

describe('falha de comunicação com a Efí', () => {
  it('resposta perdida: novas tentativas retomam a mesma cobrança, e um pagamento abre um Atendimento', async () => {
    const id = await criarAcordo()
    efiDeTeste.perderProximasRespostas(1)
    expect((await iniciar(id)).situacao).toBe('indisponivel')
    const [perdida] = await cobrancas(id)
    expect(perdida).toMatchObject({ status: 'falhou', erro: 'efi_indisponivel' })

    await Promise.all(Array.from({ length: 6 }, () => iniciar(id)))
    const cobranca = await emitir(id)
    expect(cobranca.id).toBe(perdida.id)
    expect(await cobrancas(id)).toHaveLength(1)
    expect(efiDeTeste.total).toBe(1)
    await pagar(cobranca.id)
    expect(await pagamentos(id)).toHaveLength(1)
    expect(await atendimentosDe(id)).toHaveLength(1)
  })

  it('tentativa antiga demais não é retomada: nasce outra', async () => {
    const id = await criarAcordo()
    efiDeTeste.perderProximasRespostas(1)
    await iniciar(id)
    const [falha] = await cobrancas(id)
    await db.update(cobrancasPix).set({ createdAt: sql`now() - interval '55 minutes'` }).where(eq(cobrancasPix.id, falha.id))
    expect((await emitir(id)).id).not.toBe(falha.id)
  })
})

describe('Pix confirmado com atraso', () => {
  /** A primeira venceu sem confirmação e o Cliente já tem outra na tela. */
  async function comDuas() {
    const id = await criarAcordo()
    const antiga = await emitir(id)
    await db.update(cobrancasPix).set({ status: 'expirada' }).where(eq(cobrancasPix.id, antiga.id))
    return { id, antiga, nova: await emitir(id) }
  }

  it('quita o acordo, e a tela deixa de oferecer o QR Code mais novo', async () => {
    const { id, antiga, nova } = await comDuas()
    const quitada = await pagar(antiga.id)
    expect(quitada?.efeito).toBe('aplicado')
    const pago = { situacao: 'pago', protocolo: quitada?.protocolo }
    expect(await acompanharPagamentoDoAcordo({ oportunidadeId: id })).toEqual(pago)
    expect(await iniciar(id)).toEqual(pago)
    // Vencida depois, continua "pago", e não "gere um novo Pix".
    await db.update(cobrancasPix).set({ status: 'expirada' }).where(eq(cobrancasPix.id, nova.id))
    expect(await acompanharPagamentoDoAcordo({ oportunidadeId: id })).toEqual(pago)
  })

  it('os dois pagos: um acordo quitado, um Atendimento, o outro fica para estorno e o Cliente é avisado', async () => {
    const { id, antiga, nova } = await comDuas()
    await pagar(antiga.id)
    expect(await pagar(nova.id)).toMatchObject({ status: 'paga', efeito: 'conflito' })
    expect(await pagamentos(id)).toHaveLength(1)
    expect(await atendimentosDe(id)).toHaveLength(1)
    expect(await acompanharPagamentoDoAcordo({ oportunidadeId: id })).toMatchObject({ situacao: 'indisponivel', mensagem: expect.stringContaining('estorno') })
  })
})

it('acordos distintos, do mesmo Cliente ou de outro, continuam independentes', async () => {
  const [um, dois, deB] = [await criarAcordo(), await criarAcordo(), await criarAcordo(c.b)]
  await pagar((await emitir(um)).id)
  await pagar((await emitir(dois)).id)
  await comSessao(c.b.token, async () => pagar((await emitir(deB)).id))
  for (const id of [um, dois, deB]) {
    expect(await pagamentos(id)).toHaveLength(1)
    expect(await atendimentosDe(id)).toHaveLength(1)
  }
})
