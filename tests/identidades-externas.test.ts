import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { eq, inArray, like, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import {
  eventosAuditoria,
  identidadesExternas,
  perfis,
  sessoesUsuario,
  tokensUsuario,
  usuarios,
  usuariosPerfis,
} from '@/db/schema'
import { POST as cadastrar } from '@/app/api/auth/cadastro/route'
import { POST as login } from '@/app/api/auth/login/route'
import { autenticarUsuario } from '@/features/usuarios/actions/autenticar-usuario'
import { redefinirSenha } from '@/features/usuarios/actions/redefinir-senha'
import { solicitarRedefinicaoSenha } from '@/features/usuarios/actions/solicitar-redefinicao-senha'
import {
  solicitarCodigoRecuperacaoSms,
  verificarCodigoRecuperacaoSms,
} from '@/features/usuarios/actions/recuperacao-senha-sms'
import { gerarHash, compararHash } from '@/features/usuarios/lib/hash-senha'
import { gerarToken, hashCodigoOtp } from '@/features/usuarios/lib/gerar-token'
import {
  prepararIdentidadeExterna,
  podeRevogarIdentidade,
} from '@/features/usuarios/lib/identidades/metodos-acesso'
import { IdentidadeExternaSchema } from '@/features/usuarios/schemas/identidade-externa'
import { buscarUsuarioPorLogin } from '@/features/usuarios/queries/buscar-usuario-por-login'

const envios = vi.hoisted(() => ({ emails: [] as string[], sms: [] as string[] }))
vi.mock('@/integracoes/email/enviar-confirmacao-email', () => ({
  enviarEmailConfirmacao: async () => ({ sucesso: true }),
}))
vi.mock('@/integracoes/email/enviar-redefinicao-senha-email', () => ({
  enviarEmailRedefinicaoSenha: async ({ token }: { token: string }) => {
    envios.emails.push(token)
    return { sucesso: true }
  },
}))
vi.mock('@/integracoes/sms/enviar-codigo-redefinicao-sms', () => ({
  enviarSmsCodigoRedefinicao: async ({ codigo }: { codigo: string }) => {
    envios.sms.push(codigo)
    return { sucesso: true }
  },
}))

const senha = randomUUID()
const sufixo = '@externa.teste'
const google = {
  provedor: 'google',
  emissor: 'accounts.google.com',
  sub: 'externa-1',
  emailProvedor: 'outro' + sufixo,
  emailVerificado: true,
}
const identidade = IdentidadeExternaSchema.parse(google)
const ids: Record<string, string> = {}
const celular = '11997540000'

function pedido(rota: string, dados: unknown) {
  return new NextRequest('http://localhost:5173/api/auth/' + rota, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(dados),
  })
}

beforeAll(async () => {
  await db.insert(perfis).values({ nome: 'cliente' }).onConflictDoNothing()
  const senhaHash = await gerarHash(senha)
  for (const [i, nome] of [
    'externa',
    'mista',
    'bloqueada',
    'um',
    'dois',
    'tres',
    'quatro',
    'Igual',
    'igual',
  ].entries()) {
    const [u] = await db
      .insert(usuarios)
      .values({
        nome,
        email: nome + sufixo,
        senhaHash,
        status: 'ativo',
        emailVerificado: true,
        whatsapp: '1199754000' + i,
        whatsappVerificado: true,
      })
      .returning({ id: usuarios.id })
    ids[nome] = u.id
  }
  await db.insert(identidadesExternas).values([
    { ...identidade, usuarioId: ids.externa },
    { ...identidade, usuarioId: ids.mista, sub: 'mista' },
  ])
  await db.update(usuarios).set({ senhaHash: null }).where(eq(usuarios.id, ids.externa))
  await db.update(usuarios).set({ status: 'bloqueado' }).where(eq(usuarios.id, ids.bloqueada))
})

afterAll(async () => {
  const lista = (
    await db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(like(usuarios.email, '%' + sufixo))
  ).map((u) => u.id)
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.usuarioId, lista))
  await db.delete(tokensUsuario).where(inArray(tokensUsuario.usuarioId, lista))
  await db.delete(sessoesUsuario).where(inArray(sessoesUsuario.usuarioId, lista))
  await db.delete(usuariosPerfis).where(inArray(usuariosPerfis.usuarioId, lista))
  // As duas FKs são verificadas no fim da instrução.
  await db.execute(sql`with removidas as (
    delete from usuarios_identidades_externas where usuario_id in
      (select id from usuarios where email like ${'%' + sufixo})
  ) delete from usuarios where email like ${'%' + sufixo}`)
})

it('cadastro exige senha e compara e-mail normalizado', async () => {
  const dados = {
    nome: 'Teste Cadastro',
    email: 'NOVO' + sufixo,
    perfilTipo: 'cliente',
    whatsapp: '11997540111',
  }
  expect((await cadastrar(pedido('cadastro', dados))).status).toBe(400)
  expect((await cadastrar(pedido('cadastro', { ...dados, senha }))).status).toBe(201)
  const conta = await buscarUsuarioPorLogin(dados.email)
  expect(conta?.email).toBe(dados.email)
  expect(await compararHash(senha, conta?.senhaHash ?? null)).toBe(true)
  expect(
    (
      await cadastrar(
        pedido('cadastro', { ...dados, email: dados.email.toLowerCase(), senha, whatsapp: '11997540112' }),
      )
    ).status,
  ).toBe(409)
})

it('recusa login por senha com resposta genérica nos dois caminhos', async () => {
  for (const emailOuWhatsapp of ['externa' + sufixo, celular, 'ausente' + sufixo]) {
    const dados = { emailOuWhatsapp, senha }
    const resposta = await login(pedido('login', dados))
    expect(resposta.status).toBe(401)
    expect(await resposta.json()).toEqual({ sucesso: false, mensagem: 'Credenciais inválidas' })
    expect((await autenticarUsuario(dados)).sucesso).toBe(false)
  }
})

it('conta ambígua, bloqueada ou sem canal confiável não recebe link ou SMS', async () => {
  const esperado = await solicitarRedefinicaoSenha({ emailOuWhatsapp: 'ausente' + sufixo })
  expect(await buscarUsuarioPorLogin('igual' + sufixo)).toBeNull()
  // O celular da `externa` está marcado como verificado, mas sem a data que comprova.
  for (const nome of ['bloqueada', 'igual']) {
    expect(await solicitarRedefinicaoSenha({ emailOuWhatsapp: nome + sufixo })).toEqual(esperado)
  }
  for (const telefone of [celular, '11997540002']) {
    expect((await solicitarCodigoRecuperacaoSms({ celular: telefone })).sucesso).toBe(true)
  }
  expect(envios.emails.length + envios.sms.length).toBe(0)
})

it.each(['externa', 'bloqueada'])('sem canal verificado ou bloqueada, recusa autorizações e OTP já emitidos: %s', async (nome) => {
  const usuarioId = ids[nome]
  await db.update(usuarios).set({ emailVerificado: false }).where(eq(usuarios.id, usuarioId))
  const { hash, token } = gerarToken()
  const id = randomUUID()
  const expiraEm = new Date(Date.now() + 60_000)
  await db.insert(tokensUsuario).values([
    { usuarioId, tipo: 'recuperacao_senha', tokenHash: hash, expiraEm },
    { usuarioId, id, tipo: 'recuperacao_senha_otp', tokenHash: hashCodigoOtp(id, '123456'), expiraEm },
  ])
  expect((await verificarCodigoRecuperacaoSms({ solicitacaoId: id, codigo: '123456' })).sucesso).toBe(false)
  expect((await redefinirSenha({ token, novaSenha: randomUUID() })).sucesso).toBe(false)
  const conta = await buscarUsuarioPorLogin(nome + sufixo)
  if (nome === 'externa') expect(conta?.senhaHash === null).toBe(true)
  else expect(await compararHash(senha, conta?.senhaHash ?? null)).toBe(true)
})

it('conta mista mantém login, recuperação por e-mail e SMS e vínculo ativo', async () => {
  const emailOuWhatsapp = 'mista' + sufixo
  expect((await login(pedido('login', { emailOuWhatsapp, senha }))).status).toBe(200)
  await solicitarRedefinicaoSenha({ emailOuWhatsapp })
  expect((await redefinirSenha({ token: envios.emails[0], novaSenha: randomUUID() })).sucesso).toBe(true)
  await db
    .update(tokensUsuario)
    .set({ createdAt: sql`now() - interval '2 minutes'` })
    .where(eq(tokensUsuario.usuarioId, ids.mista))
  const pedidoSms = await solicitarCodigoRecuperacaoSms({ celular: '11997540001' })
  if (!pedidoSms.sucesso) throw new Error('SMS indisponível')
  const otp = await verificarCodigoRecuperacaoSms({
    solicitacaoId: pedidoSms.solicitacaoId,
    codigo: envios.sms[0],
  })
  if (!otp.sucesso) throw new Error('Código recusado')
  expect((await redefinirSenha({ token: otp.tokenRedefinicao, novaSenha: senha })).sucesso).toBe(true)
  expect((await login(pedido('login', { emailOuWhatsapp: '11997540001', senha }))).status).toBe(200)
  expect(
    await db
      .select({ id: identidadesExternas.id })
      .from(identidadesExternas)
      .where(eq(identidadesExternas.usuarioAtivoId, ids.mista)),
  ).toHaveLength(1)
})

it('normaliza somente emissores válidos e não usa o e-mail como chave', async () => {
  expect(identidade.emissor).toBe('https://accounts.google.com')
  expect(
    IdentidadeExternaSchema.safeParse({ ...google, emissor: 'https://accounts.google.com.invalid' })
      .success,
  ).toBe(false)
  await expect(db.insert(identidadesExternas).values({ ...google, usuarioId: ids.um })).rejects.toThrow()
  await db.transaction(async (tx) => {
    expect(await prepararIdentidadeExterna(tx, ids.um, google)).toBeNull()
    expect(await prepararIdentidadeExterna(tx, ids.mista, { ...google, sub: 'outro' })).toBeNull()
    const dados = await prepararIdentidadeExterna(tx, ids.um, { ...google, sub: 'outro' })
    expect(dados?.usuarioId).toBe(ids.um)
  })
})

it('não admite conta órfã, nem remoção ou revogação do último acesso', async () => {
  const [v] = await db
    .select()
    .from(identidadesExternas)
    .where(eq(identidadesExternas.usuarioId, ids.externa))
  expect(await db.transaction((tx) => podeRevogarIdentidade(tx, ids.externa, v.id))).toBe(false)
  await expect(db.insert(usuarios).values({ nome: 'Órfã', email: 'orfa' + sufixo })).rejects.toThrow()
  await expect(
    db.update(usuarios).set({ senhaHash: null }).where(eq(usuarios.id, ids.quatro)),
  ).rejects.toThrow()
  await expect(
    db.update(identidadesExternas).set({ revogadoEm: new Date() }).where(eq(identidadesExternas.id, v.id)),
  ).rejects.toThrow()
  await expect(db.delete(identidadesExternas).where(eq(identidadesExternas.id, v.id))).rejects.toThrow()
})

it('cria conta sem senha e vínculo sintético na mesma instrução', async () => {
  await db.execute(sql`with nova as (
    insert into usuarios(nome,email) values ('Sem senha',${'nova' + sufixo}) returning id
  ) insert into usuarios_identidades_externas(usuario_id,provedor,emissor,sub)
    select id,'google',${identidade.emissor},'nova' from nova`)
  expect((await buscarUsuarioPorLogin('nova' + sufixo))?.senhaHash === null).toBe(true)
})

it('garante um vencedor por sub e por usuário sob concorrência', async () => {
  for (const par of [
    [
      [ids.um, 'mesmo'],
      [ids.dois, 'mesmo'],
    ],
    [
      [ids.tres, 'primeiro'],
      [ids.tres, 'segundo'],
    ],
  ]) {
    const resultados = await Promise.allSettled(
      par.map(([usuarioId, sub]) =>
        db.insert(identidadesExternas).values({ ...identidade, usuarioId, sub }),
      ),
    )
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const falha = resultados.find((r) => r.status === 'rejected')
    expect(falha?.reason.cause.code).toBe('23505')
  }
})

it('preserva o histórico revogado e permite substituição quando ainda há senha', async () => {
  const usuarioId = ids.Igual
  const registro = { ...identidade, usuarioId, sub: 'historico' }
  const [v] = await db.insert(identidadesExternas).values(registro).returning()
  await db.transaction(async (tx) => {
    expect(await podeRevogarIdentidade(tx, usuarioId, v.id)).toBe(true)
    await tx
      .update(identidadesExternas)
      .set({ revogadoEm: new Date() })
      .where(eq(identidadesExternas.id, v.id))
    await tx.insert(identidadesExternas).values(registro)
  })
  const historico = await db
    .select()
    .from(identidadesExternas)
    .where(eq(identidadesExternas.usuarioId, usuarioId))
  expect(historico).toHaveLength(2)
  expect(historico.filter((v) => !v.revogadoEm)).toHaveLength(1)
})
