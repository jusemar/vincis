import { and, eq, inArray, sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/connection'
import { atendimentos, cobrancasPix, contratacoesServico, servicos } from '@/db/schema'
import { sincronizarCobranca } from '@/features/pagamentos/lib/cobrancas'
import { contratarServicoGratuito, iniciarPagamentoDoServico } from '@/features/servicos/actions/contratar'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { efiDeTeste } from './setup/efi-de-teste'
import { limparAtendimentosDosPrestadores } from './setup/limpeza-atendimentos'
import { comSessao, entrarComo, sairDaSessao } from './setup/sessao'

/**
 * Serviço pago: um pedido, uma cobrança, uma contratação — também quando as
 * requisições se cruzam ou a resposta da Efí se perde. Efí simulada, banco real.
 */
const pausa = vi.hoisted(() => ({ antesDeAbrir: null as null | (() => Promise<void>) }))
vi.mock('@/features/pagamentos/lib/cobrancas', async (original) => {
  const real = await original<typeof import('@/features/pagamentos/lib/cobrancas')>()
  return {
    ...real,
    // O instante exato da corrida: depois da conferência, antes da cobrança.
    abrirCobrancaPix: async (pedido: Parameters<typeof real.abrirCobrancaPix>[0]) => {
      const esperar = pausa.antesDeAbrir
      pausa.antesDeAbrir = null
      await esperar?.()
      return real.abrirCobrancaPix(pedido)
    },
  }
})
const transporte = vi.hoisted(() => ({ responder: null as null | ((metodo: string, caminho: string) => unknown) }))
vi.mock('@/integracoes/efi/cliente', async (original) => ({
  ...(await original<typeof import('@/integracoes/efi/cliente')>()),
  chamarApiPixEfi: async (metodo: string, caminho: string) => transporte.responder?.(metodo, caminho),
}))

const SUFIXO = '@fase2b2.teste'
let c: Record<'pro' | 'a' | 'b', ContaDeTeste>

const criarServico = async (valorCentavos = 25_000) =>
  (await db.insert(servicos).values({ prestadorId: c.pro.id, nome: 'Abertura de MEI', descricaoCurta: 'Formalização.', modeloPreco: 'fixo', valorCentavos }).returning({ id: servicos.id }))[0].id
const cobrancas = (servicoId: string) => db.select().from(cobrancasPix).where(eq(cobrancasPix.referenciaId, servicoId)).orderBy(cobrancasPix.createdAt)
const contratacoes = (servicoId: string) => db.select().from(contratacoesServico).where(eq(contratacoesServico.servicoId, servicoId))
async function emitir(servicoId: string) {
  const r = await iniciarPagamentoDoServico({ servicoId })
  if (r.situacao !== 'cobranca') throw new Error(`${r.situacao}: ${'mensagem' in r ? r.mensagem : ''}`)
  return r.cobranca
}
async function pagar(cobrancaId: string) {
  const [linha] = await db.select().from(cobrancasPix).where(eq(cobrancasPix.id, cobrancaId))
  efiDeTeste.pagar(linha.txid)
  return sincronizarCobranca(cobrancaId, { forcar: true })
}

beforeAll(async () => {
  c = await criarContas(SUFIXO, {
    pro: { perfil: 'profissional', prestador: 'profissional' },
    a: { perfil: 'cliente' },
    b: { perfil: 'cliente' },
  }, '119482')
}, 60_000)
beforeEach(() => {
  efiDeTeste.limpar()
  entrarComo(c.a.token)
})
afterEach(async () => {
  pausa.antesDeAbrir = null
  sairDaSessao()
  await limparAtendimentosDosPrestadores([c.pro.id])
  await db.delete(contratacoesServico).where(eq(contratacoesServico.prestadorId, c.pro.id))
  await db.delete(cobrancasPix).where(inArray(cobrancasPix.clienteUsuarioId, [c.a.id, c.b.id]))
  await db.delete(servicos).where(eq(servicos.prestadorId, c.pro.id))
})
afterAll(() => limparContas(SUFIXO), 60_000)

describe('requisições que se cruzam', () => {
  it('pago entre a conferência e a emissão: a segunda não cobra de novo', async () => {
    const servicoId = await criarServico()
    pausa.antesDeAbrir = async () => {
      expect((await pagar((await emitir(servicoId)).id))?.efeito).toBe('aplicado')
    }
    const segunda = await iniciarPagamentoDoServico({ servicoId })
    expect(segunda).toMatchObject({ situacao: 'ja_contratado', protocolo: expect.any(String), atendimentoId: expect.any(String) })
    expect(await cobrancas(servicoId)).toHaveLength(1)
    expect(await contratacoes(servicoId)).toHaveLength(1)
    expect(efiDeTeste.total).toBe(1)
  })

  it('dez requisições simultâneas: uma cobrança, emitida uma vez', async () => {
    const servicoId = await criarServico()
    const respostas = await Promise.all(Array.from({ length: 10 }, () => iniciarPagamentoDoServico({ servicoId })))
    expect(respostas.every(({ situacao }) => ['cobranca', 'gerando'].includes(situacao))).toBe(true)
    expect(await cobrancas(servicoId)).toHaveLength(1)
    expect(efiDeTeste.emissoes).toBe(1)
  })

  it('confirmação e novos pedidos ao mesmo tempo, 25 vezes: nunca duplica nem trava', async () => {
    for (let i = 0; i < 25; i++) {
      const servicoId = await criarServico()
      const { id } = await emitir(servicoId)
      const respostas = await Promise.all([
        pagar(id), iniciarPagamentoDoServico({ servicoId }), iniciarPagamentoDoServico({ servicoId }), sincronizarCobranca(id, { forcar: true }), iniciarPagamentoDoServico({ servicoId }),
      ])
      expect(respostas).toHaveLength(5)
      expect(await cobrancas(servicoId)).toHaveLength(1)
      expect(await contratacoes(servicoId)).toHaveLength(1)
    }
  }, 60_000)
})

describe('falha de comunicação com a Efí', () => {
  it('resposta perdida: a nova tentativa reencontra a mesma cobrança, e um pagamento gera uma contratação', async () => {
    const servicoId = await criarServico()
    efiDeTeste.perderProximasRespostas(1)
    expect((await iniciarPagamentoDoServico({ servicoId })).situacao).toBe('indisponivel')
    const [perdida] = await cobrancas(servicoId)
    expect(perdida).toMatchObject({ status: 'falhou', erro: 'efi_indisponivel' })

    const [, ...simultaneas] = await Promise.all(Array.from({ length: 6 }, () => iniciarPagamentoDoServico({ servicoId })))
    expect(simultaneas.every(({ situacao }) => ['cobranca', 'gerando'].includes(situacao))).toBe(true)
    const cobranca = await emitir(servicoId)
    expect(cobranca.id).toBe(perdida.id)
    expect(await cobrancas(servicoId)).toHaveLength(1)
    expect(efiDeTeste.total).toBe(1)
    await pagar(cobranca.id)
    expect(await contratacoes(servicoId)).toHaveLength(1)
  })

  it('não retoma se o preço mudou, se a tentativa é antiga ou se a Efí recusou', async () => {
    for (const mudar of [
      (id: string) => db.update(servicos).set({ valorCentavos: 30_000 }).where(eq(servicos.id, id)),
      (id: string) => db.update(cobrancasPix).set({ createdAt: sql`now() - interval '55 minutes'` }).where(eq(cobrancasPix.referenciaId, id)),
      (id: string) => db.update(cobrancasPix).set({ erro: 'efi_recusou' }).where(eq(cobrancasPix.referenciaId, id)),
    ]) {
      const servicoId = await criarServico()
      efiDeTeste.perderProximasRespostas(1)
      await iniciarPagamentoDoServico({ servicoId })
      const [falha] = await cobrancas(servicoId)
      await mudar(servicoId)
      expect((await emitir(servicoId)).id).not.toBe(falha.id)
    }
  })

  it('na Efí, txid repetido é consultado em vez de virar erro ou outra cobrança', async () => {
    const { ErroEfi } = await import('@/integracoes/efi/cliente')
    const { criarCobrancaPixImediata } = await vi.importActual<typeof import('@/integracoes/efi/pix')>('@/integracoes/efi/pix')
    Object.assign(process.env, { EFI_CLIENT_ID: 'x', EFI_CLIENT_SECRET: 'x', EFI_PIX_KEY: 'x', EFI_CERTIFICATE_BASE64: 'eA==', EFI_SANDBOX: 'true' })
    const txid = 'a'.repeat(32)
    const chamadas: string[] = []
    const comExistente = (status: string, original: string, falha = new ErroEfi('Já utilizado', 409, 'txid_duplicado')) => {
      transporte.responder = (metodo, caminho) => {
        chamadas.push(`${metodo} ${caminho}`)
        if (metodo === 'PUT') throw falha
        return { txid, status, valor: { original }, pixCopiaECola: 'BRCODE', calendario: { criacao: new Date().toISOString(), expiracao: 3600 } }
      }
      return criarCobrancaPixImediata({ txid, valorCentavos: 25_000, expiracaoSegundos: 3600, solicitacaoPagador: 'Teste' })
    }
    await expect(comExistente('ATIVA', '250.00')).resolves.toMatchObject({ txid, copiaECola: 'BRCODE' })
    expect(chamadas).toEqual([`PUT /v2/cob/${txid}`, `GET /v2/cob/${txid}`])
    // Outro valor, já encerrada ou outra recusa: o erro original permanece.
    await expect(comExistente('ATIVA', '1.00')).rejects.toMatchObject({ codigo: 'txid_duplicado' })
    await expect(comExistente('CONCLUIDA', '250.00')).rejects.toMatchObject({ codigo: 'txid_duplicado' })
    await expect(comExistente('ATIVA', '250.00', new ErroEfi('Chave inválida', 400, 'chave_invalida'))).rejects.toMatchObject({ status: 400 })
    transporte.responder = null
  })
})

describe('pagamentos que chegam fora de hora', () => {
  it('Pix antigo confirmado com atraso não cria a segunda contratação: fica para estorno', async () => {
    const servicoId = await criarServico()
    const antiga = await emitir(servicoId)
    await db.update(cobrancasPix).set({ status: 'expirada' }).where(eq(cobrancasPix.id, antiga.id))
    expect((await pagar((await emitir(servicoId)).id))?.efeito).toBe('aplicado')
    expect(await pagar(antiga.id)).toMatchObject({ status: 'paga', efeito: 'conflito' })
    expect(await contratacoes(servicoId)).toHaveLength(1)
    expect(await db.select().from(atendimentos).where(eq(atendimentos.prestadorId, c.pro.id))).toHaveLength(1)
  })
})

describe('contratações legítimas continuam livres', () => {
  it('outro Cliente, outro serviço e nova contratação depois da anterior encerrada', async () => {
    const [um, dois] = [await criarServico(), await criarServico()]
    await pagar((await emitir(um)).id)
    await pagar((await emitir(dois)).id)
    await comSessao(c.b.token, async () => pagar((await emitir(um)).id))
    expect(await contratacoes(um)).toHaveLength(2)
    expect(await contratacoes(dois)).toHaveLength(1)

    for (const status of ['concluido', 'cancelado']) {
      await db.update(contratacoesServico).set({ status }).where(and(eq(contratacoesServico.servicoId, um), eq(contratacoesServico.clienteUsuarioId, c.a.id)))
      expect((await pagar((await emitir(um)).id))?.efeito).toBe('aplicado')
    }
    expect(await contratacoes(um)).toHaveLength(4)
  })

  it('gratuito: cliques simultâneos criam uma contratação, sem cobrança', async () => {
    const servicoId = await criarServico(0)
    const respostas = await Promise.all(Array.from({ length: 6 }, () => contratarServicoGratuito({ servicoId })))
    expect(respostas.filter(({ situacao }) => situacao === 'contratado')).toHaveLength(1)
    expect(await contratacoes(servicoId)).toHaveLength(1)
    expect(await cobrancas(servicoId)).toHaveLength(0)
  })
})
