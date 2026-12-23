import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { NextRequest } from 'next/server'
import { eq, inArray, sql } from 'drizzle-orm'
import { POST as iniciar } from '@/app/api/auth/google/iniciar/route'
import { POST as vincular } from '@/app/api/auth/google/vincular/route'
import { GET as receber, POST as concluir } from '@/app/api/auth/google/callback/route'
import { db } from '@/db/connection'
import {
  eventosAuditoria,
  googlePendencias,
  identidadesExternas,
  perfisProfissionais,
  usuarios,
  transacoesOauth,
} from '@/db/schema'
import { validarSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { googleDisponivel } from '@/features/usuarios/actions/google'
import { hashSegredo } from '@/features/usuarios/lib/gerar-token'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'

const base = 'http://localhost:5173'
const callback = base + '/api/auth/google/callback'
const client = 'teste.apps.googleusercontent.com'
const issuer = 'https://accounts.google.com'
const sufixo = '@oidc.invalid'
const chaves = generateKeyPairSync('rsa', { modulusLength: 2048 })
const contas: Record<string, ContaDeTeste> = {}
const hashes: string[] = []
const sessao = 'vincis_sessao'
const codificar = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url')
let claims: Record<string, unknown>, falha: string, desafio: string
let ip = 0

// Provedor inteiramente sintético. Somente o transporte é trocado. O cliente
// OIDC real executa a validação de assinatura, emissor, audiência e nonce.
const transporte = vi.fn(async (url: string, opcoes: RequestInit) => {
  if (falha === 'rede') throw Error('indisponível')
  if (url === 'https://www.googleapis.com/oauth2/v3/certs')
    return Response.json({
      keys: [{ ...chaves.publicKey.export({ format: 'jwk' }), kid: 'teste', alg: 'RS256', use: 'sig' }],
    })
  if (url !== 'https://oauth2.googleapis.com/token') throw Error('URL inesperada')
  const dados = new URLSearchParams(String(opcoes.body))
  const prova = createHash('sha256')
    .update(dados.get('code_verifier') ?? '')
    .digest('base64url')
  if (
    prova !== desafio ||
    dados.get('code') !== 'codigo-teste' ||
    dados.get('redirect_uri') !== callback ||
    dados.get('client_id') !== client ||
    !opcoes.signal
  )
    return Response.json({ error: 'invalid_grant' }, { status: 400 })
  const agora = Math.floor(Date.now() / 1000)
  const texto =
    codificar({ alg: falha === 'alg' ? 'RS512' : 'RS256', kid: 'teste' }) +
    '.' +
    codificar({ sub: 'cliente', iss: issuer, aud: client, iat: agora, exp: agora + 300, ...claims })
  const assinatura = sign(
    falha === 'alg' ? 'RSA-SHA512' : 'RSA-SHA256',
    Buffer.from(texto),
    chaves.privateKey,
  )
  if (falha === 'assinatura') assinatura[0] ^= 1
  return Response.json({
    token_type: 'Bearer',
    access_token: 'acesso-sintetico',
    id_token: texto + '.' + assinatura.toString('base64url'),
  })
})

beforeAll(async () => {
  Object.assign(
    contas,
    await criarContas(
      sufixo,
      {
        cliente: { perfil: 'cliente' },
        profissional: { perfil: 'profissional', prestador: 'profissional' },
        pendente: { perfil: 'profissional', prestador: 'profissional' },
        gestor: { perfil: 'gestor_vincis' },
        misto: { perfil: 'cliente', perfisExtras: ['gestor_vincis'] },
        bloqueado: { perfil: 'cliente' },
        revogado: { perfil: 'cliente' },
        semConfirmacao: { perfil: 'cliente' },
        livre: { perfil: 'cliente' },
        livre2: { perfil: 'cliente' },
      },
      '119923',
    ),
  )
  await db.update(usuarios).set({ status: 'bloqueado' }).where(eq(usuarios.id, contas.bloqueado.id))
  await db.update(usuarios).set({ emailVerificado: false }).where(eq(usuarios.id, contas.semConfirmacao.id))
  await db
    .update(perfisProfissionais)
    .set({ statusAnalise: 'em_analise' })
    .where(eq(perfisProfissionais.usuarioId, contas.pendente.id))
  for (const [sub, u] of Object.entries(contas).filter(([nome]) => !nome.startsWith('livre')))
    await db.insert(identidadesExternas).values({
      usuarioId: u.id,
      provedor: 'google',
      emissor: issuer,
      sub,
      revogadoEm: sub === 'revogado' ? new Date() : null,
    })
})
afterAll(async () => {
  const ids = Object.values(contas).map((u) => u.id)
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.usuarioId, ids))
  await db.delete(identidadesExternas).where(inArray(identidadesExternas.usuarioId, ids))
  await db.delete(transacoesOauth).where(inArray(transacoesOauth.estadoHash, hashes))
  await limparContas(sufixo)
})
beforeEach(() => {
  ip++
  falha = ''
  claims = {}
  transporte.mockClear()
  vi.stubGlobal('fetch', transporte)
  for (const [nome, valor] of Object.entries({
    APP_URL: base,
    GOOGLE_AUTH_ENABLED: 'true',
    GOOGLE_CLIENT_ID: client,
    GOOGLE_CLIENT_SECRET: randomUUID(),
    GOOGLE_REDIRECT_URI: callback,
    GOOGLE_OAUTH_STATE_SECRET: randomUUID(),
  }))
    vi.stubEnv(nome, valor)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
function pedido(url = base + '/api/auth/google/iniciar', cookie = '', origin = base, method = 'POST') {
  return new NextRequest(url, {
    method,
    headers: { host: 'localhost:5173', origin, cookie, 'x-real-ip': '192.0.2.' + ip },
  })
}
async function abrir(como = '', tipo = '') {
  const inicio = tipo ? base + '/api/auth/google/iniciar?tipo=' + encodeURIComponent(tipo) : undefined
  const r = await (como ? vincular : iniciar)(pedido(inicio, como))
  expect(r.status).toBe(303)
  const destino = new URL(r.headers.get('location')!)
  expect(destino.origin + destino.pathname).toBe(issuer + '/o/oauth2/v2/auth')
  const p = destino.searchParams
  expect(p.get('scope')).toBe('openid email profile')
  if (tipo) expect(destino.href).not.toContain(tipo)
  expect(p.get('code_challenge_method')).toBe('S256')
  const estado = p.get('state')!
  hashes.push(hashSegredo(estado))
  claims = { nonce: p.get('nonce') }
  desafio = p.get('code_challenge')!
  const temp = r.cookies.get('vincis_google')!
  expect(temp.httpOnly).toBe(true)
  expect(temp.sameSite).toBe('lax')
  const cookie = 'vincis_google=' + temp.value
  const url = callback + '?state=' + estado + '&code=codigo-teste'
  const ponte = receber(pedido(url, cookie, issuer, 'GET'))
  expect(ponte.status).toBe(200)
  const html = await ponte.text()
  for (const s of [estado, temp.value, 'codigo-teste', process.env.GOOGLE_CLIENT_SECRET!])
    expect(html.includes(s)).toBe(false)
  return { cookie, estado, url, post: (outra = como) => concluir(pedido(url, cookie + (outra ? '; ' + outra : ''))) }
}
async function negar() {
  const res = await (await abrir()).post()
  expect(res.cookies.has(sessao)).toBe(false)
}
it.each([
  ['cliente', '/cliente'],
  ['profissional', '/admin'],
  ['pendente', '/cadastro-profissional'],
])('respeita destino de %s', async (sub, destino) => {
  const fluxo = await abrir()
  Object.assign(claims, { sub, perfil: 'gestor_vincis', admin: true, empresaId: randomUUID(), azp: client })
  const res = await fluxo.post()
  expect(res.headers.get('location')).toBe(base + destino)
  const cookie = res.cookies.get(sessao)!
  expect(cookie.httpOnly).toBe(true)
  expect(cookie.sameSite).toBe('strict')
  const s = await validarSessaoServidor(cookie.value)
  expect(s.status).toBe(200)
  if (s.status === 200) {
    expect(s.usuario.id).toBe(contas[sub].id)
    expect(s.usuario.ehGestor).toBe(false)
  }
  expect(res.cookies.get('vincis_google')?.maxAge).toBe(0)
  expect(res.cookies.has('vincis_empresa_ativa')).toBe(false)
})
it.each(['bloqueado', 'gestor', 'misto', 'revogado', 'semConfirmacao'])('nega %s', async (sub) => {
  const fluxo = await abrir()
  claims.sub = sub
  expect((await fluxo.post()).cookies.has(sessao)).toBe(false)
})
it.each(['nova', 'coincidente'])('não cadastra nem vincula identidade %s', async (caso) => {
  const antes = await db.$count(usuarios)
  const fluxo = await abrir()
  Object.assign(claims, {
    sub: randomUUID(),
    email: (caso === 'nova' ? 'outra' : 'cliente') + sufixo,
    email_verified: true,
  })
  const res = await fluxo.post()
  expect(res.cookies.has(sessao)).toBe(false)
  // Fase 5: segue para a página própria, com a prova só no cookie HttpOnly.
  expect(res.headers.get('location')).toBe(base + '/entrar-google')
  const prova = res.cookies.get('vincis_google_pendencia')!
  expect(prova.httpOnly).toBe(true)
  expect(prova.sameSite).toBe('strict')
  await db.delete(googlePendencias).where(eq(googlePendencias.provaHash, hashSegredo(prova.value)))
  expect(await db.$count(usuarios)).toBe(antes)
  expect(await db.$count(identidadesExternas, eq(identidadesExternas.sub, String(claims.sub)))).toBe(0)
})
it.each([
  ['cliente', '?tipo=cliente'],
  ['profissional', '?tipo=profissional'],
  ['colaborador', '?tipo=colaborador'],
  // Tipo que o cadastro não oferece é ignorado, sem interromper a entrada.
  ['gestor_vincis', ''],
  ['cliente.x&next=https://example.invalid', ''],
])('conta nova: leva o tipo %s até a tela final', async (tipo, query) => {
  const antes = await db.$count(usuarios)
  const fluxo = await abrir('', tipo)
  Object.assign(claims, { sub: randomUUID(), email: 'tipo' + sufixo, email_verified: true })
  const res = await fluxo.post()
  expect(res.headers.get('location')).toBe(base + '/entrar-google' + query)
  expect(res.cookies.has(sessao)).toBe(false)
  const prova = res.cookies.get('vincis_google_pendencia')!
  await db.delete(googlePendencias).where(eq(googlePendencias.provaHash, hashSegredo(prova.value)))
  expect(await db.$count(usuarios)).toBe(antes)
})
it('quem já tem conta entra direto e o tipo escolhido não muda o perfil', async () => {
  const fluxo = await abrir('', 'profissional')
  claims.sub = 'cliente'
  const res = await fluxo.post()
  expect(res.headers.get('location')).toBe(base + '/cliente')
  expect(res.cookies.has(sessao)).toBe(true)
})
it('cookie com tipo adulterado não vale como tipo', async () => {
  const f = await abrir('', 'cliente')
  const cookie = f.cookie.replace('.cliente', '.gestor_vincis')
  Object.assign(claims, { sub: randomUUID(), email: 'tipo' + sufixo, email_verified: true })
  const res = await concluir(pedido(f.url, cookie))
  expect(res.headers.get('location')).toBe(base + '/entrar-google')
  const prova = res.cookies.get('vincis_google_pendencia')!
  await db.delete(googlePendencias).where(eq(googlePendencias.provaHash, hashSegredo(prova.value)))
})
it.each([
  ['iss', 'https://example.invalid'],
  ['aud', 'outro'],
  ['aud', [client, 'outro']],
  ['azp', 'outro'],
  ['nonce', 'outro'],
  ['exp', 1],
  ['iat', 4102444800],
  ['sub', ' '],
  ['sub', 'x'.repeat(256)],
])('rejeita claim %s inválida (%#)', async (campo, valor) => {
  const fluxo = await abrir()
  claims[String(campo)] = valor
  expect((await fluxo.post()).cookies.has(sessao)).toBe(false)
})
it.each(['assinatura', 'alg', 'rede'])('falha fechada para %s', async (tipo) => {
  falha = tipo
  const erros = vi.spyOn(console, 'error')
  await negar()
  expect(erros).not.toHaveBeenCalled()
})
it('provedor rejeita PKCE incorreto', async () => {
  const fluxo = await abrir()
  desafio = 'incorreto'
  expect((await fluxo.post()).cookies.has(sessao)).toBe(false)
  expect(transporte).toHaveBeenCalledTimes(1)
})
it('não troca usuário com sessão presente', async () => {
  expect((await iniciar(pedido(undefined, sessao + '=' + contas.gestor.token))).status).toBe(409)
  const f = await abrir()
  expect(
    (await concluir(pedido(f.url, f.cookie + '; ' + sessao + '=' + contas.gestor.token))).cookies.has(sessao),
  ).toBe(false)
  expect(transporte).not.toHaveBeenCalled()
})
it('recusa origem externa e parâmetros duplicados', async () => {
  expect((await iniciar(pedido(undefined, '', issuer))).status).toBe(403)
  const f = await abrir()
  expect((await concluir(pedido(f.url, f.cookie, issuer))).status).toBe(403)
  expect((await concluir(pedido(f.url + '&state=' + f.estado, f.cookie))).status).toBe(400)
  expect((await concluir(pedido(f.url + '&code=x', f.cookie))).cookies.has(sessao)).toBe(false)
  expect(transporte).not.toHaveBeenCalled()
})
it('protege contra state trocado e navegador diferente', async () => {
  const a = await abrir(),
    b = await abrir()
  for (const req of [pedido(a.url, b.cookie), pedido(b.url, a.cookie), pedido(a.url, '')])
    expect((await concluir(req)).cookies.has(sessao)).toBe(false)
  expect(transporte).not.toHaveBeenCalled()
})
it('serializa callbacks concorrentes e impede replay', async () => {
  const f = await abrir()
  const respostas = await Promise.all([f.post(), f.post(), f.post()])
  expect(respostas.filter((r) => r.cookies.has(sessao))).toHaveLength(1)
  expect((await f.post()).cookies.has(sessao)).toBe(false)
  expect(transporte).toHaveBeenCalledTimes(2)
})
it('recusa expiração no banco', async () => {
  const f = await abrir()
  await db
    .update(transacoesOauth)
    .set({ createdAt: sql`now()-interval '11 minutes'`, expiraEm: sql`now()-interval '1 minute'` })
    .where(eq(transacoesOauth.estadoHash, hashSegredo(f.estado)))
  expect((await f.post()).cookies.has(sessao)).toBe(false)
  expect(transporte).not.toHaveBeenCalled()
})
it('cancela e não aceita reutilização nem destino externo', async () => {
  const f = await abrir()
  const r = await concluir(
    pedido(f.url.replace('code=codigo-teste', 'error=access_denied&next=https://example.invalid'), f.cookie),
  )
  expect(r.headers.get('location')).toBe(base + '/?entrar=1')
  expect((await f.post()).cookies.has(sessao)).toBe(false)
  expect(transporte).not.toHaveBeenCalled()
})
it.each([
  'GOOGLE_AUTH_ENABLED',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REDIRECT_URI',
  'GOOGLE_OAUTH_STATE_SECRET',
])('desativa sem %s mesmo após iniciar', async (campo) => {
  const f = await abrir()
  vi.stubEnv(campo, campo === 'GOOGLE_AUTH_ENABLED' ? 'false' : '')
  expect((await iniciar(pedido())).status).toBe(404)
  expect(receber(pedido(f.url, f.cookie)).status).toBe(404)
  expect((await f.post()).status).toBe(404)
  expect(transporte).not.toHaveBeenCalled()
})
it('limita por IP sem contato externo', async () => {
  for (let i = 0; i < 30; i++) await abrir()
  expect((await iniciar(pedido())).status).toBe(429)
  expect(transporte).not.toHaveBeenCalled()
})

it('não persiste códigos ou tokens em auditoria e não expõe credenciais na resposta', async () => {
  const f = await abrir()
  const r = await f.post()
  expect(r.cookies.has(sessao)).toBe(true)
  const [registro] = await db
    .select()
    .from(transacoesOauth)
    .where(eq(transacoesOauth.estadoHash, hashSegredo(f.estado)))
  const eventos = await db
    .select()
    .from(eventosAuditoria)
    .where(eq(eventosAuditoria.ip, '192.0.2.' + ip))
  expect(eventos.some((e) => e.acao === 'google_login')).toBe(true)
  const conteudo = JSON.stringify([registro, eventos, await r.text(), r.headers.get('location')])
  for (const segredo of [
    f.estado,
    f.cookie.split('=')[1],
    'codigo-teste',
    'acesso-sintetico',
    String(claims.nonce),
    process.env.GOOGLE_CLIENT_SECRET!,
    r.cookies.get(sessao)!.value,
  ]) {
    expect(conteudo.includes(segredo)).toBe(false)
  }
})
it('não usa callback alternativo e recusa configuração fora da origem da aplicação', async () => {
  vi.stubEnv('GOOGLE_REDIRECT_URI', 'https://example.invalid/api/auth/google/callback')
  expect((await iniciar(pedido())).status).toBe(404)
  expect(transporte).not.toHaveBeenCalled()
})
it('interrompe login se a integração for desligada durante a troca', async () => {
  const f = await abrir()
  const original = transporte.getMockImplementation()!
  transporte.mockImplementationOnce(async (url, opcoes) => {
    vi.stubEnv('GOOGLE_AUTH_ENABLED', 'false')
    return original(url, opcoes)
  })
  expect((await f.post()).cookies.has(sessao)).toBe(false)
})
it('mostra avisos na tela em vez de JSON e nunca o motivo interno', async () => {
  const navegar = (cookie = '') => {
    const req = pedido(undefined, cookie)
    req.headers.set('accept', 'text/html')
    return iniciar(req)
  }
  expect((await navegar(sessao + '=' + contas.gestor.token)).headers.get('location')).toBe(base + '/')
  const f = await abrir()
  claims.sub = 'semConfirmacao'
  expect((await f.post()).headers.get('location')).toBe(base + '/?entrar=1&google=confirmar')
  const g = await abrir()
  claims.sub = 'bloqueado'
  expect((await g.post()).headers.get('location')).toBe(base + '/?entrar=1&google=acesso')
  const semEmail = await abrir()
  claims.sub = randomUUID()
  expect((await semEmail.post()).headers.get('location')).toBe(base + '/?entrar=1&google=falha')
})

// Vincular a partir de "Minha conta"
const como = (nome: string) => sessao + '=' + contas[nome].token
const novaIdentidade = (email = 'pessoal@gmail.com') => Object.assign(claims, { sub: randomUUID(), email, email_verified: true })
it('vincular prende a pendência à conta da sessão e não troca a sessão', async () => {
  const f = await abrir(como('livre'))
  novaIdentidade()
  const res = await f.post()
  expect(res.headers.get('location')).toBe(base + '/entrar-google')
  expect(res.cookies.has(sessao)).toBe(false)
  const hash = hashSegredo(res.cookies.get('vincis_google_pendencia')!.value)
  const [p] = await db.select().from(googlePendencias).where(eq(googlePendencias.provaHash, hash))
  expect(p.usuarioId).toBe(contas.livre.id)
  await db.delete(googlePendencias).where(eq(googlePendencias.provaHash, hash))
})
it('vincular exige sessão, conta apta e mesma origem', async () => {
  expect((await vincular(pedido())).status).toBe(401)
  expect((await vincular(pedido(undefined, como('livre'), issuer))).status).toBe(403)
  // Já vinculada e Gestão.
  for (const nome of ['cliente', 'gestor']) expect((await vincular(pedido(undefined, como(nome)))).status).toBe(409)
  vi.stubEnv('GOOGLE_AUTH_ENABLED', 'false')
  expect((await vincular(pedido(undefined, como('livre')))).status).toBe(404)
  expect(transporte).not.toHaveBeenCalled()
})
it('retorno de vínculo não serve para outra sessão nem para quem saiu', async () => {
  for (const outra of [como('livre2'), sessao + '=' + 'x'.repeat(64)]) {
    const f = await abrir(como('livre'))
    novaIdentidade()
    const res = await f.post(outra)
    expect(res.cookies.has('vincis_google_pendencia')).toBe(false)
    expect(res.cookies.has(sessao)).toBe(false)
  }
  expect(transporte).not.toHaveBeenCalled()
})
it('Google de outra conta volta para Minha conta sem criar pendência', async () => {
  const f = await abrir(como('livre'))
  Object.assign(claims, { sub: 'cliente', email: 'pessoal@gmail.com', email_verified: true })
  const res = await f.post()
  expect(res.headers.get('location')).toBe(base + '/cliente/conta?google=em_uso')
  expect(res.cookies.has('vincis_google_pendencia')).toBe(false)
})

// Ativação restrita
it('modo restrito só aceita o e-mail confirmado que está na lista', async () => {
  vi.stubEnv('GOOGLE_AUTH_ENABLED', 'restrito')
  vi.stubEnv('GOOGLE_AUTH_CONTAS_TESTE', ' Teste@Gmail.com , ' + contas.livre.id + '@x.invalid')
  expect(await googleDisponivel()).toBe(false)
  expect(await googleDisponivel(true)).toBe(true)
  for (const [email, email_verified, entra] of [
    ['teste@gmail.com', true, true],
    ['teste@gmail.com', false, false],
    ['outra@gmail.com', true, false],
    [undefined, true, false],
  ] as const) {
    const f = await abrir()
    Object.assign(claims, { sub: 'cliente', email, email_verified })
    const res = await f.post()
    expect(res.cookies.has(sessao)).toBe(entra)
    if (!entra) expect(res.headers.get('location')).toBe(base + '/?entrar=1&google=acesso')
  }
  // Conta nova fora da lista não chega nem à tela de cadastro.
  const f = await abrir()
  novaIdentidade('outra@gmail.com')
  expect((await f.post()).cookies.has('vincis_google_pendencia')).toBe(false)
  // Conta Vincis fora da lista não inicia vínculo.
  expect((await vincular(pedido(undefined, como('livre')))).status).toBe(409)
})
it.each(['', ' , ', 'sem-arroba', 'ok@gmail.com,invalido'])('modo restrito com lista "%s" fica desligado', async (lista) => {
  vi.stubEnv('GOOGLE_AUTH_ENABLED', 'restrito')
  vi.stubEnv('GOOGLE_AUTH_CONTAS_TESTE', lista)
  expect((await iniciar(pedido())).status).toBe(404)
  expect(await googleDisponivel(true)).toBe(false)
})
it('no modo geral a lista de teste não tem efeito', async () => {
  vi.stubEnv('GOOGLE_AUTH_CONTAS_TESTE', 'teste@gmail.com')
  expect(await googleDisponivel()).toBe(true)
  const f = await abrir()
  Object.assign(claims, { sub: 'cliente', email: 'outra@gmail.com', email_verified: true })
  expect((await f.post()).cookies.has(sessao)).toBe(true)
})

it('quem veio do link de uma oportunidade volta para ela, com ou sem sucesso', async () => {
  const id = randomUUID()
  const inicio = await iniciar(pedido(base + '/api/auth/google/iniciar?oportunidade=' + id))
  const p = new URL(inicio.headers.get('location')!).searchParams
  hashes.push(hashSegredo(p.get('state')!))
  claims = { nonce: p.get('nonce'), sub: 'profissional' }
  desafio = p.get('code_challenge')!
  const cookie = 'vincis_google=' + inicio.cookies.get('vincis_google')!.value
  const res = await concluir(pedido(callback + '?state=' + p.get('state') + '&code=codigo-teste', cookie))
  expect(new URL(res.headers.get('location')!).pathname).toBe('/oportunidade/' + id)

  // Destino que não é um id de oportunidade nunca é aceito.
  const falso = await iniciar(pedido(base + '/api/auth/google/iniciar?oportunidade=//evil.com'))
  expect(falso.cookies.get('vincis_google')!.value).not.toContain('evil')
  hashes.push(hashSegredo(new URL(falso.headers.get('location')!).searchParams.get('state')!))
})
