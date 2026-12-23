import { createHmac, randomBytes } from 'node:crypto'
import { NextRequest } from 'next/server'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { and, eq, inArray, like } from 'drizzle-orm'
import { db } from '@/db/connection'
import {
  eventosAuditoria,
  notificacaoEnvios,
  notificacaoPreferencias,
  notificacoes,
  oportunidadePropostas,
  oportunidades,
  perfis,
  perfisProfissionais,
  sessoesUsuario,
  usuarios,
  usuariosPerfis,
} from '@/db/schema'
import type { EmailDeAviso, ResultadoAviso } from '@/integracoes/email/enviar-aviso-email'
import { GET as abrirCancelar, POST as cancelarUmClique } from '@/app/api/notificacoes/cancelar/route'
import { POST as receberEntrega } from '@/app/api/notificacoes/entrega/route'
import { CATEGORIA_OPORTUNIDADE } from '@/features/oportunidades/constants/oportunidade'
import {
  confirmarCancelamentoDeAvisos,
  obterAvisosDeOportunidade,
  salvarAvisosDeOportunidade,
} from '@/features/notificacoes/actions/avisos-externos'
import { configuracaoEmailAvisos } from '@/features/notificacoes/lib/configuracao-email'
import { registrarDestino, registrarEnviado, enfileirarEnvios, reservarProximoEnvio } from '@/features/notificacoes/lib/fila-envios'
import { processarEnviosPendentes } from '@/features/notificacoes/lib/processar-envios'
import { criarTokenCancelamento, lerTokenCancelamento } from '@/features/notificacoes/lib/token-cancelamento'
import { situacaoAoAbrirOportunidade } from '@/features/oportunidades/actions/abrir-oportunidade'
import { criarOportunidade } from '@/features/oportunidades/actions/oportunidades'
import { carregarOportunidadesDisponiveis, enviarProposta } from '@/features/oportunidades/actions/propostas'
import { ocultarDadosPessoais, resumirParaEmail } from '@/features/oportunidades/lib/resumo-para-email'
import { gerarTokenSessao } from '@/features/usuarios/lib/gerar-token-sessao'
import { proxy } from '@/proxy'
import { entrarComo, sairDaSessao } from './setup/sessao'

/** O único ponto trocado: a chamada ao provedor. Nenhum e-mail sai da suíte. */
const caixa: EmailDeAviso[] = []
const respostas: ResultadoAviso[] = []
vi.mock('@/integracoes/email/enviar-aviso-email', async (original) => ({
  ...(await original<typeof import('@/integracoes/email/enviar-aviso-email')>()),
  enviarAvisoPorEmail: vi.fn(async (_config: unknown, email: EmailDeAviso): Promise<ResultadoAviso> => {
    const resposta = respostas.shift() ?? { sucesso: true, id: 'provedor-1' }
    if (resposta.sucesso) caixa.push(email)
    return resposta
  }),
}))

const SUFIXO = '@avisos-email.teste'
const SEGREDO = randomBytes(32).toString('hex')

const DEFINICOES = {
  cliente: {},
  contador: { tipo: 'contabilidade', status: 'aprovado' },
  assistente: { tipo: 'colaborador', status: 'ativo', vitrine: true },
  interno: { tipo: 'colaborador', status: 'ativo' },
  advogado: { tipo: 'advocacia', status: 'aprovado' },
  pendente: { tipo: 'contabilidade', status: 'em_analise' },
  semConfirmar: { tipo: 'contabilidade', status: 'aprovado', confirmada: false },
} as const
type Chave = keyof typeof DEFINICOES
let contas: Record<Chave, { id: string; token: string; email: string }>

async function limpar() {
  const ids = (
    await db.select({ id: usuarios.id }).from(usuarios).where(like(usuarios.email, `%${SUFIXO}`))
  ).map(({ id }) => id)
  if (!ids.length) return
  await db.delete(oportunidadePropostas).where(inArray(oportunidadePropostas.prestadorId, ids))
  await db.delete(oportunidades).where(inArray(oportunidades.clienteUsuarioId, ids))
  await db.delete(notificacoes).where(inArray(notificacoes.destinatarioId, ids))
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.usuarioId, ids))
  await db.delete(eventosAuditoria).where(inArray(eventosAuditoria.autorId, ids))
  await db.delete(sessoesUsuario).where(inArray(sessoesUsuario.usuarioId, ids))
  await db.delete(perfisProfissionais).where(inArray(perfisProfissionais.usuarioId, ids))
  await db.delete(usuariosPerfis).where(inArray(usuariosPerfis.usuarioId, ids))
  // Preferências e envios saem em cascata com a conta.
  await db.delete(usuarios).where(inArray(usuarios.id, ids))
}

async function montar() {
  const criadas = {} as typeof contas
  let i = 0
  for (const [chave, def] of Object.entries(DEFINICOES) as [
    Chave,
    { tipo?: string; status?: string; vitrine?: boolean; confirmada?: boolean },
  ][]) {
    const tipoPrestador = def.tipo === 'colaborador' ? 'colaborador' : 'profissional'
    const nomePerfil = def.tipo ? tipoPrestador : 'cliente'
    await db.insert(perfis).values({ nome: nomePerfil }).onConflictDoNothing()
    const [perfil] = await db.select({ id: perfis.id }).from(perfis).where(eq(perfis.nome, nomePerfil))
    const email = `${chave.toLowerCase()}${SUFIXO}`
    const confirmada = def.confirmada ?? true
    const [usuario] = await db
      .insert(usuarios)
      .values({
        nome: chave === 'cliente' ? 'Marina Sobrenome Reservado' : `Dr. ${chave} Teste`,
        email,
        whatsapp: `1193500${String(i++).padStart(4, '0')}`,
        senhaHash: 'nao-usado',
        status: 'ativo',
        emailVerificado: confirmada,
        emailVerificadoEm: confirmada ? new Date() : null,
      })
      .returning({ id: usuarios.id })
    await db.insert(usuariosPerfis).values({ usuarioId: usuario.id, perfilId: perfil.id })
    if (def.tipo) {
      await db.insert(perfisProfissionais).values({
        usuarioId: usuario.id,
        tipoPrestador,
        tipoProfissional: def.tipo,
        areasAtuacao: [],
        vitrinePublica: def.vitrine ?? false,
        apresentacao: 'Conta de teste dos avisos por e-mail.',
        nomeAtuacao: chave,
        modalidadeAtuacao: 'individual',
        cidade: 'São Paulo',
        estado: 'SP',
        telefoneContato: '11999999999',
        emailProfissional: email,
        statusAnalise: def.status!,
      })
    }
    const { token, hash } = gerarTokenSessao()
    await db.insert(sessoesUsuario).values({
      usuarioId: usuario.id,
      tokenHash: hash,
      expiraEm: new Date(Date.now() + 3600_000),
      userAgent: 'avisos-email-teste',
    })
    criadas[chave] = { id: usuario.id, token, email }
  }
  return criadas
}

async function publicar(dados: Record<string, string> = {}, especialidades: string[] = []) {
  entrarComo(contas.cliente.token)
  const formulario = new FormData()
  for (const [chave, valor] of Object.entries({
    categoria: 'contabilidade',
    descricao: 'Preciso regularizar os impostos da minha empresa de serviços.',
    abrangencia: 'SP',
    ...dados,
  }))
    formulario.set(chave, valor)
  for (const item of especialidades) formulario.append('especialidades', item)
  const resultado = await criarOportunidade(formulario)
  if (!resultado.sucesso) throw new Error(resultado.mensagem)
  return (resultado as { dados: { oportunidadeId: string } }).dados.oportunidadeId
}

const enviosDe = (recursoId: string) =>
  db.select().from(notificacaoEnvios).where(eq(notificacaoEnvios.recursoId, recursoId))
const recebidos = () => caixa.map(({ destinatario }) => destinatario).sort()
const emails = (...chaves: Chave[]) => chaves.map((chave) => contas[chave].email).sort()
const preferenciasDe = (chave: Chave) =>
  db.select().from(notificacaoPreferencias).where(eq(notificacaoPreferencias.usuarioId, contas[chave].id))

beforeEach(async () => {
  vi.stubEnv('NOTIFICACOES_EMAIL_MODO', 'simulado')
  vi.stubEnv('NOTIFICACOES_SEGREDO', SEGREDO)
  vi.stubEnv('APP_URL', 'http://localhost:5173')
  vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ENDERECO', '')
  caixa.length = 0
  respostas.length = 0
  await limpar()
  // O ritmo e os tetos contam a fila inteira: cada teste começa com ela vazia.
  await db.delete(notificacaoEnvios)
  contas = await montar()
})
afterEach(() => vi.unstubAllEnvs())
afterAll(async () => {
  sairDaSessao()
  await limpar()
})

describe('quem recebe', () => {
  it('contábil: contadores e assistentes; ninguém pendente, interno ou sem e-mail confirmado', async () => {
    const id = await publicar()
    expect(recebidos()).toEqual(emails('contador', 'assistente'))
    expect((await enviosDe(id)).every(({ status, provedorId }) => status === 'enviado' && provedorId)).toBe(true)
  })

  it('jurídica: só advogados', async () => {
    await publicar({ categoria: 'advocacia' })
    expect(recebidos()).toEqual(emails('advogado'))
  })

  it('privada: nada entra na fila nem sai', async () => {
    const id = await publicar({ destinatarioId: contas.contador.id })
    expect(await enviosDe(id)).toHaveLength(0)
    expect(caixa).toHaveLength(0)
  })

  it('quem desativou não recebe; quem nunca escolheu recebe sem registro de consentimento', async () => {
    entrarComo(contas.contador.token)
    expect((await salvarAvisosDeOportunidade({ ativo: false })).sucesso).toBe(true)
    await publicar()
    expect(recebidos()).toEqual(emails('assistente'))
    expect(await preferenciasDe('assistente')).toHaveLength(0)

    // O sino da plataforma não depende desta preferência.
    const sino = await db.select().from(notificacoes).where(eq(notificacoes.destinatarioId, contas.contador.id))
    expect(sino.length).toBeGreaterThan(0)
  })

  it('desligado por padrão: sem o modo no ambiente, nem fila nem envio', async () => {
    vi.stubEnv('NOTIFICACOES_EMAIL_MODO', '')
    const id = await publicar()
    expect(await enviosDe(id)).toHaveLength(0)
    expect(caixa).toHaveLength(0)
  })

  it('no envio real, contas de demonstração e domínios reservados ficam fora', async () => {
    for (const [nome, valor] of Object.entries({
      NOTIFICACOES_EMAIL_MODO: 'resend',
      NODE_ENV: 'production',
      APP_URL: 'https://www.vincis.com.br',
      RESEND_API_KEY: 're_teste',
      EMAIL_FROM: 'Vincis <x@exemplo.com>',
    }))
      vi.stubEnv(nome, valor)
    // Só o transporte simulado da suíte recebe: nada sai para este endereço.
    const comum = 'contador@avisos-email.teste.com.br'
    await db.update(usuarios).set({ email: comum }).where(eq(usuarios.id, contas.contador.id))
    try {
      await publicar()
      expect(recebidos()).toEqual([comum])
      // Em produção, todo endereço da mensagem é o oficial.
      const [{ html, texto, urlCancelarUmClique }] = caixa
      const enderecos = [...`${html} ${texto} ${urlCancelarUmClique}`.matchAll(/https?:\/\/[^/"\s<]+/g)].map(([u]) => u)
      expect(enderecos.length).toBeGreaterThan(5)
      expect(new Set(enderecos)).toEqual(new Set(['https://vincis.com.br']))
      expect(html).toContain('>vincis.com.br</a>')
    } finally {
      await db.update(usuarios).set({ email: contas.contador.email }).where(eq(usuarios.id, contas.contador.id))
    }
  })

  it('o envio real nunca liga fora de um build de produção com HTTPS', () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubEnv('NOTIFICACOES_EMAIL_MODO', 'resend')
    vi.stubEnv('RESEND_API_KEY', 're_teste')
    vi.stubEnv('EMAIL_FROM', 'Vincis <x@exemplo.com>')
    expect(configuracaoEmailAvisos()).toBeNull()
    vi.stubEnv('NODE_ENV', 'production')
    expect(configuracaoEmailAvisos()).toBeNull()
    // Só a produção oficial: homologação e qualquer outro endereço ficam fora.
    for (const outro of ['https://exemplo.com', 'https://homologacao.vincis.com.br', 'http://vincis.com.br', 'https://vincis.com.br.evil.com']) {
      vi.stubEnv('APP_URL', outro)
      expect(configuracaoEmailAvisos(), outro).toBeNull()
    }
    for (const oficial of ['https://vincis.com.br', 'https://www.vincis.com.br/']) {
      vi.stubEnv('APP_URL', oficial)
      expect(configuracaoEmailAvisos()).toMatchObject({ modo: 'resend', appUrl: 'https://vincis.com.br' })
    }
    vi.stubEnv('NOTIFICACOES_EMAIL_MODO', 'simulado')
    expect(configuracaoEmailAvisos()).toBeNull()
    erro.mockRestore()
  })
})

describe('o que a mensagem diz', () => {
  it('traz o recorte público, o link direto e o cancelamento — nunca o contato do cliente', async () => {
    const id = await publicar(
      {
        descricao:
          'Sou <b>MEI</b>, CPF 123.456.789-09, fone (11) 98765-4321, marina@exemplo.com, www.minhaempresa.com.br',
      },
      ['Simples Nacional'],
    )
    const email = caixa.find(({ destinatario }) => destinatario === contas.contador.email)!
    expect(email.assunto).toBe('Nova oportunidade na Vincis: Simples Nacional')
    for (const corpo of [email.html, email.texto]) {
      expect(corpo).toContain('Marina')
      expect(corpo).toContain('São Paulo – SP')
      expect(corpo).toContain(`http://localhost:5173/oportunidade/${id}`)
      expect(corpo).toContain('/cancelar-avisos?token=')
      for (const reservado of ['Sobrenome', '123.456', '98765', 'marina@', 'minhaempresa', contas.cliente.email])
        expect(corpo).not.toContain(reservado)
    }
    expect(email.html).toContain('&lt;b&gt;MEI')
    expect(email.html).not.toContain('<b>MEI')
    expect(email.urlCancelarUmClique).toMatch(/\/api\/notificacoes\/cancelar\?token=/)
  })

  it('jurídica: só categoria, especialidade e link — sem relato, nome ou localidade', async () => {
    const [especialidade] = CATEGORIA_OPORTUNIDADE.advocacia.especialidades
    const id = await publicar(
      { categoria: 'advocacia', descricao: 'Sofri uma demissão durante tratamento de saúde e quero processar.' },
      [especialidade],
    )
    const [email] = caixa
    expect(email.assunto).toBe(`Nova oportunidade na Vincis: ${especialidade}`)
    for (const corpo of [email.html, email.texto]) {
      expect(corpo).toContain('Jurídico - Advogado')
      expect(corpo).toContain(especialidade)
      expect(corpo).toContain(`/oportunidade/${id}`)
      for (const reservado of ['demissão', 'saúde', 'Descrição', 'Marina', 'São Paulo']) expect(corpo).not.toContain(reservado)
    }
  })

  it('oculta documentos e contatos, e preserva valores, datas e prazos', () => {
    for (const dado of [
      '12345678909', '12.345.678/0001-95', '12.ABC.345/01DE-35', '+55 11 98765-4321', '(11) 3456-7890',
      'https://exemplo.com/a?b=1', 'exemplo.com.br', 'a.b+c@exemplo.com.br', '@minha.conta',
    ])
      expect(ocultarDadosPessoais(`antes ${dado} depois`), dado).toBe('antes [dado oculto] depois')
    const comum = 'Faturo R$ 1.500.000,00 por ano desde 2024, com 12 notas por mês.'
    expect(ocultarDadosPessoais(comum)).toContain('por ano desde 2024, com 12 notas por mês.')
  })

  it('corta descrição longa e não usa e-mail ou telefone como nome', () => {
    const resumo = resumirParaEmail({
      categoria: 'contabilidade',
      especialidades: [],
      descricao: 'palavra '.repeat(200),
      abrangencia: 'BR',
      clienteNome: '11987654321',
    })
    expect(resumo.descricao!.length).toBeLessThanOrEqual(401)
    expect(resumo.itens.map(({ rotulo }) => rotulo)).toEqual(['Serviço solicitado', 'Localidade'])
    expect(resumo.itens[1].valor).toBe('Todo o Brasil')
  })
})

describe('sem duplicados e com recuperação', () => {
  it('processar de novo, ao mesmo tempo, não repete nenhum envio', async () => {
    const id = await publicar()
    await Promise.all([processarEnviosPendentes(), processarEnviosPendentes(), processarEnviosPendentes()])
    await enfileirarEnvios(db, {
      destinatarios: [contas.contador.id],
      evento: 'nova_oportunidade',
      canal: 'email',
      recursoId: id,
    })
    await processarEnviosPendentes()
    expect(recebidos()).toEqual(emails('contador', 'assistente'))
    expect(await enviosDe(id)).toHaveLength(2)
  })

  it('duas execuções simultâneas reservam envios diferentes', async () => {
    respostas.push({ sucesso: false, motivo: 'configuracao' })
    const id = await publicar()
    await db
      .update(notificacaoEnvios)
      .set({ status: 'pendente', proximaTentativaEm: new Date(0), ultimaTentativaEm: null })
      .where(eq(notificacaoEnvios.recursoId, id))
    const limites = { diario: 50, mensal: 1500 }
    const reservas = await Promise.all([
      reservarProximoEnvio('email', limites),
      reservarProximoEnvio('email', limites),
      reservarProximoEnvio('email', limites),
    ])
    const ids = reservas.flatMap((r) => (r.tipo === 'envio' ? [r.envio.id] : []))
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('falha temporária não atrapalha a publicação e é refeita', async () => {
    respostas.push({ sucesso: false, motivo: 'provedor_indisponivel' })
    const id = await publicar()
    expect(recebidos()).toEqual(emails('contador', 'assistente'))
    const envios = await enviosDe(id)
    expect(envios.map(({ status }) => status)).toEqual(['enviado', 'enviado'])
    expect(envios.map(({ tentativas }) => tentativas).sort()).toEqual([1, 2])
  })

  it('execução interrompida no meio é retomada; fora da janela segura, não arrisca repetir', async () => {
    respostas.push({ sucesso: false, motivo: 'configuracao' })
    const id = await publicar()
    const [primeiro, segundo] = await enviosDe(id)
    const horasAtras = (h: number) => new Date(Date.now() - h * 3600_000)
    await db
      .update(notificacaoEnvios)
      .set({ status: 'enviando', primeiraTentativaEm: horasAtras(1), ultimaTentativaEm: horasAtras(1) })
      .where(eq(notificacaoEnvios.id, primeiro.id))
    await db
      .update(notificacaoEnvios)
      .set({ status: 'enviando', primeiraTentativaEm: horasAtras(25), ultimaTentativaEm: horasAtras(25) })
      .where(eq(notificacaoEnvios.id, segundo.id))
    await processarEnviosPendentes()

    const depois = new Map((await enviosDe(id)).map((envio) => [envio.id, envio]))
    expect(depois.get(primeiro.id)?.status).toBe('enviado')
    expect(depois.get(segundo.id)).toMatchObject({ status: 'falhou', motivo: 'resultado_incerto' })
    expect(caixa).toHaveLength(1)
  })

  it('para no teto e quando o provedor acusa a cota, sem perder a fila', async () => {
    vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', '1')
    const id = await publicar()
    expect(caixa).toHaveLength(1)
    expect((await enviosDe(id)).map(({ status }) => status).sort()).toEqual(['enviado', 'pendente'])

    vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', '50')
    respostas.push({ sucesso: false, motivo: 'cota_diaria' })
    await processarEnviosPendentes()
    // Já houve recusa hoje: a próxima execução nem chama o provedor.
    expect((await processarEnviosPendentes()).enviados).toBe(0)
    expect(caixa).toHaveLength(1)

    // No dia seguinte (UTC), o que ficou volta a sair.
    const amanha = new Date(Date.now() + 24 * 3600_000)
    expect((await reservarProximoEnvio('email', { diario: 50, mensal: 1500 }, 1, amanha)).tipo).toBe('envio')
  })
})

describe('rodízio e cota com a cópia oculta', () => {
  it('com teto, a vez passa para quem recebeu menos', async () => {
    for (let dia = 1; dia <= 4; dia += 1) {
      vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', String(dia))
      await publicar()
    }
    // Quatro vagas, dois profissionais: duas para cada, em qualquer ordem.
    const total = (chave: Chave) => recebidos().filter((email) => email === contas[chave].email).length
    expect([total('contador'), total('assistente')]).toEqual([2, 2])
  })

  it('quem já recebeu espera, mesmo com um aviso mais antigo na fila', async () => {
    const minutosAtras = (min: number) => new Date(Date.now() - min * 60_000)
    const linha = (chave: Chave, createdAt: Date) => ({
      destinatarioId: contas[chave].id,
      evento: 'nova_oportunidade',
      canal: 'email',
      recursoId: crypto.randomUUID(),
      proximaTentativaEm: createdAt,
      createdAt,
    })
    await db.insert(notificacaoEnvios).values([
      { ...linha('contador', minutosAtras(90)), status: 'enviado', enviadoEm: minutosAtras(60) },
      linha('contador', minutosAtras(30)),
      linha('assistente', minutosAtras(5)),
    ])
    const reserva = await reservarProximoEnvio('email', { diario: 50, mensal: 1500 })
    expect(reserva.tipo === 'envio' && reserva.envio.destinatarioId).toBe(contas.assistente.id)
  })

  it('a cópia consome a cota em dobro e o teto nunca é ultrapassado', async () => {
    vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ENDERECO', 'acompanha@exemplo.com')
    vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', '3')
    const id = await publicar()
    // 2 mensagens cabem; o segundo aviso levaria a 4.
    expect(caixa).toHaveLength(1)
    expect((await enviosDe(id)).find(({ status }) => status === 'enviado')?.mensagens).toBe(2)
  })

  it('liga com o endereço, desliga por variável e ignora endereço inválido', () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const copia = () => configuracaoEmailAvisos()?.copiaOculta
    vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ENDERECO', '')
    expect(copia()).toBeNull()
    vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ENDERECO', 'acompanha@exemplo.com')
    expect(copia()).toBe('acompanha@exemplo.com')
    vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ATIVA', 'false')
    expect(copia()).toBeNull()
    vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ATIVA', 'true')
    vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ENDERECO', 'sem-arroba')
    expect(copia()).toBeNull()
    erro.mockRestore()
  })
})

describe('entrega ao destinatário original', () => {
  const CHAVE = randomBytes(24)
  const avisar = (type: string, envioId: string, to: string[], assinatura?: string) => {
    const corpo = JSON.stringify({
      type,
      created_at: new Date().toISOString(),
      data: { email_id: 'msg', to, tags: { aviso_envio: envioId } },
    })
    const instante = String(Math.floor(Date.now() / 1000))
    const assinado = createHmac('sha256', CHAVE).update(`msg_1.${instante}.${corpo}`).digest('base64')
    return receberEntrega(
      new Request('http://localhost:5173/api/notificacoes/entrega', {
        method: 'POST',
        body: corpo,
        headers: { 'svix-id': 'msg_1', 'svix-timestamp': instante, 'svix-signature': assinatura ?? `v1,${assinado}` },
      }),
    )
  }
  async function enviado() {
    vi.stubEnv('RESEND_WEBHOOK_SECRET', `whsec_${CHAVE.toString('base64')}`)
    const id = await publicar()
    const envio = (await enviosDe(id)).find(({ destinatarioId }) => destinatarioId === contas.contador.id)!
    const ler = async () => (await db.select().from(notificacaoEnvios).where(eq(notificacaoEnvios.id, envio.id)))[0]
    return { envio, ler }
  }

  it('aceito, atrasado, entregue e devolvido são distintos, mesmo fora de ordem', async () => {
    const { envio, ler } = await enviado()
    expect(await ler()).toMatchObject({ status: 'enviado', entrega: null })
    const para = [contas.contador.email]
    await avisar('email.delivery_delayed', envio.id, para)
    expect((await ler()).entrega).toBe('atrasada')
    await avisar('email.delivered', envio.id, para)
    await avisar('email.delivery_delayed', envio.id, para)
    expect(await ler()).toMatchObject({ status: 'enviado', entrega: 'entregue' })
    expect((await ler()).entregaEm).toBeInstanceOf(Date)
    await avisar('email.bounced', envio.id, para)
    expect((await ler()).entrega).toBe('devolvida')
  })

  it('o endereço usado fica gravado, e a entrega vale mesmo que o cadastro mude', async () => {
    const { envio, ler } = await enviado()
    const original = contas.contador.email
    expect(envio.destino).toBe(original)
    await db.update(usuarios).set({ email: `novo-${original}` }).where(eq(usuarios.id, contas.contador.id))
    try {
      await avisar('email.delivered', envio.id, [`novo-${original}`])
      expect((await ler()).entrega).toBeNull()
      await avisar('email.delivered', envio.id, [original])
      expect(await ler()).toMatchObject({ entrega: 'entregue', destino: original })
    } finally {
      await db.update(usuarios).set({ email: original }).where(eq(usuarios.id, contas.contador.id))
    }
  })

  it('repetição já aceita pelo provedor mantém o destino da primeira tentativa', async () => {
    const { envio, ler } = await enviado()
    await registrarDestino(envio.id, 'outro@exemplo.com')
    await registrarEnviado(envio.id, null, 'outro@exemplo.com')
    expect((await ler()).destino).toBe(contas.contador.email)
    await registrarEnviado(envio.id, 'msg-2', 'outro@exemplo.com')
    expect((await ler()).destino).toBe('outro@exemplo.com')
  })

  it('aviso sobre a cópia, outro evento ou outro e-mail da conta não altera nada', async () => {
    const { envio, ler } = await enviado()
    expect((await avisar('email.delivered', envio.id, ['acompanha@exemplo.com'])).status).toBe(200)
    await avisar('email.bounced', envio.id, ['acompanha@exemplo.com'])
    await avisar('email.opened', envio.id, [contas.contador.email])
    await avisar('email.delivered', 'sem-marca', [contas.contador.email])
    expect((await ler()).entrega).toBeNull()
  })

  it('assinatura errada é recusada; sem chave configurada, a rota não existe', async () => {
    const { envio, ler } = await enviado()
    const falsa = `v1,${randomBytes(32).toString('base64')}`
    expect((await avisar('email.delivered', envio.id, [contas.contador.email], falsa)).status).toBe(401)
    vi.stubEnv('RESEND_WEBHOOK_SECRET', '')
    expect((await avisar('email.delivered', envio.id, [contas.contador.email])).status).toBe(404)
    expect((await ler()).entrega).toBeNull()
  })
})

describe('reconferência no momento do envio', () => {
  async function pendente() {
    vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', '0')
    const id = await publicar()
    vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', '50')
    return id
  }

  it('oportunidade encerrada ou vencida não gera e-mail', async () => {
    for (const mudanca of [{ status: 'cancelada' }, { expiraEm: new Date(Date.now() - 1000) }]) {
      const id = await pendente()
      await db.update(oportunidades).set(mudanca).where(eq(oportunidades.id, id))
      await processarEnviosPendentes()
      expect((await enviosDe(id)).map(({ status }) => status)).toEqual(['cancelado', 'cancelado'])
    }
    expect(caixa).toHaveLength(0)
  })

  it('quem cancelou, perdeu a habilitação ou já respondeu depois da publicação não recebe', async () => {
    const id = await pendente()
    entrarComo(contas.contador.token)
    await salvarAvisosDeOportunidade({ ativo: false })
    entrarComo(contas.assistente.token)
    const proposta = await enviarProposta({
      oportunidadeId: id,
      mensagem: 'Posso ajudar com a organização mensal dos documentos.',
      valor: '',
      prazoEstimadoDias: '',
      validade: '',
    })
    expect(proposta.sucesso, proposta.mensagem).toBe(true)
    await processarEnviosPendentes()
    expect(caixa).toHaveLength(0)

    const outra = await pendente()
    await db
      .update(perfisProfissionais)
      .set({ statusAnalise: 'recusado' })
      .where(eq(perfisProfissionais.usuarioId, contas.assistente.id))
    await processarEnviosPendentes()
    expect((await enviosDe(outra)).map(({ status }) => status)).toEqual(['cancelado'])
    expect(caixa).toHaveLength(0)
  })
})

describe('cancelamento e reativação', () => {
  const tokenDe = async (chave: Chave) => {
    const id = await publicar()
    const envio = (await enviosDe(id)).find(({ destinatarioId }) => destinatarioId === contas[chave].id)!
    sairDaSessao()
    return criarTokenCancelamento(envio.id, SEGREDO)
  }
  const url = (token: string) =>
    new NextRequest(`http://localhost:5173/api/notificacoes/cancelar?token=${encodeURIComponent(token)}`)

  it('o botão da página cancela sem login, só para aquela pessoa e auditado', async () => {
    const token = await tokenDe('contador')
    expect(await confirmarCancelamentoDeAvisos(token)).toEqual({ sucesso: true })
    // Repetir é inofensivo e não duplica o registro.
    expect(await confirmarCancelamentoDeAvisos(token)).toEqual({ sucesso: true })

    expect(await preferenciasDe('contador')).toMatchObject([
      { evento: 'nova_oportunidade', canal: 'email', ativo: false, origem: 'link_email' },
    ])
    expect(await preferenciasDe('assistente')).toHaveLength(0)
    const auditoria = await db
      .select()
      .from(eventosAuditoria)
      .where(
        and(
          eq(eventosAuditoria.usuarioId, contas.contador.id),
          eq(eventosAuditoria.acao, 'preferencia_notificacao_alterada'),
        ),
      )
    expect(auditoria).toHaveLength(1)

    caixa.length = 0
    await publicar()
    expect(recebidos()).toEqual(emails('assistente'))
  })

  it('abrir o link não cancela: verificador automático só chega à pergunta', async () => {
    const token = await tokenDe('contador')
    const resposta = abrirCancelar(url(token))
    expect(resposta.status).toBe(303)
    expect(new URL(resposta.headers.get('location')!).pathname).toBe('/cancelar-avisos')
    expect(await preferenciasDe('contador')).toHaveLength(0)
  })

  it('o cancelamento em um clique do provedor de e-mail funciona por POST', async () => {
    const token = await tokenDe('contador')
    expect((await cancelarUmClique(url(token))).status).toBe(200)
    expect(await preferenciasDe('contador')).toMatchObject([{ ativo: false, origem: 'provedor_email' }])
    expect((await cancelarUmClique(url('invalido'))).status).toBe(400)
  })

  it('token adulterado, de outro segredo ou de outro formato é recusado', async () => {
    const token = await tokenDe('contador')
    const [id, assinatura] = token.split('.')
    const outroId = crypto.randomUUID()
    for (const falso of [`${outroId}.${assinatura}`, id, `${token}x`, criarTokenCancelamento(id, 'z'.repeat(32)), null, {}])
      expect(await confirmarCancelamentoDeAvisos(falso)).toEqual({ sucesso: false })
    expect(lerTokenCancelamento(token, SEGREDO)).toBe(id)
    expect(token).not.toContain('contador')
    expect(await preferenciasDe('contador')).toHaveLength(0)
  })

  it('a pessoa reativa em Meu Perfil e volta a receber', async () => {
    await confirmarCancelamentoDeAvisos(await tokenDe('contador'))
    entrarComo(contas.contador.token)
    expect(await obterAvisosDeOportunidade()).toEqual({ ativo: false, emailConfirmado: contas.contador.email })
    expect((await salvarAvisosDeOportunidade({ ativo: true })).sucesso).toBe(true)
    caixa.length = 0
    await publicar()
    expect(recebidos()).toEqual(emails('contador', 'assistente'))
  })

  it('cliente e visitante não têm esta preferência', async () => {
    entrarComo(contas.cliente.token)
    expect(await obterAvisosDeOportunidade()).toBeNull()
    expect((await salvarAvisosDeOportunidade({ ativo: false })).sucesso).toBe(false)
    sairDaSessao()
    expect((await salvarAvisosDeOportunidade({ ativo: false })).sucesso).toBe(false)
  })
})

describe('link direto', () => {
  it('diz a situação certa para cada pessoa, sem vazar a existência do pedido', async () => {
    const id = await publicar()
    const privada = await publicar({ destinatarioId: contas.contador.id })
    sairDaSessao()
    expect(await situacaoAoAbrirOportunidade(id)).toBe('precisa_entrar')
    entrarComo(contas.contador.token)
    expect(await situacaoAoAbrirOportunidade(id)).toBe('disponivel')
    expect(await situacaoAoAbrirOportunidade(privada)).toBe('disponivel')
    entrarComo(contas.advogado.token)
    expect(await situacaoAoAbrirOportunidade(id)).toBe('sem_acesso')
    expect(await situacaoAoAbrirOportunidade(privada)).toBe('sem_acesso')
    expect(await situacaoAoAbrirOportunidade(crypto.randomUUID())).toBe('sem_acesso')
    expect(await situacaoAoAbrirOportunidade('x')).toBe('sem_acesso')

    await db.update(oportunidades).set({ status: 'cancelada' }).where(inArray(oportunidades.id, [id, privada]))
    entrarComo(contas.contador.token)
    expect(await situacaoAoAbrirOportunidade(id)).toBe('encerrada')
    entrarComo(contas.advogado.token)
    expect(await situacaoAoAbrirOportunidade(privada)).toBe('sem_acesso')
  })

  it('a oportunidade do link aparece mesmo além do limite da lista', async () => {
    vi.stubEnv('NOTIFICACOES_EMAIL_MODO', '')
    const antiga = await publicar()
    const [modelo] = await db.select().from(oportunidades).where(eq(oportunidades.id, antiga))
    await db.insert(oportunidades).values(
      Array.from({ length: 31 }, (_, i) => ({
        ...modelo,
        id: crypto.randomUUID(),
        createdAt: new Date(Date.now() + 1000 * (i + 1)),
      })),
    )
    entrarComo(contas.contador.token)
    const ids = async (destacada?: unknown) =>
      (await carregarOportunidadesDisponiveis(destacada)).dados?.lista.map((item) => item.id) ?? []
    expect(await ids()).not.toContain(antiga)
    expect((await ids(antiga))[0]).toBe(antiga)
    expect(await ids("' or 1=1")).toHaveLength(30)
  })

  it('sem sessão, o endereço do painel leva à página que preserva o destino', async () => {
    const id = crypto.randomUUID()
    const ir = async (query: string) => {
      const resposta = await proxy(new NextRequest(`http://localhost:5173/admin${query}`))
      return new URL(resposta.headers.get('location')!)
    }
    expect((await ir(`?pagina=oportunidades&oportunidade=${id}`)).pathname).toBe(`/oportunidade/${id}`)
    expect((await ir('?oportunidade=//evil.com')).pathname).toBe('/')
  })
})
