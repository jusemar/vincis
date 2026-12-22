import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { eventosAuditoria, googlePendencias, identidadesExternas, sessoesUsuario, tokensUsuario, usuarios } from '@/db/schema'
import { POST as login } from '@/app/api/auth/login/route'
import { NextRequest } from 'next/server'
import { criarSenhaDaConta, desvincularGoogle, obterAcessoConta, solicitarCodigoCriarSenha } from '@/features/usuarios/actions/acesso-conta'
import { confirmarCodigoGoogle, criarContaGoogle, solicitarCodigoGoogle } from '@/features/usuarios/actions/google'
import { solicitarCodigoRecuperacaoSms, verificarCodigoRecuperacaoSms } from '@/features/usuarios/actions/recuperacao-senha-sms'
import { redefinirSenha } from '@/features/usuarios/actions/redefinir-senha'
import { solicitarRedefinicaoSenha } from '@/features/usuarios/actions/solicitar-redefinicao-senha'
import { acessarPorGoogle } from '@/features/usuarios/lib/google/acesso'
import { criarPendenciaGoogle, lerPendencia } from '@/features/usuarios/lib/google/pendencias'
import { criarSenhaComCodigo, desvincularGoogleComSenha } from '@/features/usuarios/lib/identidades/acesso-conta'
import { gerarHash } from '@/features/usuarios/lib/hash-senha'
import { montarMensagemCodigoGoogle } from '@/integracoes/sms/enviar-codigo-google-sms'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { definirCookie, entrarComo, limparCookies, sairDaSessao } from './setup/sessao'

// Nenhum SMS ou e-mail real: só o transporte é trocado.
const envios = vi.hoisted(() => ({ codigos: [] as { destino: string; codigo: string; uso?: string }[], avisos: [] as string[], falhar: false }))
vi.mock('@/integracoes/sms/enviar-codigo-google-sms', async (original) => ({
  ...(await original<object>()),
  enviarSmsCodigoGoogle: async (d: { celularNacional: string; codigo: string; uso?: string }) => {
    if (envios.falhar) return { sucesso: false, motivo: 'rede' }
    envios.codigos.push({ destino: d.celularNacional, codigo: d.codigo, uso: d.uso })
    return { sucesso: true }
  },
}))
vi.mock('@/integracoes/email/enviar-vinculo-google-email', () => {
  const codigo = async (d: { destinatario: string; codigo: string }) => {
    envios.codigos.push({ destino: d.destinatario, codigo: d.codigo })
    return { sucesso: true, id: null }
  }
  return {
    enviarEmailCodigoGoogle: codigo,
    enviarEmailCodigoSenha: codigo,
    enviarEmailAvisoVinculoGoogle: async () => (envios.avisos.push('vinculado'), { sucesso: true, id: null }),
    enviarEmailAvisoAcesso: async (d: { aviso: string }) => (envios.avisos.push(d.aviso), { sucesso: true, id: null }),
  }
})

// Recuperação de senha de sempre ("Esqueci minha senha").
const recuperacao = vi.hoisted(() => ({ links: [] as string[], sms: [] as string[] }))
vi.mock('@/integracoes/email/enviar-redefinicao-senha-email', () => ({
  enviarEmailRedefinicaoSenha: async ({ token }: { token: string }) => (recuperacao.links.push(token), { sucesso: true }),
}))
vi.mock('@/integracoes/sms/enviar-codigo-redefinicao-sms', () => ({
  enviarSmsCodigoRedefinicao: async ({ codigo }: { codigo: string }) => (recuperacao.sms.push(codigo), { sucesso: true }),
}))

const sufixo = '@fase7.invalid'
const SENHA = 'senha-da-fase-7'
const emissor = 'https://accounts.google.com'
let contas: Record<'so' | 'com' | 'outra' | 'gestor', ContaDeTeste>
let sub: string
let hash: string
const vinculos = (id: string) =>
  db.$count(identidadesExternas, and(eq(identidadesExternas.usuarioId, id), isNull(identidadesExternas.revogadoEm)))
const conta = async (id: string) => (await db.select().from(usuarios).where(eq(usuarios.id, id)))[0]
const ultimo = () => envios.codigos.at(-1)!.codigo
const errado = (c: string) => (c === '000000' ? '111111' : '000000')
const entrarComSenha = async (senha: string) =>
  (
    await login(
      new NextRequest('http://localhost:5173/api/auth/login', {
        method: 'POST',
        headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'application/json' },
        body: JSON.stringify({ emailOuWhatsapp: (await conta(contas.so.id)).email, senha }),
      }),
    )
  ).status
const pendente = async (usuarioId: string | null, email = 'pessoal@gmail.com') => {
  const token = await criarPendenciaGoogle(
    { emissor, sub: randomUUID(), email, emailVerificado: true, emailAutoritativo: true, nome: 'Pessoa' },
    usuarioId,
  )
  definirCookie('vincis_google_pendencia', token)
  return token
}

beforeAll(async () => {
  hash = await gerarHash(SENHA)
  contas = await criarContas(
    sufixo,
    { so: { perfil: 'cliente' }, com: { perfil: 'cliente' }, outra: { perfil: 'cliente' }, gestor: { perfil: 'gestor_vincis' } },
    '119941',
  )
  await db
    .update(usuarios)
    .set({ whatsappVerificado: true, whatsappVerificadoEm: new Date() })
    .where(inArray(usuarios.id, Object.values(contas).map((c) => c.id)))
})
async function zerar() {
  const ids = Object.values(contas).map((c) => c.id)
  await db.update(usuarios).set({ senhaHash: hash }).where(inArray(usuarios.id, ids))
  await db.delete(googlePendencias)
  await db.delete(tokensUsuario).where(inArray(tokensUsuario.usuarioId, ids))
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.usuarioId, ids))
  await db.delete(identidadesExternas).where(inArray(identidadesExternas.usuarioId, ids))
}
beforeEach(async () => {
  await zerar()
  Object.assign(envios, { codigos: [], avisos: [], falhar: false })
  Object.assign(recuperacao, { links: [], sms: [] })
  for (const [nome, valor] of Object.entries({
    APP_URL: 'http://localhost:5173',
    GOOGLE_AUTH_ENABLED: 'true',
    GOOGLE_CLIENT_ID: 'teste.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: randomUUID(),
    GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
    GOOGLE_OAUTH_STATE_SECRET: randomUUID(),
  }))
    vi.stubEnv(nome, valor)
  // `so` nasceu pelo Google e não tem senha; `com` tem os dois.
  sub = randomUUID()
  await db.insert(identidadesExternas).values([
    { usuarioId: contas.so.id, provedor: 'google', emissor, sub, emailProvedor: 'so@gmail.com', emailVerificado: true },
    { usuarioId: contas.com.id, provedor: 'google', emissor, sub: randomUUID(), emailProvedor: 'com@gmail.com', emailVerificado: true },
  ])
  await db.update(usuarios).set({ senhaHash: null }).where(eq(usuarios.id, contas.so.id))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  limparCookies()
  sairDaSessao()
})
afterAll(async () => {
  await zerar()
  await limparContas(sufixo)
})

it('mostra só o que se aplica a cada conta e nunca o destino completo', async () => {
  expect(await obterAcessoConta()).toBeNull()
  entrarComo(contas.so.token)
  const so = await obterAcessoConta()
  expect(so).toMatchObject({ temSenha: false, google: { email: 'so@gmail.com' }, podeVincular: false })
  expect(so?.canais).toHaveLength(2)
  expect(JSON.stringify(so)).not.toContain((await conta(contas.so.id)).email!)
  entrarComo(contas.outra.token)
  expect(await obterAcessoConta()).toMatchObject({ temSenha: true, google: null, podeVincular: true })
  entrarComo(contas.gestor.token)
  expect(await obterAcessoConta()).toBeNull()
  // Google desligado: conta comum não vê nada; quem não tem senha ainda pode criá-la.
  vi.stubEnv('GOOGLE_AUTH_ENABLED', 'false')
  entrarComo(contas.outra.token)
  expect(await obterAcessoConta()).toBeNull()
  entrarComo(contas.so.token)
  expect(await obterAcessoConta()).toMatchObject({ temSenha: false })
})

it('no modo restrito só a conta da lista vê a opção de vincular', async () => {
  vi.stubEnv('GOOGLE_AUTH_ENABLED', 'restrito')
  vi.stubEnv('GOOGLE_AUTH_CONTAS_TESTE', 'alguem@gmail.com')
  entrarComo(contas.outra.token)
  expect(await obterAcessoConta()).toBeNull()
  vi.stubEnv('GOOGLE_AUTH_CONTAS_TESTE', (await conta(contas.outra.id)).email!)
  expect(await obterAcessoConta()).toMatchObject({ podeVincular: true })
})

it('quem só tem Google não desvincula, nem direto no banco', async () => {
  entrarComo(contas.so.token)
  expect(await desvincularGoogle({ senha: SENHA })).toMatchObject({ sucesso: false, mensagem: expect.stringContaining('Crie uma senha') })
  await expect(
    db.update(identidadesExternas).set({ revogadoEm: new Date() }).where(eq(identidadesExternas.usuarioId, contas.so.id)),
  ).rejects.toThrow()
  expect(await vinculos(contas.so.id)).toBe(1)
})

it.each(['sms', 'email'] as const)('cria a senha por %s, entra com ela e depois desvincula', async (canal) => {
  entrarComo(contas.so.token)
  expect((await solicitarCodigoCriarSenha({ canal })).sucesso).toBe(true)
  expect(envios.codigos).toHaveLength(1)
  if (canal === 'sms') expect(envios.codigos[0].uso).toBe('senha')
  expect(await criarSenhaDaConta({ codigo: ultimo(), novaSenha: '12345' })).toMatchObject({ sucesso: false })
  expect(await criarSenhaDaConta({ codigo: ultimo(), novaSenha: 'x'.repeat(73) })).toMatchObject({ sucesso: false })
  expect(await criarSenhaDaConta({ codigo: ultimo(), novaSenha: 'nova-senha-1' })).toEqual({ sucesso: true })
  expect(await entrarComSenha('nova-senha-1')).toBe(200)
  expect(await criarSenhaDaConta({ codigo: ultimo(), novaSenha: 'outra-senha' })).toMatchObject({ sucesso: false })
  // Com senha, o Google continua funcionando até ser desvinculado.
  expect((await acessarPorGoogle({ emissor, sub }, null))?.tipo).toBe('login')
  expect(await desvincularGoogle({ senha: 'nova-senha-1' })).toEqual({ sucesso: true })
  expect(await acessarPorGoogle({ emissor, sub }, null)).toEqual({ tipo: 'nova' })
  expect(await entrarComSenha('nova-senha-1')).toBe(200)
  expect(envios.avisos).toEqual(['senha_criada', 'google_desvinculado'])
  const acoes = (await db.select({ a: eventosAuditoria.acao }).from(eventosAuditoria).where(eq(eventosAuditoria.usuarioId, contas.so.id))).map((e) => e.a)
  for (const a of ['senha_criacao_codigo_solicitado', 'senha_criada_na_conta', 'google_desvinculado']) expect(acoes).toContain(a)
})

it('criar senha não substitui uma senha existente e exige sessão', async () => {
  expect(await solicitarCodigoCriarSenha({ canal: 'sms' })).toMatchObject({ sucesso: false })
  entrarComo(contas.com.token)
  expect(await solicitarCodigoCriarSenha({ canal: 'sms' })).toMatchObject({ sucesso: false })
  expect(await criarSenhaDaConta({ codigo: '123456', novaSenha: 'invasao-1' })).toMatchObject({ sucesso: false })
  expect((await conta(contas.com.id)).senhaHash).toBe(hash)
})

it('código de senha: cinco erros mesmo simultâneos, prazo, espera e limite', async () => {
  entrarComo(contas.so.token)
  await solicitarCodigoCriarSenha({ canal: 'sms' })
  expect(await solicitarCodigoCriarSenha({ canal: 'sms' })).toMatchObject({ sucesso: false })
  const certo = ultimo()
  const rs = await Promise.all(
    Array.from({ length: 12 }, () => criarSenhaComCodigo(contas.so.id, { codigo: errado(certo), novaSenha: 'abcdef' }, null)),
  )
  expect(rs.every((r) => !r.sucesso)).toBe(true)
  expect(await db.$count(eventosAuditoria, eq(eventosAuditoria.acao, 'senha_criacao_codigo_incorreto'))).toBe(5)
  expect(await criarSenhaDaConta({ codigo: certo, novaSenha: 'abcdef' })).toMatchObject({ sucesso: false, bloqueado: true })
  const envelhecer = () =>
    db.update(tokensUsuario).set({ createdAt: sql`now() - interval '2 minutes'` }).where(eq(tokensUsuario.usuarioId, contas.so.id))
  await envelhecer()
  expect((await solicitarCodigoCriarSenha({ canal: 'sms' })).sucesso).toBe(true)
  await db.update(tokensUsuario).set({ expiraEm: new Date(Date.now() - 1000) }).where(eq(tokensUsuario.usuarioId, contas.so.id))
  expect((await criarSenhaDaConta({ codigo: ultimo(), novaSenha: 'abcdef' })).sucesso).toBe(false)
  await envelhecer()
  expect((await solicitarCodigoCriarSenha({ canal: 'email' })).sucesso).toBe(true)
  await envelhecer()
  expect((await solicitarCodigoCriarSenha({ canal: 'email' })).sucesso).toBe(false)
  expect((await conta(contas.so.id)).senhaHash).toBeNull()
})

it('pedidos simultâneos enviam um código, e o mesmo código cria uma senha só', async () => {
  entrarComo(contas.so.token)
  await Promise.all(Array.from({ length: 5 }, () => solicitarCodigoCriarSenha({ canal: 'sms' })))
  expect(envios.codigos).toHaveLength(1)
  const rs = await Promise.all(
    Array.from({ length: 5 }, (_, i) => criarSenhaComCodigo(contas.so.id, { codigo: ultimo(), novaSenha: 'senha-' + i }, null)),
  )
  expect(rs.filter((r) => r.sucesso)).toHaveLength(1)
})

it('código deixa de valer se o celular mudar, a conta for bloqueada ou o envio falhar', async () => {
  entrarComo(contas.so.token)
  await solicitarCodigoCriarSenha({ canal: 'sms' })
  const original = (await conta(contas.so.id)).whatsapp
  const tentar = () => criarSenhaComCodigo(contas.so.id, { codigo: ultimo(), novaSenha: 'abcdef' }, null)
  await db.update(usuarios).set({ whatsapp: '11994288888' }).where(eq(usuarios.id, contas.so.id))
  expect((await tentar()).sucesso).toBe(false)
  await db.update(usuarios).set({ whatsapp: original, status: 'bloqueado' }).where(eq(usuarios.id, contas.so.id))
  expect((await tentar()).sucesso).toBe(false)
  await db.update(usuarios).set({ status: 'ativo' }).where(eq(usuarios.id, contas.so.id))
  await db.delete(tokensUsuario).where(eq(tokensUsuario.usuarioId, contas.so.id))
  envios.falhar = true
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  await solicitarCodigoCriarSenha({ canal: 'sms' })
  expect(await db.$count(tokensUsuario, and(eq(tokensUsuario.usuarioId, contas.so.id), isNull(tokensUsuario.usadoEm)))).toBe(0)
})

it('desvincular exige a senha certa e limita erros simultâneos', async () => {
  entrarComo(contas.com.token)
  const rs = await Promise.all(Array.from({ length: 9 }, () => desvincularGoogleComSenha(contas.com.id, 'errada', null)))
  expect(rs.every((r) => !r.sucesso)).toBe(true)
  expect(await db.$count(eventosAuditoria, eq(eventosAuditoria.acao, 'google_desvinculo_senha_incorreta'))).toBe(5)
  expect(await desvincularGoogle({ senha: SENHA })).toMatchObject({ sucesso: false, bloqueado: true })
  expect(await vinculos(contas.com.id)).toBe(1)
  await db.update(eventosAuditoria).set({ createdAt: sql`now() - interval '16 minutes'` }).where(eq(eventosAuditoria.usuarioId, contas.com.id))
  const fim = await Promise.all(Array.from({ length: 4 }, () => desvincularGoogleComSenha(contas.com.id, SENHA, null)))
  expect(fim.filter((r) => r.sucesso)).toHaveLength(1)
  expect(await vinculos(contas.com.id)).toBe(0)
})

it('conectado, vincula a própria conta sem trocar a sessão, mesmo com outro e-mail no Google', async () => {
  entrarComo(contas.outra.token)
  // O e-mail do Google é o de outra conta Vincis: a conta da sessão prevalece.
  const token = await pendente(contas.outra.id, (await conta(contas.com.id)).email!.toLowerCase())
  expect((await lerPendencia(token, contas.outra.id))?.situacao).toBe('vincular')
  const sessoes = await db.$count(sessoesUsuario, eq(sessoesUsuario.usuarioId, contas.outra.id))
  const alheio = (await conta(contas.com.id)).email!
  expect((await solicitarCodigoGoogle({ canal: 'sms', identificador: alheio })).sucesso).toBe(true)
  expect(envios.codigos[0].destino).toBe((await conta(contas.outra.id)).whatsapp)
  expect(await confirmarCodigoGoogle({ codigo: ultimo() })).toEqual({ sucesso: true, destino: '/cliente/conta' })
  expect(await vinculos(contas.outra.id)).toBe(1)
  expect(await db.$count(sessoesUsuario, eq(sessoesUsuario.usuarioId, contas.outra.id))).toBe(sessoes)
})

it('conectado, não usa pendência de outra origem nem cria conta', async () => {
  entrarComo(contas.outra.token)
  for (const dono of [null, contas.com.id]) {
    const token = await pendente(dono)
    expect(await lerPendencia(token, contas.outra.id)).toBeNull()
    expect((await solicitarCodigoGoogle({ canal: 'sms' })).sucesso).toBe(false)
    expect((await confirmarCodigoGoogle({ codigo: '123456' })).sucesso).toBe(false)
  }
  expect((await criarContaGoogle({ nome: 'Pessoa Nova', whatsapp: '11994277777', perfilTipo: 'cliente' })).sucesso).toBe(false)
  expect(envios.codigos).toHaveLength(0)
})

it('desvincular encerra um vínculo pela metade, e depois é possível vincular de novo', async () => {
  entrarComo(contas.com.token)
  const token = await pendente(contas.com.id)
  expect((await desvincularGoogle({ senha: SENHA })).sucesso).toBe(true)
  expect(await lerPendencia(token, contas.com.id)).toBeNull()
  await pendente(contas.com.id)
  expect((await solicitarCodigoGoogle({ canal: 'email' })).sucesso).toBe(true)
  expect((await confirmarCodigoGoogle({ codigo: ultimo() })).sucesso).toBe(true)
  expect(await vinculos(contas.com.id)).toBe(1)
})

it('o SMS da senha cabe em uma mensagem e diz para que serve', () => {
  const texto = montarMensagemCodigoGoogle('123456', 'senha')
  expect(texto.length).toBeLessThanOrEqual(160)
  expect(texto).toContain('criar uma senha')
})

// ---- "Esqueci minha senha" para quem só tem Google ----
const senhasCriadas = (id: string) =>
  db.$count(eventosAuditoria, and(eq(eventosAuditoria.usuarioId, id), eq(eventosAuditoria.acao, 'senha_criada_na_conta')))
const pedirLink = async (id: string) => solicitarRedefinicaoSenha({ emailOuWhatsapp: (await conta(id)).email! })
const pedirSms = async (id: string) => solicitarCodigoRecuperacaoSms({ celular: (await conta(id)).whatsapp! })
const voltarAoNormal = (id: string) =>
  db
    .update(usuarios)
    .set({ status: 'ativo', emailVerificado: true, whatsappVerificado: true, whatsappVerificadoEm: new Date(), whatsappVerificadoPorId: null })
    .where(eq(usuarios.id, id))

it.each(['true', ''])('conta só Google cria a primeira senha pelo link do e-mail (Google "%s")', async (ligado) => {
  vi.stubEnv('GOOGLE_AUTH_ENABLED', ligado)
  await pedirLink(contas.so.id)
  expect(recuperacao.links).toHaveLength(1)
  expect(await redefinirSenha({ token: recuperacao.links[0], novaSenha: 'primeira-senha' })).toMatchObject({ sucesso: true })
  expect(await entrarComSenha('primeira-senha')).toBe(200)
  expect(await redefinirSenha({ token: recuperacao.links[0], novaSenha: 'outra-senha' })).toMatchObject({ sucesso: false })
  // Soma um método: o Google continua vinculado, e a pessoa é avisada.
  expect(await vinculos(contas.so.id)).toBe(1)
  expect(await senhasCriadas(contas.so.id)).toBe(1)
  expect(envios.avisos).toEqual(['senha_criada'])
})

it('conta só Google cria a primeira senha pelo código do celular verificado', async () => {
  const pedido = await pedirSms(contas.so.id)
  if (!pedido.sucesso) throw new Error('pedido recusado')
  const { solicitacaoId } = pedido
  expect(await verificarCodigoRecuperacaoSms({ solicitacaoId, codigo: errado(recuperacao.sms[0]) })).toMatchObject({ sucesso: false })
  const certo = await verificarCodigoRecuperacaoSms({ solicitacaoId, codigo: recuperacao.sms[0] })
  if (!certo.sucesso) throw new Error('código recusado')
  expect(await redefinirSenha({ token: certo.tokenRedefinicao, novaSenha: 'primeira-senha' })).toMatchObject({ sucesso: true })
  expect(await entrarComSenha('primeira-senha')).toBe(200)
})

it('sem canal verificado, pendente, bloqueada ou de Gestor não recebe nada, com a mesma resposta', async () => {
  const ausente = await solicitarRedefinicaoSenha({ emailOuWhatsapp: `ninguem${sufixo}` })
  const casos: Partial<typeof usuarios.$inferInsert>[] = [
    { emailVerificado: false, whatsappVerificado: false },
    // Confirmação manual sem o registro de auditoria da Gestão não vale.
    { emailVerificado: false, whatsappVerificadoPorId: contas.gestor.id },
    { status: 'pendente_email', emailVerificado: false },
    { status: 'bloqueado' },
  ]
  try {
    for (const caso of casos) {
      await voltarAoNormal(contas.so.id)
      await db.update(usuarios).set(caso).where(eq(usuarios.id, contas.so.id))
      await db.delete(eventosAuditoria).where(eq(eventosAuditoria.usuarioId, contas.so.id))
      expect(await pedirLink(contas.so.id)).toEqual(ausente)
      expect(await pedirSms(contas.so.id)).toMatchObject({ sucesso: true, canal: 'sms' })
    }
    await db.insert(identidadesExternas).values({ usuarioId: contas.gestor.id, provedor: 'google', emissor, sub: randomUUID() })
    await db.update(usuarios).set({ senhaHash: null }).where(eq(usuarios.id, contas.gestor.id))
    expect(await pedirLink(contas.gestor.id)).toEqual(ausente)
    expect((await pedirSms(contas.gestor.id)).sucesso).toBe(true)
    expect([...recuperacao.links, ...recuperacao.sms]).toEqual([])
  } finally {
    await voltarAoNormal(contas.so.id)
  }
})

it('link já emitido deixa de valer se o canal cai ou a conta é bloqueada', async () => {
  try {
    await pedirLink(contas.so.id)
    for (const caso of [{ emailVerificado: false, whatsappVerificado: false }, { status: 'bloqueado' as const }]) {
      await voltarAoNormal(contas.so.id)
      await db.update(usuarios).set(caso).where(eq(usuarios.id, contas.so.id))
      expect(await redefinirSenha({ token: recuperacao.links[0], novaSenha: 'primeira-senha' })).toMatchObject({ sucesso: false })
      expect((await conta(contas.so.id)).senhaHash).toBeNull()
    }
  } finally {
    await voltarAoNormal(contas.so.id)
  }
})

it('quem já tem senha recupera como antes, sem as regras do Google', async () => {
  await db.update(usuarios).set({ emailVerificado: false }).where(eq(usuarios.id, contas.outra.id))
  try {
    await pedirLink(contas.outra.id)
    await pedirLink(contas.gestor.id)
    expect(recuperacao.links).toHaveLength(2)
    for (const token of recuperacao.links) expect(await redefinirSenha({ token, novaSenha: 'senha-trocada' })).toMatchObject({ sucesso: true })
    expect(await senhasCriadas(contas.outra.id)).toBe(0)
    expect(envios.avisos).toEqual([])
  } finally {
    await voltarAoNormal(contas.outra.id)
  }
})
