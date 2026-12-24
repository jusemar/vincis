import { and, eq, sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/connection'
import { assinaturaPagamentos, assinaturas, cobrancasPix } from '@/db/schema'
import { cancelarMeuPlano } from '@/features/assinaturas/actions/cancelar-plano'
import { acompanharPagamentoDoPlano, iniciarPagamentoDoPlano } from '@/features/assinaturas/actions/pagamento-plano'
import { sincronizarCobranca } from '@/features/pagamentos/lib/cobrancas'
import { processarAvisosDePix, reconciliarCobrancasPix } from '@/features/pagamentos/lib/webhook-efi'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { efiDeTeste } from './setup/efi-de-teste'
import { criarMensalComMesDoisAberto, criarPlano, limparPlanos, tornarContadorVincis, VALOR_MENSAL } from './setup/planos-de-teste'
import { entrarComo, sairDaSessao } from './setup/sessao'

/** Plano e mensalidade: um devido, uma cobrança, um pagamento. Efí simulada, banco real. */
const pausa = vi.hoisted(() => ({ antesDeAbrir: null as null | (() => Promise<void>) }))
vi.mock('@/features/pagamentos/lib/cobrancas', async (original) => {
  const real = await original<typeof import('@/features/pagamentos/lib/cobrancas')>()
  return {
    ...real,
    // O instante da corrida: depois de apurar o devido, antes da cobrança.
    abrirCobrancaPix: async (...args: Parameters<typeof real.abrirCobrancaPix>) => {
      const esperar = pausa.antesDeAbrir
      pausa.antesDeAbrir = null
      await esperar?.()
      return real.abrirCobrancaPix(...args)
    },
  }
})

const SUFIXO = '@fase2b4-plano.teste'
let c: Record<'contador' | 'a', ContaDeTeste>

const iniciar = (assinaturaId: string) => iniciarPagamentoDoPlano({ assinaturaId })
const acompanhar = (assinaturaId: string) => acompanharPagamentoDoPlano({ assinaturaId })
const cobrancas = (id: string) =>
  db.select().from(cobrancasPix).where(and(eq(cobrancasPix.finalidade, 'assinatura'), eq(cobrancasPix.referenciaId, id)))
const pagamentos = (id: string) => db.select().from(assinaturaPagamentos).where(eq(assinaturaPagamentos.assinaturaId, id))
const statusDe = async (id: string) => (await db.select().from(assinaturas).where(eq(assinaturas.id, id)))[0].status
async function emitir(id: string) {
  const r = await iniciar(id)
  if (r.situacao !== 'cobranca') throw new Error(JSON.stringify(r))
  return r.cobranca
}
async function pagar(cobrancaId: string) {
  const [linha] = await db.select().from(cobrancasPix).where(eq(cobrancasPix.id, cobrancaId))
  efiDeTeste.pagar(linha.txid)
  return sincronizarCobranca(cobrancaId, { forcar: true })
}
const expirar = (cobrancaId: string) => db.update(cobrancasPix).set({ status: 'expirada' }).where(eq(cobrancasPix.id, cobrancaId))

beforeAll(async () => {
  c = await criarContas(SUFIXO, { contador: { perfil: 'profissional', prestador: 'profissional' }, a: { perfil: 'cliente' } }, '119484')
  await tornarContadorVincis(c.contador.id)
}, 60_000)
beforeEach(() => {
  efiDeTeste.limpar()
  entrarComo(c.a.token)
})
afterEach(async () => {
  pausa.antesDeAbrir = null
  sairDaSessao()
  await limparPlanos([c.a.id])
})
afterAll(() => limparContas(SUFIXO), 60_000)

const TIPOS = [
  { nome: 'prazo fechado', criar: () => criarPlano({ clienteId: c.a.id, meses: 6 }), valor: VALOR_MENSAL * 6, antes: 0 },
  { nome: 'primeiro mês do mensal', criar: () => criarPlano({ clienteId: c.a.id }), valor: VALOR_MENSAL, antes: 0 },
  { nome: 'mensalidade seguinte', criar: () => criarMensalComMesDoisAberto(c.a.id), valor: VALOR_MENSAL, antes: 1 },
]

describe.each(TIPOS)('$nome', ({ criar, valor, antes }) => {
  it('pago entre a apuração e a emissão: não nasce outra cobrança', async () => {
    const id = await criar()
    pausa.antesDeAbrir = async () => {
      const cobranca = await emitir(id)
      expect(cobranca.valorCentavos).toBe(valor)
      expect((await pagar(cobranca.id))?.efeito).toBe('aplicado')
    }
    expect(await iniciar(id)).toEqual({ situacao: 'pago' })
    expect(await cobrancas(id)).toHaveLength(1)
    expect(efiDeTeste.total).toBe(1)
    expect(await pagamentos(id)).toHaveLength(antes + 1)
  })

  it('oito requisições simultâneas: uma cobrança, emitida uma vez', async () => {
    const id = await criar()
    const respostas = await Promise.all(Array.from({ length: 8 }, () => iniciar(id)))
    expect(respostas.every(({ situacao }) => ['cobranca', 'gerando'].includes(situacao))).toBe(true)
    expect(await cobrancas(id)).toHaveLength(1)
    expect(efiDeTeste.emissoes).toBe(1)
  })

  it('confirmação e novos pedidos ao mesmo tempo, 12 vezes: nunca duplica nem trava', async () => {
    for (let i = 0; i < 12; i++) {
      const id = await criar()
      const cobranca = await emitir(id)
      await Promise.all([pagar(cobranca.id), iniciar(id), iniciar(id), sincronizarCobranca(cobranca.id, { forcar: true })])
      expect(await cobrancas(id)).toHaveLength(1)
      expect(await pagamentos(id)).toHaveLength(antes + 1)
    }
  }, 60_000)

  it('resposta da Efí perdida: a tentativa seguinte retoma a mesma cobrança', async () => {
    const id = await criar()
    efiDeTeste.perderProximasRespostas(1)
    expect((await iniciar(id)).situacao).toBe('indisponivel')
    const [perdida] = await cobrancas(id)
    const cobranca = await emitir(id)
    expect(cobranca.id).toBe(perdida.id)
    expect(efiDeTeste.total).toBe(1)
    await pagar(cobranca.id)
    expect(await pagamentos(id)).toHaveLength(antes + 1)
  })

  it('Pix antigo confirmado com atraso: a tela deixa de oferecer o mais novo; pagos os dois, só um conta', async () => {
    const id = await criar()
    const antiga = await emitir(id)
    await expirar(antiga.id)
    const nova = await emitir(id)
    expect((await pagar(antiga.id))?.efeito).toBe('aplicado')
    expect(await acompanhar(id)).toEqual({ situacao: 'pago' })
    expect(await iniciar(id)).toEqual({ situacao: 'pago' })
    expect(await pagar(nova.id)).toMatchObject({ status: 'paga', efeito: 'conflito' })
    expect(await pagamentos(id)).toHaveLength(antes + 1)
    expect((await acompanhar(id)).situacao).toBe('indisponivel')
  })

  it('Pix vencido sem pagamento: continua "expirou" e o próximo clique emite outro', async () => {
    const id = await criar()
    const antiga = await emitir(id)
    await expirar(antiga.id)
    expect(await acompanhar(id)).toMatchObject({ situacao: 'indisponivel', mensagem: expect.stringContaining('expirou') })
    expect((await emitir(id)).id).not.toBe(antiga.id)
  })

  it('cancelado entre a apuração e a emissão: nenhuma cobrança nasce', async () => {
    const id = await criar()
    pausa.antesDeAbrir = async () => {
      expect((await cancelarMeuPlano({ assinaturaId: id })).sucesso).toBe(true)
    }
    expect((await iniciar(id)).situacao).toBe('recusado')
    expect(await cobrancas(id)).toHaveLength(0)
    expect(await statusDe(id)).toBe('cancelada')
  })
})

it('plano com contador e Pix vencido (vaga reconferida): pago no meio do caminho não gera outra', async () => {
  const id = await criarPlano({ clienteId: c.a.id, prestadorId: c.contador.id })
  const antiga = await emitir(id)
  await expirar(antiga.id)
  pausa.antesDeAbrir = async () => {
    expect((await pagar(antiga.id))?.efeito).toBe('aplicado')
  }
  expect(await iniciar(id)).toEqual({ situacao: 'pago' })
  expect(await cobrancas(id)).toHaveLength(1)

  // E sem corrida, o caminho da vaga continua emitindo normalmente.
  const outro = await criarPlano({ clienteId: c.a.id, prestadorId: c.contador.id })
  await expirar((await emitir(outro)).id)
  await pagar((await emitir(outro)).id)
  expect(await statusDe(outro)).toBe('ativa')
})

it('mês 1 pago não impede cobrar o mês 2, e o mês 2 só é cobrado uma vez', async () => {
  const id = await criarMensalComMesDoisAberto(c.a.id)
  const cobranca = await emitir(id)
  await pagar(cobranca.id)
  expect(await iniciar(id)).toEqual({ situacao: 'pago' })
  expect((await cobrancas(id)).map((l) => (l.contexto as { competenciaNumero?: number }).competenciaNumero)).toEqual([2])
})

describe('aviso atrasado', () => {
  async function avisoSemRespostaDaEfi(expirada: boolean) {
    const id = await criarPlano({ clienteId: c.a.id })
    const cobranca = await emitir(id)
    const [{ txid }] = await cobrancas(id)
    await db
      .update(cobrancasPix)
      .set({ expiraEm: sql`now() - interval '1 minute'`, ...(expirada ? { status: 'expirada' } : {}) })
      .where(eq(cobrancasPix.id, cobranca.id))
    // O aviso chega, mas a consulta de confirmação não responde.
    efiDeTeste.falharProximasConsultas(1)
    const resumo = await processarAvisosDePix([{ endToEndId: `E2E${txid}`.slice(0, 32), txid, valor: '240.00' }])
    expect(resumo.ignorados).toBe(1)
    efiDeTeste.pagar(txid)
    return id
  }

  it('Pix aguardando: a rotina diária recupera', async () => {
    const id = await avisoSemRespostaDaEfi(false)
    await reconciliarCobrancasPix()
    expect(await statusDe(id)).toBe('ativa')
  })

  it('Pix já marcado como expirado: a rotina diária também recupera', async () => {
    const id = await avisoSemRespostaDaEfi(true)
    await reconciliarCobrancasPix()
    expect(await statusDe(id)).toBe('ativa')
    expect(await pagamentos(id)).toHaveLength(1)
  })
})
