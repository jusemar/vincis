import { createHash, createHmac, randomBytes } from 'node:crypto'
import { and, eq, inArray } from 'drizzle-orm'
import { NextRequest } from 'next/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST as copias } from '@/app/api/cofre/copias/route'
import { POST as metade } from '@/app/api/cofre/metade/route'
import { db } from '@/db/connection'
import { emissorCofreCopias, eventosAuditoria, notificacoes } from '@/db/schema'
import { conferirCopiasDoCofre } from '@/features/emissor-fiscal/lib/cofre'
import { PERFIL_GESTOR_VINCIS } from '@/features/usuarios/constants/perfis'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'

const guardados = new Map<string, Buffer>()
let estragar = false
vi.mock('@vercel/blob', () => ({
  put: vi.fn(async (chave: string, corpo: Buffer, op: { access: string }) => {
    expect(op.access).toBe('private')
    guardados.set(chave, estragar ? Buffer.from('outro') : Buffer.from(corpo))
    return { pathname: chave }
  }),
  get: vi.fn(async (chave: string) => ({ statusCode: 200, stream: new Response(new Uint8Array(guardados.get(chave)!)).body })),
  del: vi.fn(),
}))

const SUFIXO = '@emissor-cofre.teste'
const ACESSO = randomBytes(32).toString('hex')
const METADE = randomBytes(32).toString('hex')
const ACOES = ['cofre_fiscal_metade_entregue', 'cofre_fiscal_copiado']
let c: Record<'gestora' | 'cliente', ContaDeTeste>

const assinar = (proposito: string, resumo = '', acesso = ACESSO, instante = Date.now()) => {
  const nonce = randomBytes(32).toString('hex')
  return { instante, nonce, marca: createHmac('sha256', Buffer.from(acesso, 'hex')).update(`cofre:${proposito}:${instante}:${nonce}:${resumo}`).digest('hex') }
}
const pedirMetade = (corpo: object) =>
  metade(new NextRequest('https://vincis.teste/api/cofre/metade', { method: 'POST', body: JSON.stringify(corpo), headers: { 'x-forwarded-for': '203.0.113.7' } }))
function enviarCopia(conteudo: Buffer, acesso = ACESSO, enviado = conteudo) {
  const abertura = 'ab'.repeat(8)
  const a = assinar('copia', `${createHash('sha256').update(conteudo).digest('hex')}:${abertura}`, acesso)
  return copias(new NextRequest('https://vincis.teste/api/cofre/copias', {
    method: 'POST', body: new Uint8Array(enviado),
    headers: { 'x-cofre-copia': `${a.instante}.${a.nonce}.${abertura}.${a.marca}`, 'content-length': String(enviado.length) },
  }))
}
const avisos = (conta: ContaDeTeste) => db.select().from(notificacoes).where(and(eq(notificacoes.destinatarioId, conta.id), eq(notificacoes.tipo, 'cofre_fiscal')))
const eventos = () => db.select().from(eventosAuditoria).where(inArray(eventosAuditoria.acao, ACOES))
async function limpar() {
  await db.delete(emissorCofreCopias)
  await db.delete(notificacoes).where(eq(notificacoes.tipo, 'cofre_fiscal'))
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.acao, ACOES))
}

beforeAll(async () => {
  c = await criarContas(SUFIXO, { gestora: { perfil: PERFIL_GESTOR_VINCIS }, cliente: { perfil: 'cliente' } }, '119393')
})
beforeEach(async () => {
  await limpar()
  estragar = false
  vi.stubEnv('COFRE_ACESSO', ACESSO)
  vi.stubEnv('COFRE_METADE', METADE)
  vi.stubEnv('COFRE_BLOQUEADO', '')
})
afterAll(async () => {
  vi.unstubAllEnvs()
  await limpar()
  await limparContas(SUFIXO)
})

describe('metade da chave do cofre', () => {
  it('entrega cifrada, registra e avisa só a Gestão, uma vez por hora', async () => {
    const r = await pedirMetade(assinar('metade'))
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    const texto = await r.text()
    expect(texto).not.toContain(METADE)
    expect(Buffer.from(JSON.parse(texto).metade, 'base64').includes(Buffer.from(METADE, 'hex'))).toBe(false)
    expect((await pedirMetade(assinar('metade'))).status).toBe(200)
    const registro = await eventos()
    expect(registro).toHaveLength(2)
    expect(registro[0].ip).toBe('203.0.113.7')
    expect(JSON.stringify(registro)).not.toContain(METADE)
    expect(await avisos(c.gestora)).toHaveLength(1)
    expect(await avisos(c.cliente)).toHaveLength(0)
  })
  it('recusa pedido sem assinatura, vencido, de outro propósito ou de outra chave, sem registrar entrega', async () => {
    for (const ruim of [{}, assinar('metade', '', ACESSO, Date.now() - 60_000), assinar('copia'), assinar('metade', '', randomBytes(32).toString('hex')), { ...assinar('metade'), nonce: 'x' }])
      expect((await pedirMetade(ruim)).status).toBe(403)
    expect(await eventos()).toHaveLength(0)
  })
  it('corte de emergência e falta de configuração', async () => {
    vi.stubEnv('COFRE_BLOQUEADO', 'sim')
    expect((await pedirMetade(assinar('metade'))).status).toBe(403)
    vi.stubEnv('COFRE_METADE', '')
    expect((await pedirMetade(assinar('metade'))).status).toBe(404)
  })
})

describe('cópias do cofre', () => {
  it('guarda em armazenamento privado, confere e não duplica', async () => {
    const conteudo = randomBytes(5000)
    const r = await enviarCopia(conteudo)
    expect(r.status).toBe(200)
    const [linha] = await db.select().from(emissorCofreCopias)
    expect(linha.tamanho).toBe(5000)
    expect(guardados.get(linha.chave)?.equals(conteudo)).toBe(true)
    expect((await enviarCopia(conteudo)).status).toBe(200)
    expect(await db.select().from(emissorCofreCopias)).toHaveLength(1)
    expect(await eventos()).toHaveLength(1)
  })
  it('recusa conteúdo trocado, chave errada, tamanho excessivo e gravação que voltou diferente', async () => {
    const conteudo = randomBytes(100)
    expect((await enviarCopia(conteudo, ACESSO, randomBytes(100))).status).toBe(403)
    expect((await enviarCopia(conteudo, randomBytes(32).toString('hex'))).status).toBe(403)
    expect((await enviarCopia(Buffer.alloc(4_000_001))).status).toBe(413)
    estragar = true
    expect((await enviarCopia(conteudo)).status).toBe(503)
    expect(await db.select().from(emissorCofreCopias)).toHaveLength(0)
  })
  it('rotina diária: avisa sem cópia recente, uma vez por dia, e fica quieta sem cofre', async () => {
    expect((await conferirCopiasDoCofre()).emDia).toBe(false)
    expect((await conferirCopiasDoCofre()).avisos).toBe(0)
    expect(await avisos(c.gestora)).toHaveLength(1)
    await enviarCopia(randomBytes(100))
    expect((await conferirCopiasDoCofre()).emDia).toBe(true)
    expect((await conferirCopiasDoCofre(new Date(Date.now() + 40 * 3_600_000))).emDia).toBe(false)
    vi.stubEnv('COFRE_ACESSO', '')
    expect(await conferirCopiasDoCofre()).toEqual({ emDia: true, avisos: 0 })
  })
})
