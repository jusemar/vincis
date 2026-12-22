import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { and, eq, inArray, isNull, like, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import {
  eventosAuditoria,
  googlePendencias,
  identidadesExternas,
  perfis,
  sessoesUsuario,
  tokensUsuario,
  usuarios,
  usuariosPerfis,
} from '@/db/schema'
import {
  confirmarCodigoGoogle,
  criarContaGoogle,
  googleDisponivel,
  solicitarCodigoGoogle,
} from '@/features/usuarios/actions/google'
import { acessarPorGoogle } from '@/features/usuarios/lib/google/acesso'
import { cadastrarPorGoogle } from '@/features/usuarios/lib/google/cadastro'
import { criarPendenciaGoogle, lerPendencia } from '@/features/usuarios/lib/google/pendencias'
import { confirmarCodigoVinculo, pedirCodigoVinculo } from '@/features/usuarios/lib/google/vinculacao'
import { hashSegredo } from '@/features/usuarios/lib/gerar-token'
import { validarSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { CadastroGoogleSchema, PedidoCodigoGoogleSchema } from '@/features/usuarios/schemas/google'
import { perfilGoogle } from '@/integracoes/google/oidc'
import { montarMensagemCodigoGoogle } from '@/integracoes/sms/enviar-codigo-google-sms'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { definirCookie, entrarComo, limparCookies, sairDaSessao } from './setup/sessao'

// Nenhum SMS ou e-mail real: só o transporte é trocado.
const envios = vi.hoisted(() => ({ codigos: [] as { canal: string; destino: string; codigo: string }[], avisos: [] as string[], links: [] as string[], falhar: false }))
vi.mock('@/integracoes/sms/enviar-codigo-google-sms', async (original) => ({
  ...(await original<object>()),
  enviarSmsCodigoGoogle: async (d: { celularNacional: string; codigo: string }) => {
    if (envios.falhar) return { sucesso: false, motivo: 'rede' }
    envios.codigos.push({ canal: 'sms', destino: d.celularNacional, codigo: d.codigo })
    return { sucesso: true }
  },
}))
vi.mock('@/integracoes/email/enviar-vinculo-google-email', () => ({
  enviarEmailCodigoGoogle: async (d: { destinatario: string; codigo: string }) => {
    envios.codigos.push({ canal: 'email', destino: d.destinatario, codigo: d.codigo })
    return { sucesso: true, id: null }
  },
  enviarEmailAvisoVinculoGoogle: async (d: { destinatario: string }) => {
    envios.avisos.push(d.destinatario)
    return { sucesso: true, id: null }
  },
}))
vi.mock('@/integracoes/email/enviar-confirmacao-email', () => ({
  enviarEmailConfirmacao: async (d: { destinatario: string }) => {
    envios.links.push(d.destinatario)
    return { sucesso: true, id: null }
  },
}))

const sufixo = '@fase5.invalid'
const PREFIXO = '119931'
let contas: Record<'ambos' | 'soEmail' | 'gestaoOk' | 'gestaoSemRegistro' | 'semCanal' | 'pendente' | 'bloqueada' | 'gestor' | 'misto' | 'profissional', ContaDeTeste>
const telefone = (i: number) => PREFIXO + String(i).padStart(5, '0')
let serie = 0
const celularNovo = () => '119932' + String(++serie).padStart(5, '0')

type Extra = Partial<Parameters<typeof criarPendenciaGoogle>[0]>
const abrir = (email: string, extra: Extra = {}) =>
  criarPendenciaGoogle({
    emissor: 'https://accounts.google.com',
    sub: randomUUID(),
    email,
    emailVerificado: true,
    emailAutoritativo: true,
    nome: 'Pessoa Google',
    ...extra,
  })
const da = (nome: keyof typeof contas) => nome.toLowerCase() + sufixo
const linha = async (token: string) =>
  (await db.select().from(googlePendencias).where(eq(googlePendencias.provaHash, hashSegredo(token))))[0]
const pedir = (token: string, canal: 'sms' | 'email' = 'sms', identificador?: string) =>
  pedirCodigoVinculo(token, PedidoCodigoGoogleSchema.parse({ canal, identificador }), null)
const ultimo = () => envios.codigos.at(-1)!.codigo
const errado = (codigo: string) => (codigo === '000000' ? '111111' : '000000')
const vinculos = (usuarioId: string) =>
  db.$count(identidadesExternas, and(eq(identidadesExternas.usuarioId, usuarioId), isNull(identidadesExternas.revogadoEm)))
const dados = (perfilTipo = 'cliente', whatsapp = celularNovo()) =>
  CadastroGoogleSchema.parse({ nome: 'Pessoa Nova', whatsapp, perfilTipo })

beforeAll(async () => {
  contas = await criarContas(
    sufixo,
    {
      ambos: { perfil: 'cliente' },
      soEmail: { perfil: 'cliente' },
      gestaoOk: { perfil: 'cliente' },
      gestaoSemRegistro: { perfil: 'cliente' },
      semCanal: { perfil: 'cliente' },
      pendente: { perfil: 'cliente' },
      bloqueada: { perfil: 'cliente' },
      gestor: { perfil: 'gestor_vincis' },
      misto: { perfil: 'cliente', perfisExtras: ['gestor_vincis'] },
      profissional: { perfil: 'profissional', prestador: 'profissional' },
    },
    PREFIXO,
  )
  await db.update(usuarios).set({ email: sql`lower(${usuarios.email})` }).where(like(usuarios.email, '%' + sufixo))
  const cel = { whatsappVerificado: true, whatsappVerificadoEm: new Date() }
  const mudar = (nome: keyof typeof contas, valores: Partial<typeof usuarios.$inferInsert>) =>
    db.update(usuarios).set(valores).where(eq(usuarios.id, contas[nome].id))
  await mudar('ambos', cel)
  await mudar('profissional', cel)
  await mudar('gestor', cel)
  await mudar('misto', cel)
  await mudar('bloqueada', { ...cel, status: 'bloqueado' })
  await mudar('gestaoOk', { ...cel, emailVerificado: false, whatsappVerificadoPorId: contas.gestor.id })
  await mudar('gestaoSemRegistro', { ...cel, emailVerificado: false, whatsappVerificadoPorId: contas.gestor.id })
  await mudar('semCanal', { emailVerificado: false })
  await mudar('pendente', { emailVerificado: false, status: 'pendente_email' })
  await db.insert(eventosAuditoria).values({
    acao: 'conta_verificada_via_whatsapp_gestao',
    entidade: 'usuarios',
    registroAfetado: contas.gestaoOk.id,
    autorId: contas.gestor.id,
    usuarioId: contas.gestaoOk.id,
    origem: 'gestao_vincis',
  })
  for (const nome of ['cliente', 'profissional', 'colaborador']) await db.insert(perfis).values({ nome }).onConflictDoNothing()
})

async function zerar() {
  const ids = Object.values(contas).map((c) => c.id)
  const novas = await db.select({ id: usuarios.id }).from(usuarios).where(like(usuarios.email, '%@fase5-nova.invalid'))
  const idsNovas = novas.map((n) => n.id)
  const todos = [...ids, ...idsNovas]
  await db.delete(googlePendencias)
  await db.delete(eventosAuditoria).where(like(eventosAuditoria.acao, 'google_vinc%'))
  await db.delete(identidadesExternas).where(inArray(identidadesExternas.usuarioId, ids))
  if (idsNovas.length) {
    await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.usuarioId, idsNovas))
    for (const t of [sessoesUsuario, tokensUsuario, usuariosPerfis]) await db.delete(t).where(inArray(t.usuarioId, idsNovas))
    // Conta sem senha e vínculo só saem juntos, na mesma instrução.
    await db.execute(sql`with i as (delete from usuarios_identidades_externas where usuario_id in ${idsNovas})
      delete from usuarios where id in ${idsNovas}`)
  }
  return todos
}
beforeEach(async () => {
  await zerar()
  Object.assign(envios, { codigos: [], avisos: [], links: [], falhar: false })
})
afterEach(() => {
  vi.unstubAllEnvs()
  limparCookies()
  sairDaSessao()
})
afterAll(async () => {
  const ids = await zerar()
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.usuarioId, ids))
  await db.update(usuarios).set({ whatsappVerificadoPorId: null }).where(inArray(usuarios.id, ids))
  await limparContas(sufixo)
})

describe('autoridade do Google sobre o e-mail', () => {
  it.each([
    [{ email: 'A@Gmail.com', email_verified: true }, true, true],
    [{ email: 'a@empresa.com.br', email_verified: true, hd: 'empresa.com.br' }, true, true],
    [{ email: 'a@outlook.com', email_verified: true }, true, false],
    [{ email: 'a@gmail.com.br', email_verified: true }, true, false],
    [{ email: 'a@gmail.com', email_verified: false }, false, false],
    [{ email: 'a@gmail.com', email_verified: 'true' }, false, false],
    [{ email: 'a@gmail.com' }, false, false],
    [{ email: 'a@empresa.com.br', email_verified: true, hd: '' }, true, false],
    [{ email: 'invalido', email_verified: true, hd: 'x' }, false, false],
  ])('%j', (claims, verificado, autoritativo) => {
    const p = perfilGoogle(claims)
    expect([p.emailVerificado, p.emailAutoritativo]).toEqual([verificado, autoritativo])
  })
})

describe('conta existente', () => {
  it('oferece os dois canais mascarados e não vincula por coincidência de e-mail', async () => {
    const estado = await lerPendencia(await abrir(da('ambos')))
    expect(estado?.situacao).toBe('vincular')
    expect(estado?.canais.map((c) => c.canal)).toEqual(['sms', 'email'])
    const texto = JSON.stringify(estado?.canais)
    expect(texto).not.toContain(telefone(0))
    expect(texto).not.toContain(da('ambos'))
    expect(JSON.stringify(estado)).not.toContain(contas.ambos.id)
    expect(await vinculos(contas.ambos.id)).toBe(0)
  })

  it.each(['sms', 'email'] as const)('vincula por %s sem senha e preserva a conta', async (canal) => {
    const ler = async () => (await db.select().from(usuarios).where(eq(usuarios.id, contas.ambos.id)))[0]
    const antes = await ler()
    const sub = randomUUID()
    const token = await abrir(da('ambos'), { sub })
    expect((await pedir(token, canal)).sucesso).toBe(true)
    expect(envios.codigos).toEqual([
      { canal, destino: canal === 'sms' ? telefone(0) : da('ambos'), codigo: expect.stringMatching(/^\d{6}$/) },
    ])
    const r = await confirmarCodigoVinculo(token, ultimo(), null)
    if (!r.sucesso) throw new Error(r.mensagem)
    expect(r.usuarioId).toBe(contas.ambos.id)
    expect((await validarSessaoServidor(r.sessao.token)).status).toBe(200)
    expect(await ler()).toEqual(antes)
    expect(envios.avisos).toEqual([da('ambos')])
    // Cenário A: no próximo acesso entra direto.
    const acesso = await acessarPorGoogle({ emissor: 'https://accounts.google.com', sub }, null)
    expect(acesso?.tipo).toBe('login')
    // Pendência e código não servem de novo.
    expect((await confirmarCodigoVinculo(token, ultimo(), null)).sucesso).toBe(false)
    expect(await lerPendencia(token)).toBeNull()
  })

  it('localiza pela busca manual quando o e-mail do Google é outro', async () => {
    for (const digitado of [da('ambos').toUpperCase(), '+55 (11) 99310-0000']) {
      await zerar()
      const token = await abrir('outro@fase5-nova.invalid')
      expect((await pedir(token, 'sms', digitado)).sucesso).toBe(true)
      expect(envios.codigos.at(-1)?.destino).toBe(telefone(0))
      expect((await confirmarCodigoVinculo(token, ultimo(), null)).sucesso).toBe(true)
    }
  })

  it('número digitado nunca recebe código se não for o já verificado', async () => {
    const token = await abrir('outro@fase5-nova.invalid')
    // Celular cadastrado, mas nunca verificado.
    const naoVerificado = await pedir(token, 'sms', telefone(1))
    const outro = await abrir('outro@fase5-nova.invalid')
    const inexistente = await pedir(outro, 'sms', '11993299999')
    expect(naoVerificado).toEqual(inexistente)
    expect(naoVerificado.sucesso).toBe(true)
    expect(envios.codigos).toHaveLength(0)
    const a = await confirmarCodigoVinculo(token, '123456', null)
    const b = await confirmarCodigoVinculo(outro, '123456', null)
    expect(a).toEqual(b)
    expect(a.sucesso).toBe(false)
  })

  it('aceita a confirmação da Gestão somente com registro de auditoria', async () => {
    expect((await lerPendencia(await abrir(da('gestaoOk'))))?.canais.map((c) => c.canal)).toEqual(['sms'])
    expect((await lerPendencia(await abrir(da('gestaoSemRegistro'))))?.situacao).toBe('sem_canal')
  })

  it.each([
    ['semCanal', 'sem_canal'],
    ['pendente', 'sem_canal'],
    ['bloqueada', 'indisponivel'],
    ['gestor', 'indisponivel'],
    ['misto', 'indisponivel'],
  ] as const)('%s recebe orientação e nenhum código', async (nome, situacao) => {
    const token = await abrir(da(nome))
    expect(await lerPendencia(token)).toMatchObject({ situacao, canais: [] })
    for (const canal of ['sms', 'email'] as const) expect((await pedir(token, canal)).sucesso).toBe(false)
    expect((await pedir(token, 'sms', da(nome))).sucesso).toBe(true)
    expect(envios.codigos).toHaveLength(0)
  })

  it('e-mail que o Google não confirma não localiza conta', async () => {
    const token = await abrir(da('ambos'), { emailVerificado: false, emailAutoritativo: false })
    expect((await lerPendencia(token))?.situacao).toBe('nova')
    expect((await pedir(token)).sucesso).toBe(false)
  })

  it('código deixa de valer se o número mudar, a conta for bloqueada ou o prazo vencer', async () => {
    const conta = eq(usuarios.id, contas.ambos.id)
    for (const [mudar, desfazer] of [
      [{ whatsapp: '11993288888' }, { whatsapp: telefone(0) }],
      [{ status: 'bloqueado' as const }, { status: 'ativo' as const }],
    ]) {
      await zerar()
      const token = await abrir(da('ambos'))
      await pedir(token)
      await db.update(usuarios).set(mudar).where(conta)
      const r = await confirmarCodigoVinculo(token, ultimo(), null)
      await db.update(usuarios).set(desfazer).where(conta)
      expect(r.sucesso).toBe(false)
    }
    await zerar()
    const token = await abrir(da('ambos'))
    await pedir(token)
    await db.update(googlePendencias).set({ codigoExpiraEm: new Date(Date.now() - 1000) })
    expect((await confirmarCodigoVinculo(token, ultimo(), null)).sucesso).toBe(false)
    await db.update(googlePendencias).set({ expiraEm: new Date(Date.now() - 1000) })
    expect(await confirmarCodigoVinculo(token, ultimo(), null)).toMatchObject({ recomecar: true })
    expect(await vinculos(contas.ambos.id)).toBe(0)
  })

  it('código de uma pendência não serve em outra', async () => {
    const a = await abrir(da('ambos'))
    const b = await abrir(da('soEmail'))
    await pedir(a)
    const codigo = ultimo()
    await pedir(b, 'email')
    if (ultimo() !== codigo) expect((await confirmarCodigoVinculo(b, codigo, null)).sucesso).toBe(false)
    expect((await linha(a)).codigoHash).not.toContain(codigo)
  })

  it('falha no envio invalida o código', async () => {
    envios.falhar = true
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const token = await abrir(da('ambos'))
    await pedir(token)
    expect((await linha(token)).codigoHash).toBeNull()
  })

  it('espera entre envios e limita pedidos por conta e por IP', async () => {
    const token = await abrir(da('ambos'))
    await pedir(token)
    expect((await pedir(token)).sucesso).toBe(false)
    for (let i = 0; i < 2; i++) expect((await pedir(await abrir(da('ambos')))).sucesso).toBe(true)
    expect((await pedir(await abrir(da('ambos')))).sucesso).toBe(false)
    expect(envios.codigos).toHaveLength(3)
    for (let i = 0; i < 11; i++) {
      const r = await pedirCodigoVinculo(
        await abrir('x@fase5-nova.invalid'),
        { canal: 'email', identificador: { tipo: 'email', valor: `n${i}@fase5-nova.invalid` } },
        '192.0.2.250',
      )
      expect(r.sucesso).toBe(i < 10)
    }
  })
})

describe('concorrência na vinculação', () => {
  it('tentativas simultâneas não passam de cinco e bloqueiam até o código certo', async () => {
    const token = await abrir(da('ambos'))
    await pedir(token)
    const ruim = errado(ultimo())
    const rs = await Promise.all(Array.from({ length: 15 }, () => confirmarCodigoVinculo(token, ruim, null)))
    expect(rs.every((r) => !r.sucesso)).toBe(true)
    expect((await linha(token)).tentativas).toBe(5)
    expect(await db.$count(eventosAuditoria, eq(eventosAuditoria.acao, 'google_vinculo_codigo_incorreto'))).toBe(5)
    expect(await confirmarCodigoVinculo(token, ultimo(), null)).toMatchObject({ sucesso: false, bloqueado: true })
  })

  it('o mesmo código simultâneo vincula e abre sessão uma única vez', async () => {
    const token = await abrir(da('ambos'))
    await pedir(token)
    const sessoes = () => db.$count(sessoesUsuario, eq(sessoesUsuario.usuarioId, contas.ambos.id))
    const antes = await sessoes()
    const rs = await Promise.all(Array.from({ length: 6 }, () => confirmarCodigoVinculo(token, ultimo(), null)))
    expect(rs.filter((r) => r.sucesso)).toHaveLength(1)
    expect(await vinculos(contas.ambos.id)).toBe(1)
    expect(await sessoes()).toBe(antes + 1)
  })

  it('uma conta Google não fica em duas contas Vincis', async () => {
    const sub = randomUUID()
    const a = await abrir(da('ambos'), { sub })
    const b = await abrir(da('soEmail'), { sub })
    await pedir(a)
    const ca = ultimo()
    await pedir(b, 'email')
    const cb = ultimo()
    const rs = await Promise.all([confirmarCodigoVinculo(a, ca, null), confirmarCodigoVinculo(b, cb, null)])
    expect(rs.filter((r) => r.sucesso)).toHaveLength(1)
    expect((await vinculos(contas.ambos.id)) + (await vinculos(contas.soEmail.id))).toBe(1)
  })

  it('duas contas Google não ficam na mesma conta Vincis', async () => {
    const a = await abrir(da('ambos'))
    const b = await abrir(da('ambos'))
    await pedir(a)
    const ca = ultimo()
    await pedir(b)
    const cb = ultimo()
    const rs = await Promise.all([confirmarCodigoVinculo(a, ca, null), confirmarCodigoVinculo(b, cb, null)])
    expect(rs.filter((r) => r.sucesso)).toHaveLength(1)
    expect(await vinculos(contas.ambos.id)).toBe(1)
    expect((await lerPendencia(await abrir(da('ambos'))))?.situacao).toBe('indisponivel')
  })

  it('pedidos simultâneos enviam um código só', async () => {
    const token = await abrir(da('ambos'))
    await Promise.all(Array.from({ length: 6 }, () => pedir(token)))
    expect(envios.codigos).toHaveLength(1)
    const outras = await Promise.all(Array.from({ length: 6 }, () => abrir(da('ambos'))))
    await Promise.all(outras.map((t) => pedir(t)))
    // Limite por conta: três em quinze minutos, mesmo em pendências diferentes.
    expect(envios.codigos).toHaveLength(3)
  })
})

describe('conta nova', () => {
  it.each([
    ['cliente', '/cliente'],
    ['profissional', '/cadastro-profissional'],
    ['colaborador', '/cadastro-colaborador'],
  ])('%s nasce sem senha, com um só perfil e destino %s', async (perfilTipo, destino) => {
    const sub = randomUUID()
    const email = randomUUID() + '@fase5-nova.invalid'
    const r = await cadastrarPorGoogle(await abrir(email, { sub }), dados(perfilTipo), null)
    if (!r.sucesso || !r.sessao) throw new Error('cadastro')
    const [conta] = await db.select().from(usuarios).where(eq(usuarios.id, r.usuarioId))
    expect(conta).toMatchObject({ email, senhaHash: null, status: 'ativo', emailVerificado: true, whatsappVerificado: false })
    const papeis = await db
      .select({ nome: perfis.nome })
      .from(usuariosPerfis)
      .innerJoin(perfis, eq(perfis.id, usuariosPerfis.perfilId))
      .where(eq(usuariosPerfis.usuarioId, r.usuarioId))
    expect(papeis).toEqual([{ nome: perfilTipo }])
    const s = await validarSessaoServidor(r.sessao.token)
    expect(s).toMatchObject({ status: 200, destino })
    if (s.status === 200) expect(s.usuario.ehGestor).toBe(false)
    expect(await acessarPorGoogle({ emissor: 'https://accounts.google.com', sub }, null)).toMatchObject({ tipo: 'login', destino })
  })

  it('sem autoridade do Google, exige o link de confirmação de sempre', async () => {
    const sub = randomUUID()
    const email = randomUUID() + '@fase5-nova.invalid'
    const r = await cadastrarPorGoogle(await abrir(email, { sub, emailAutoritativo: false }), dados(), null)
    expect(r).toMatchObject({ sucesso: true, sessao: null, emailEnviado: true })
    expect(envios.links).toEqual([email])
    const [conta] = await db.select().from(usuarios).where(eq(usuarios.email, email))
    expect(conta).toMatchObject({ status: 'pendente_email', emailVerificado: false })
    expect(await acessarPorGoogle({ emissor: 'https://accounts.google.com', sub }, null)).toEqual({ tipo: 'confirmar' })
  })

  it('não duplica e-mail nem celular, em qualquer máscara', async () => {
    const total = await db.$count(usuarios)
    for (const [email, celular] of [
      [da('semCanal'), celularNovo()],
      ['nova1@fase5-nova.invalid', '+55 (11) 99310-0000'],
    ])
      expect(await cadastrarPorGoogle(await abrir(email), dados('cliente', celular), null)).toMatchObject({
        sucesso: false,
        contaExistente: true,
      })
    expect(await db.$count(usuarios)).toBe(total)
  })

  it('cadastros simultâneos criam uma conta por identidade, e-mail e celular', async () => {
    const total = await db.$count(usuarios)
    const token = await abrir('corrida1@fase5-nova.invalid')
    const mesma = await Promise.all(Array.from({ length: 5 }, () => cadastrarPorGoogle(token, dados(), null)))
    expect(mesma.filter((r) => r.sucesso)).toHaveLength(1)

    const sub = randomUUID()
    const subs = await Promise.all([1, 2, 3].map((i) => abrir(`corrida2${i}@fase5-nova.invalid`, { sub })))
    const porSub = await Promise.all(subs.map((t) => cadastrarPorGoogle(t, dados(), null)))
    expect(porSub.filter((r) => r.sucesso)).toHaveLength(1)

    const celular = celularNovo()
    const cels = await Promise.all([1, 2, 3].map((i) => abrir(`corrida3${i}@fase5-nova.invalid`)))
    const porCel = await Promise.all(cels.map((t) => cadastrarPorGoogle(t, dados('cliente', celular), null)))
    expect(porCel.filter((r) => r.sucesso)).toHaveLength(1)
    expect(await db.$count(usuarios)).toBe(total + 3)
  })

  it('recusa privilégios e campos extras vindos da tela', () => {
    const base = { nome: 'Pessoa', whatsapp: '11993277777' }
    for (const perfilTipo of ['gestor_vincis', 'contador', 'admin', ''])
      expect(CadastroGoogleSchema.safeParse({ ...base, perfilTipo }).success).toBe(false)
    expect(CadastroGoogleSchema.safeParse({ ...base, perfilTipo: 'cliente', email: 'x@y.com' }).success).toBe(false)
  })
})

describe('actions', () => {
  function ligar() {
    for (const [nome, valor] of Object.entries({
      APP_URL: 'http://localhost:5173',
      GOOGLE_AUTH_ENABLED: 'true',
      GOOGLE_CLIENT_ID: 'teste.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: randomUUID(),
      GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
      GOOGLE_OAUTH_STATE_SECRET: randomUUID(),
    }))
      vi.stubEnv(nome, valor)
  }

  it('desligado, tudo é recusado mesmo com pendência válida', async () => {
    expect(await googleDisponivel()).toBe(false)
    definirCookie('vincis_google_pendencia', await abrir(da('ambos')))
    for (const r of [
      await solicitarCodigoGoogle({ canal: 'sms' }),
      await confirmarCodigoGoogle({ codigo: '123456' }),
      await criarContaGoogle({ nome: 'Pessoa', whatsapp: '11993277777', perfilTipo: 'cliente' }),
    ])
      expect(r).toMatchObject({ sucesso: false, recomecar: true })
    expect(envios.codigos).toHaveLength(0)
  })

  it('ligado, conclui pelo cookie e não devolve segredo à tela', async () => {
    ligar()
    definirCookie('vincis_google_pendencia', await abrir(da('profissional')))
    expect((await solicitarCodigoGoogle({ canal: 'sms' })).sucesso).toBe(true)
    expect(await confirmarCodigoGoogle({ codigo: ultimo() })).toEqual({ sucesso: true, destino: '/admin' })
  })

  it('sem cookie ou com outra pessoa conectada, não conclui', async () => {
    ligar()
    expect(await solicitarCodigoGoogle({ canal: 'sms' })).toMatchObject({ recomecar: true })
    definirCookie('vincis_google_pendencia', await abrir(da('ambos')))
    entrarComo(contas.soEmail.token)
    expect((await solicitarCodigoGoogle({ canal: 'sms' })).sucesso).toBe(false)
    expect(envios.codigos).toHaveLength(0)
  })
})

it('auditoria não guarda código, segredo, e-mail ou celular', async () => {
  const token = await abrir(da('ambos'))
  await pedir(token)
  await confirmarCodigoVinculo(token, errado(ultimo()), null)
  await confirmarCodigoVinculo(token, ultimo(), null)
  const eventos = await db.select().from(eventosAuditoria).where(like(eventosAuditoria.acao, 'google_vinc%'))
  expect(eventos).toHaveLength(3)
  const texto = JSON.stringify([eventos, await linha(token)])
  for (const segredo of [token, telefone(0)]) expect(texto).not.toContain(segredo)
  expect(JSON.stringify(eventos.map((e) => e.metadados))).not.toContain(da('ambos'))
  expect(montarMensagemCodigoGoogle('123456').length).toBeLessThanOrEqual(160)
})
