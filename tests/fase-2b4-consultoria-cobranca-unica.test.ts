import { and, eq, inArray } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { db } from '@/db/connection'
import { atendimentos, cobrancasPix, consultoriaAgendamentos, consultoriaPagamentos, consultoriaReservas } from '@/db/schema'
import { salvarConsultoria, salvarDisponibilidades } from '@/features/consultorias/actions/consultoria'
import { acompanharPagamentoDaConsultoria, iniciarPagamentoDaConsultoria } from '@/features/consultorias/actions/pagamento'
import { reservarHorarioDaConsultoria } from '@/features/consultorias/actions/reserva'
import { dataLocalDoInstante, diaDaSemanaDeDataLocal, somarDiasEmDataLocal } from '@/features/consultorias/lib/tempo'
import { listarHorariosDoDia } from '@/features/consultorias/queries/agenda-publica'
import { sincronizarCobranca } from '@/features/pagamentos/lib/cobrancas'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { efiDeTeste } from './setup/efi-de-teste'
import { limparAtendimentosDosPrestadores } from './setup/limpeza-atendimentos'
import { entrarComo, sairDaSessao } from './setup/sessao'

/** Consultoria: uma reserva, uma cobrança, um agendamento. Efí simulada, banco real. */
const pausa = vi.hoisted(() => ({ antesDeAbrir: null as null | (() => Promise<void>) }))
vi.mock('@/features/pagamentos/lib/cobrancas', async (original) => {
  const real = await original<typeof import('@/features/pagamentos/lib/cobrancas')>()
  return {
    ...real,
    abrirCobrancaPix: async (...args: Parameters<typeof real.abrirCobrancaPix>) => {
      const esperar = pausa.antesDeAbrir
      pausa.antesDeAbrir = null
      await esperar?.()
      return real.abrirCobrancaPix(...args)
    },
  }
})

const SUFIXO = '@fase2b4-consultoria.teste'
const FUSO = 'America/Sao_Paulo'
let c: Record<'pro' | 'a', ContaDeTeste>
let data: string
let horario: string

async function reservar() {
  const r = await reservarHorarioDaConsultoria({ prestadorId: c.pro.id, data, inicio: horario, descricao: 'Quero revisar meu regime.' })
  if (r.situacao !== 'reservado') throw new Error(r.situacao)
  return r.reserva.id
}
const iniciar = (reservaId: string) => iniciarPagamentoDaConsultoria({ reservaId })
const cobrancas = (id: string) =>
  db.select().from(cobrancasPix).where(and(eq(cobrancasPix.finalidade, 'consultoria'), eq(cobrancasPix.referenciaId, id)))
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
async function esperarUmDeCada(id: string) {
  expect(await db.select().from(consultoriaPagamentos).where(eq(consultoriaPagamentos.reservaId, id))).toHaveLength(1)
  expect(await db.select().from(consultoriaAgendamentos).where(eq(consultoriaAgendamentos.reservaId, id))).toHaveLength(1)
  expect(await db.select().from(atendimentos).where(eq(atendimentos.prestadorId, c.pro.id))).toHaveLength(1)
}
async function limpar() {
  await limparAtendimentosDosPrestadores([c.pro.id])
  await db.delete(consultoriaPagamentos).where(eq(consultoriaPagamentos.prestadorId, c.pro.id))
  await db.delete(consultoriaAgendamentos).where(eq(consultoriaAgendamentos.prestadorId, c.pro.id))
  await db.delete(consultoriaReservas).where(inArray(consultoriaReservas.clienteUsuarioId, [c.a.id]))
  await db.delete(cobrancasPix).where(inArray(cobrancasPix.clienteUsuarioId, [c.a.id]))
}

beforeAll(async () => {
  c = await criarContas(SUFIXO, { pro: { perfil: 'profissional', prestador: 'profissional' }, a: { perfil: 'cliente' } }, '119485')
  data = somarDiasEmDataLocal(dataLocalDoInstante(new Date(), FUSO), 7)
  entrarComo(c.pro.token)
  const salva = await salvarConsultoria({
    titulo: 'Consultoria tributária', descricaoCurta: 'Conversa ao vivo para decisões fiscais.', valorCentavos: 18_000,
    duracaoMinutos: 60, intervaloMinutos: 15, antecedenciaMinimaMinutos: 120, horizonteDias: 60, timezone: FUSO,
  })
  if (!salva.sucesso) throw new Error(salva.mensagem)
  await salvarDisponibilidades([{ diaSemana: diaDaSemanaDeDataLocal(data), horaInicio: '08:00', horaFim: '18:00' }])
  sairDaSessao()
  horario = (await listarHorariosDoDia({ prestadorId: c.pro.id, data })).horarios[0].inicio
}, 60_000)
beforeEach(() => {
  efiDeTeste.limpar()
  entrarComo(c.a.token)
})
afterEach(async () => {
  pausa.antesDeAbrir = null
  sairDaSessao()
  await limpar()
})
afterAll(() => limparContas(SUFIXO), 60_000)

it('pago entre a conferência e a emissão: não nasce outra cobrança', async () => {
  const id = await reservar()
  pausa.antesDeAbrir = async () => {
    expect((await pagar((await emitir(id)).id))?.efeito).toBe('aplicado')
  }
  expect(await iniciar(id)).toMatchObject({ situacao: 'confirmado', protocolo: expect.any(String) })
  expect(await cobrancas(id)).toHaveLength(1)
  expect(efiDeTeste.total).toBe(1)
  await esperarUmDeCada(id)
})

it('oito requisições simultâneas: uma cobrança, emitida uma vez', async () => {
  const id = await reservar()
  const respostas = await Promise.all(Array.from({ length: 8 }, () => iniciar(id)))
  expect(respostas.every(({ situacao }) => ['cobranca', 'gerando'].includes(situacao))).toBe(true)
  expect(await cobrancas(id)).toHaveLength(1)
  expect(efiDeTeste.emissoes).toBe(1)
})

it('confirmação e novos pedidos ao mesmo tempo, 12 vezes: nunca duplica nem trava', async () => {
  for (let i = 0; i < 12; i++) {
    const id = await reservar()
    const cobranca = await emitir(id)
    await Promise.all([pagar(cobranca.id), iniciar(id), iniciar(id), sincronizarCobranca(cobranca.id, { forcar: true }), iniciar(id)])
    expect(await cobrancas(id)).toHaveLength(1)
    await esperarUmDeCada(id)
    await limpar()
  }
}, 60_000)

it('resposta da Efí perdida: a tentativa seguinte retoma a mesma cobrança', async () => {
  const id = await reservar()
  efiDeTeste.perderProximasRespostas(1)
  expect((await iniciar(id)).situacao).toBe('indisponivel')
  const [perdida] = await cobrancas(id)
  const cobranca = await emitir(id)
  expect(cobranca.id).toBe(perdida.id)
  expect(efiDeTeste.total).toBe(1)
  await pagar(cobranca.id)
  await esperarUmDeCada(id)
})

it('Pix vencido no clique encerra a reserva: não se emite outro para o mesmo horário', async () => {
  const id = await reservar()
  const cobranca = await emitir(id)
  // Venceu no relógio, mas ninguém perguntou à Efí ainda.
  await db.update(cobrancasPix).set({ expiraEm: new Date(Date.now() - 1000) }).where(eq(cobrancasPix.id, cobranca.id))
  expect((await iniciar(id)).situacao).toBe('reserva_expirada')
  expect(await cobrancas(id)).toHaveLength(1)
  // E o Pix pago no limite, com aviso atrasado, ainda é honrado.
  expect((await pagar(cobranca.id))?.efeito).toBe('aplicado')
  await esperarUmDeCada(id)
})

it('reserva confirmada por uma cobrança antiga: a tela mostra Concluído, não o QR Code mais novo', async () => {
  const id = await reservar()
  const cobranca = await emitir(id)
  await pagar(cobranca.id)
  // Duplicata deixada por uma versão anterior.
  const [{ id: _id, endToEndId: _e, ...antiga }] = await cobrancas(id)
  await db.insert(cobrancasPix).values({
    ...antiga, txid: `duplicada${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`, status: 'aguardando_pagamento',
    efeito: null, efeitoReferenciaId: null, atendimentoId: null, protocolo: null, pagaEm: null, valorPagoCentavos: null, createdAt: new Date(Date.now() + 1000),
  })
  expect((await acompanharPagamentoDaConsultoria({ reservaId: id })).situacao).toBe('confirmado')
})
