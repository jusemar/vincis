import { createHash, createHmac } from 'node:crypto'
import { and, eq, inArray } from 'drizzle-orm'
import { NextRequest } from 'next/server'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { GET as abrir } from '@/app/emitir-nota-fiscal/acesso/route'
import { db } from '@/db/connection'
import { emissorAcessos, emissorEmpresas, emissorMarcas, empresas, eventosAuditoria } from '@/db/schema'
import { alterarAcessoFiscal, convidarAcessoFiscal, responderConviteFiscal, revogarAcessoFiscal } from '@/features/emissor-fiscal/actions/acessos'
import { ACOES_FISCAIS, MATRIZ_FISCAL, PAPEIS_FISCAIS } from '@/features/emissor-fiscal/constants/permissoes'
import { abrirEmpresaFiscal, registrarResumoFiscal } from '@/features/emissor-fiscal/lib/empresa-fiscal'
import { encaminharAoEmissor } from '@/features/emissor-fiscal/lib/encaminhar'
import { acoesDoAcesso } from '@/features/emissor-fiscal/lib/permissoes-fiscais'
import { validarSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { contaLiberada, emissorAnunciado, emissorInstalado } from '@/features/emissor-fiscal/lib/publicacao'
import { listarConvitesFiscais, listarEmpresasFiscais, listarHistoricoDeAcessos, listarMarcas, listarPessoasComAcesso, resolverAcessoFiscal } from '@/features/emissor-fiscal/queries/acessos'
import { COOKIE_SESSAO } from '@/features/usuarios/constants/sessao'
import { PERFIL_GESTOR_VINCIS } from '@/features/usuarios/constants/perfis'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'

vi.mock('@/features/usuarios/lib/sessao-servidor', async (original) => ({
  ...(await original<typeof import('@/features/usuarios/lib/sessao-servidor')>()),
  obterSessaoServidor: vi.fn(),
}))

const SUFIXO = '@emissor-acessos.teste'
const SEGREDO = 'ab'.repeat(32)
const SITE = 'https://vincis.teste'
let c: Record<'dona' | 'contadora' | 'ajudante' | 'estranha' | 'gestora', ContaDeTeste>
let a = ''
let b = ''
const como = (conta: ContaDeTeste) => vi.mocked(obterSessaoServidor).mockResolvedValue({ id: conta.id } as never)
const resumo = (cnpj: string, comprovado = true, ultimo = 1) => ({ cnpj, razao: 'EMPRESA FICTICIA', comprovado, marcas: [{ ambiente: 'producao' as const, serie: 30, ultimo }] })
const acessoDe = async (conta: ContaDeTeste, empresaId: string) =>
  (await db.select().from(emissorAcessos).where(and(eq(emissorAcessos.usuarioId, conta.id), eq(emissorAcessos.empresaId, empresaId), inArray(emissorAcessos.status, ['ativo', 'pendente']))))[0]

function pedir(conta: ContaDeTeste, caminho: string, corpo?: object, cabecalhos: Record<string, string> = {}) {
  const texto = corpo && JSON.stringify(corpo)
  return encaminharAoEmissor(
    new NextRequest(SITE + '/emitir-nota-fiscal/portal/' + caminho, {
      method: corpo ? 'POST' : 'GET',
      body: texto,
      headers: { cookie: `${COOKIE_SESSAO}=${conta.token}`, ...(texto ? { origin: SITE, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(texto)) } : {}), ...cabecalhos },
    }),
    caminho.split('/'),
  )
}
function servicoFalso(resposta: object = { ok: true }, r?: object) {
  const chamadas: { url: string; bilhete: Record<string, unknown>; corpo?: string }[] = []
  vi.stubGlobal('fetch', async (url: string, op: RequestInit) => {
    const [dados, marca] = (op.headers as Record<string, string>).Authorization.slice(7).split('.')
    expect(marca).toBe(createHmac('sha256', Buffer.from(SEGREDO, 'hex')).update('ponte:' + dados).digest('hex'))
    chamadas.push({ url, bilhete: JSON.parse(Buffer.from(dados, 'base64url').toString()), corpo: op.body as string })
    return Response.json(resposta, { headers: r ? { 'x-fiscal-resumo': Buffer.from(JSON.stringify(r)).toString('base64url') } : {} })
  })
  return chamadas
}

beforeAll(async () => {
  c = await criarContas(SUFIXO, {
    dona: { perfil: 'cliente' }, contadora: { perfil: 'contador' }, ajudante: { perfil: 'cliente' }, estranha: { perfil: 'cliente' }, gestora: { perfil: PERFIL_GESTOR_VINCIS },
  }, '119392')
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('NFSE_PONTE', SEGREDO)
  vi.stubEnv('NFSE_ORIGEM_INTERNA', 'https://fiscal.teste')
  vi.stubEnv('NFSE_ORIGEM_SITE', SITE)
  vi.stubEnv('NFSE_PUBLICO', 'sim')
  vi.stubEnv('NFSE_ACESSOS_TERCEIROS', 'sim')
})
afterEach(() => vi.unstubAllGlobals())
afterAll(async () => {
  vi.unstubAllEnvs()
  const ids = (await db.select({ id: emissorEmpresas.empresaId }).from(emissorEmpresas).where(inArray(emissorEmpresas.criadaPorId, Object.values(c).map((x) => x.id)))).map((x) => x.id)
  if (ids.length) {
    await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.empresaId, ids))
    await db.delete(emissorMarcas).where(inArray(emissorMarcas.empresaId, ids))
    await db.delete(emissorAcessos).where(inArray(emissorAcessos.empresaId, ids))
    await db.delete(emissorEmpresas).where(inArray(emissorEmpresas.empresaId, ids))
    await db.delete(empresas).where(inArray(empresas.id, ids))
  }
  await limparContas(SUFIXO)
})

describe('matriz de permissões fiscais', () => {
  it('só proprietário e administrador ativam a emissão e concedem acesso', () => {
    for (const papel of PAPEIS_FISCAIS) {
      const maximo = acoesDoAcesso(papel, ACOES_FISCAIS)
      const administra = papel === 'proprietario' || papel === 'administrador'
      expect(maximo.includes('ativar')).toBe(administra)
      expect(maximo.includes('conceder')).toBe(administra)
      expect(MATRIZ_FISCAL[papel].padrao.filter((x) => MATRIZ_FISCAL[papel].opcionais.includes(x))).toEqual([])
    }
    expect(acoesDoAcesso('contador', [])).not.toContain('emitir')
    expect(acoesDoAcesso('contador', ['emitir', 'ativar'])).toContain('emitir')
    expect(acoesDoAcesso('contador', ['emitir', 'ativar'])).not.toContain('ativar')
    expect(acoesDoAcesso('emissor', ACOES_FISCAIS)).not.toContain('certificado')
    expect(acoesDoAcesso('gestor_vincis', ACOES_FISCAIS)).toEqual([])
  })
})

describe('empresas e posse do CNPJ', () => {
  it('uma conta tem várias empresas e não acumula registros vazios', async () => {
    const abertas = await Promise.all([1, 2, 3].map(() => abrirEmpresaFiscal(c.dona.id, null)))
    expect(new Set(abertas).size).toBe(1)
    a = abertas[0]
    await registrarResumoFiscal(a, c.dona.id, resumo('11222333000181'), null)
    b = await abrirEmpresaFiscal(c.dona.id, null)
    expect(b).not.toBe(a)
    await registrarResumoFiscal(b, c.dona.id, resumo('11444777000161'), null)
    expect((await listarEmpresasFiscais(c.dona.id)).map((x) => x.cnpj).sort()).toEqual(['11222333000181', '11444777000161'])
  })
  it('CNPJ digitado não reserva; comprovado é exclusivo e não troca', async () => {
    const outra = await abrirEmpresaFiscal(c.estranha.id, null)
    await registrarResumoFiscal(outra, c.estranha.id, resumo('11222333000181', false), null)
    expect((await resolverAcessoFiscal(c.estranha.id, outra))?.comprovada).toBe(false)
    await expect(registrarResumoFiscal(outra, c.estranha.id, resumo('11222333000181'), null)).rejects.toThrow()
    await expect(registrarResumoFiscal(a, c.dona.id, resumo('11444777000161'), null)).rejects.toThrow('CNPJ_DIVERGENTE')
    const chamadas = servicoFalso()
    const r = await pedir(c.estranha, outra + '/api/fiscal', { acao: 'importar', arquivo: 'x', senha: 'y' })
    expect(r.status).toBe(409)
    expect(chamadas).toHaveLength(0)
    const [evento] = await db.select().from(eventosAuditoria).where(and(eq(eventosAuditoria.empresaId, outra), eq(eventosAuditoria.acao, 'empresa_fiscal_cnpj_em_conflito')))
    expect(evento.autorId).toBe(c.estranha.id)
  })
  it('a marca de numeração só cresce', async () => {
    await registrarResumoFiscal(a, c.dona.id, resumo('11222333000181', true, 9), null)
    await registrarResumoFiscal(a, c.dona.id, resumo('11222333000181', true, 4), null)
    expect((await listarMarcas(a))[0].ultimo).toBe(9)
  })
})

describe('convites, alteração e revogação', () => {
  it('convite só vale depois do aceite da própria pessoa', async () => {
    como(c.dona)
    expect(await convidarAcessoFiscal({ empresaId: a, email: 'contadora' + SUFIXO, papel: 'contador', extras: ['emitir'] })).toEqual({ ok: true })
    expect((await convidarAcessoFiscal({ empresaId: a, email: 'contadora' + SUFIXO, papel: 'contador' })).ok).toBe(false)
    expect((await convidarAcessoFiscal({ empresaId: a, email: 'ajudante' + SUFIXO, papel: 'contador', extras: ['ativar'] })).ok).toBe(false)
    expect(await resolverAcessoFiscal(c.contadora.id, a)).toBeNull()
    const [convite] = await listarConvitesFiscais(c.contadora.id)
    como(c.estranha)
    expect((await responderConviteFiscal({ acessoId: convite.acessoId, aceitar: true })).ok).toBe(false)
    como(c.contadora)
    expect((await responderConviteFiscal({ acessoId: convite.acessoId, aceitar: true })).ok).toBe(true)
    expect((await resolverAcessoFiscal(c.contadora.id, a))?.acoes).toContain('emitir')
    expect(await resolverAcessoFiscal(c.contadora.id, b)).toBeNull()
  })
  it('ninguém amplia o próprio acesso nem mexe em outra empresa', async () => {
    const meu = await acessoDe(c.contadora, a)
    como(c.contadora)
    expect((await alterarAcessoFiscal({ acessoId: meu.id, papel: 'proprietario' })).ok).toBe(false)
    expect((await convidarAcessoFiscal({ empresaId: a, email: 'ajudante' + SUFIXO, papel: 'consulta' })).ok).toBe(false)
    expect((await revogarAcessoFiscal({ acessoId: (await acessoDe(c.dona, a)).id })).ok).toBe(false)
    como(c.estranha)
    expect((await revogarAcessoFiscal({ acessoId: meu.id })).ok).toBe(false)
    expect(await listarPessoasComAcesso(c.contadora.id, a)).toEqual([])
  })
  it('administrador não cria nem retira proprietário', async () => {
    como(c.dona)
    await convidarAcessoFiscal({ empresaId: a, email: 'ajudante' + SUFIXO, papel: 'administrador' })
    como(c.ajudante)
    await responderConviteFiscal({ acessoId: (await acessoDe(c.ajudante, a)).id, aceitar: true })
    expect((await convidarAcessoFiscal({ empresaId: a, email: 'estranha' + SUFIXO, papel: 'administrador' })).ok).toBe(false)
    expect((await revogarAcessoFiscal({ acessoId: (await acessoDe(c.dona, a)).id })).ok).toBe(false)
    expect((await alterarAcessoFiscal({ acessoId: (await acessoDe(c.contadora, a)).id, papel: 'consulta' })).ok).toBe(true)
    expect((await resolverAcessoFiscal(c.contadora.id, a))?.acoes).toEqual(['ver'])
  })
  it('a empresa nunca fica sem proprietário', async () => {
    como(c.dona)
    const id = (await acessoDe(c.dona, a)).id
    expect(await revogarAcessoFiscal({ acessoId: id })).toEqual({ ok: false, erro: 'A empresa precisa ter pelo menos um proprietário.' })
    expect((await alterarAcessoFiscal({ acessoId: id, papel: 'consulta' })).ok).toBe(false)
  })
  it('acesso com prazo vencido deixa de valer', async () => {
    const { id } = await acessoDe(c.contadora, a)
    await db.update(emissorAcessos).set({ validoAte: new Date(Date.now() - 1000) }).where(eq(emissorAcessos.id, id))
    expect(await resolverAcessoFiscal(c.contadora.id, a)).toBeNull()
    await db.update(emissorAcessos).set({ validoAte: null }).where(eq(emissorAcessos.id, id))
  })
})

describe('ponte com o serviço fiscal', () => {
  it('a empresa do endereço só passa com acesso ativo, inclusive para a Gestão Vincis', async () => {
    const chamadas = servicoFalso()
    expect((await pedir(c.gestora, a + '/api/empresa')).status).toBe(403)
    expect((await pedir(c.estranha, a + '/api/empresa')).status).toBe(403)
    expect((await pedir(c.dona, 'nao-uuid/api/empresa')).status).toBe(404)
    expect((await pedir(c.dona, a + '/api/outra')).status).toBe(404)
    expect((await pedir(c.dona, a + '/api/fichas', { acao: 'x' }, { origin: 'https://outro.site' })).status).toBe(403)
    expect(chamadas).toHaveLength(0)
  })
  it('assina papel, ações, CNPJ e marcas do banco, nunca do corpo', async () => {
    const chamadas = servicoFalso({ ok: true }, resumo('11222333000181', true, 10))
    const corpo = { acao: 'painel', empresa: b, papel: 'proprietario', acoes: ['emitir'], cnpj: '11444777000161' }
    const r = await pedir(c.contadora, a + '/api/fiscal', corpo, { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' })
    expect(r.status).toBe(200)
    expect(r.headers.get('x-fiscal-resumo')).toBeNull()
    const { bilhete } = chamadas[0]
    expect(bilhete).toMatchObject({ v: 2, uid: c.contadora.id, empresa: a, cnpj: '11222333000181', papel: 'consulta', acoes: ['ver'], ip: '203.0.113.7', rota: 'api/fiscal', metodo: 'POST' })
    expect(bilhete.marcas).toEqual([{ ambiente: 'producao', serie: 30, ultimo: 9 }])
    expect(bilhete.hash).toBe(createHash('sha256').update(chamadas[0].corpo!).digest('hex'))
    expect((await listarMarcas(a))[0].ultimo).toBe(10)
  })
  it('revogação vale no pedido seguinte e fica na auditoria', async () => {
    servicoFalso()
    expect((await pedir(c.contadora, a + '/api/empresa')).status).toBe(200)
    como(c.dona)
    expect((await revogarAcessoFiscal({ acessoId: (await acessoDe(c.contadora, a)).id })).ok).toBe(true)
    expect((await pedir(c.contadora, a + '/api/empresa')).status).toBe(403)
    const acoes = (await listarHistoricoDeAcessos(c.dona.id, a)).map((e) => e.acao)
    for (const acao of ['empresa_fiscal_aberta', 'empresa_fiscal_comprovada', 'acesso_fiscal_convidado', 'acesso_fiscal_aceito', 'acesso_fiscal_alterado', 'acesso_fiscal_revogado']) expect(acoes).toContain(acao)
    expect(await listarHistoricoDeAcessos(c.contadora.id, a)).toEqual([])
  })
  it('abre a empresa pedida quando há acesso e ignora a de outra pessoa', async () => {
    const ir = async (conta: ContaDeTeste, empresa: string) =>
      (await abrir(new NextRequest(`${SITE}/emitir-nota-fiscal/acesso?empresa=${empresa}`, { headers: { cookie: `${COOKIE_SESSAO}=${conta.token}` } }))).headers.get('location')
    expect(await ir(c.dona, b)).toBe(`${SITE}/emitir-nota-fiscal/portal/${b}/trabalho`)
    expect(await ir(c.contadora, a)).not.toContain(a)
  })
  it('abrir a página sem poder leva de volta ao site, sem círculo', async () => {
    const ir = async (conta: ContaDeTeste, caminho = a + '/trabalho') => (await pedir(conta, caminho)).headers.get('location')
    servicoFalso()
    expect(await ir(c.estranha)).toBe(`${SITE}/emitir-nota-fiscal/acesso`)
    expect(await ir({ ...c.dona, token: 'encerrada' })).toBe(`${SITE}/emitir-nota-fiscal/acesso`)
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 403 }))
    expect(await ir(c.dona)).toBe(`${SITE}/emitir-nota-fiscal?acesso=indisponivel`)
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('fora')))
    expect(await ir(c.dona)).toBe(`${SITE}/emitir-nota-fiscal?acesso=indisponivel`)
  })
  it('sem configuração, o portal não existe', async () => {
    vi.stubEnv('NFSE_ORIGEM_INTERNA', 'http://sem-tls.teste')
    expect((await pedir(c.dona, a + '/api/empresa')).status).toBe(404)
    vi.stubEnv('NFSE_ORIGEM_INTERNA', 'https://fiscal.teste')
  })
})

describe('primeira versão: autoatendimento com abertura controlada', () => {
  const abrirComo = async (conta: ContaDeTeste) =>
    (await abrir(new NextRequest(`${SITE}/emitir-nota-fiscal/acesso`, { headers: { cookie: `${COOKIE_SESSAO}=${conta.token}` } }))).headers.get('location')

  it('acesso de terceiros desligado: ninguém convida e só o dono entra', async () => {
    servicoFalso()
    expect((await pedir(c.ajudante, a + '/api/empresa')).status).toBe(200)
    vi.stubEnv('NFSE_ACESSOS_TERCEIROS', '')
    try {
      como(c.dona)
      const antes = await db.select().from(emissorAcessos).where(eq(emissorAcessos.empresaId, a))
      const negado = { ok: false, erro: 'Esta função ainda não está disponível.' }
      expect(await convidarAcessoFiscal({ empresaId: a, email: 'estranha' + SUFIXO, papel: 'consulta' })).toEqual(negado)
      expect(await revogarAcessoFiscal({ acessoId: antes[0].id })).toEqual(negado)
      expect(await db.select().from(emissorAcessos).where(eq(emissorAcessos.empresaId, a))).toEqual(antes)
      // A administradora aceita antes continua gravada, mas não entra.
      expect((await pedir(c.ajudante, a + '/api/empresa')).status).toBe(403)
      expect((await pedir(c.dona, a + '/api/empresa')).status).toBe(200)
      expect(await listarEmpresasFiscais(c.ajudante.id)).toEqual([])
    } finally {
      vi.stubEnv('NFSE_ACESSOS_TERCEIROS', 'sim')
    }
  })
  it('antes da abertura, só a conta convidada entra, em todos os pedidos', async () => {
    const chamadas = servicoFalso()
    vi.stubEnv('NFSE_PUBLICO', '')
    vi.stubEnv('NFSE_CONVIDADOS', ` DONA${SUFIXO} , `)
    try {
      expect(emissorInstalado()).toBe(true)
      expect(emissorAnunciado()).toBe(false)
      expect(contaLiberada(null)).toBe(false)
      // O item do menu acompanha a conta: aparece só para quem foi convidado.
      expect((await validarSessaoServidor(c.dona.token)).usuario?.emissorFiscalLiberado).toBe(true)
      expect((await validarSessaoServidor(c.estranha.token)).usuario?.emissorFiscalLiberado).toBe(false)
      expect(await abrirComo(c.dona)).toContain('/portal/')
      expect(await abrirComo(c.estranha)).toContain('acesso=indisponivel')
      const minha = (await listarEmpresasFiscais(c.estranha.id))[0].empresaId
      expect((await pedir(c.estranha, minha + '/api/empresa')).status).toBe(403)
      expect(chamadas).toHaveLength(0)
    } finally {
      vi.stubEnv('NFSE_PUBLICO', 'sim')
      vi.stubEnv('NFSE_CONVIDADOS', '')
    }
    expect(emissorAnunciado()).toBe(true)
  })
  it('sem a ponte, nem a página existe, mesmo com a abertura ligada', () => {
    vi.stubEnv('NFSE_PONTE', '')
    expect([emissorInstalado(), emissorAnunciado()]).toEqual([false, false])
    vi.stubEnv('NFSE_PONTE', SEGREDO)
  })
})
