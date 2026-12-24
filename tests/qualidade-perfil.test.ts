import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/db/connection'
import { consultoriaConfiguracoes, consultoriaDisponibilidades, perfisProfissionais, servicos } from '@/db/schema'
import { avaliarQualidadePerfil, contarCaracteresValidos, estagioDaNota } from '@/features/perfis/lib/qualidade-perfil'
import { obterMinhaQualidadePerfil } from '@/features/perfis/queries/minha-qualidade-perfil'
import { obterSituacaoVitrineDoPerfil } from '@/features/perfis/queries/situacao-vitrine'
import type { CriterioQualidade, DadosQualidadePerfil, QualidadePerfil } from '@/features/perfis/types/qualidade-perfil'
import { pesquisarProfissionaisReais } from '@/features/profissionais/queries/pesquisar-profissionais'
import { obterSeoDoPerfil } from '@/features/seo/queries/perfil-publico'
import { obterIdentidadePublica } from '@/features/servicos/queries/identidade-publica'
import { salvarVitrineProfissional } from '@/features/usuarios/actions/salvar-vitrine-profissional'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { comSessao } from './setup/sessao'

const FOTO = 'https://imagens.teste/foto.webp'
/** Texto variado com exatamente `n` caracteres, sem espaço nas pontas nem repetição. */
const texto = (n: number) => 'Atendo pequenas empresas. '.repeat(40).slice(0, n).replace(/ $/, 'x')

/** Contador com agenda: os oito critérios se aplicam. */
const COMPLETO: DadosQualidadePerfil = {
  nome: 'Marina Duarte', tipoPrestador: 'profissional', tipoProfissional: 'contabilidade', cidade: 'Belo Horizonte', estado: 'MG',
  numeroRegistro: 'CRC-MG 123456', especialidades: ['RH'], formacao: 'Ciências Contábeis', avatarUrl: FOTO, fotoDestaqueUrl: null,
  sobreTexto: texto(200), vitrinePublica: false, temServicoPublicado: true, temServicoPorHora: true, temAgendaCriada: true, temAgendaDisponivel: true,
}
const SEM_AGENDA = { temServicoPorHora: false, temAgendaCriada: false, temAgendaDisponivel: false }
const VAZIO: Partial<DadosQualidadePerfil> = {
  nome: '', cidade: '', estado: '', numeroRegistro: null, especialidades: [], formacao: null, avatarUrl: null, sobreTexto: null,
  temServicoPublicado: false, temAgendaDisponivel: false,
}
const TIPOS: [string, Partial<DadosQualidadePerfil>, CriterioQualidade[]][] = [
  ['contador', {}, ['identificacao', 'registro', 'especialidades', 'formacao', 'foto', 'sobre', 'servicos']],
  ['advogado', { tipoProfissional: 'advocacia' }, ['identificacao', 'registro', 'especialidades', 'formacao', 'foto', 'sobre', 'servicos']],
  ['especialista fiscal', { tipoProfissional: 'especialista_fiscal', numeroRegistro: null }, ['identificacao', 'especialidades', 'formacao', 'foto', 'sobre', 'servicos']],
  ['colaborador na vitrine', { tipoPrestador: 'colaborador', tipoProfissional: 'colaborador', numeroRegistro: null, vitrinePublica: true, temServicoPublicado: false }, ['identificacao', 'especialidades', 'formacao', 'foto', 'sobre']],
  ['colaborador interno', { tipoPrestador: 'colaborador', tipoProfissional: 'colaborador', numeroRegistro: null, sobreTexto: null, temServicoPublicado: false }, ['identificacao', 'especialidades', 'formacao', 'foto']],
]

const avaliar = (extra: Partial<DadosQualidadePerfil> = {}) => avaliarQualidadePerfil({ ...COMPLETO, ...extra })
const pendentes = (q: QualidadePerfil) => q.criterios.filter(({ atendido }) => !atendido).map(({ chave }) => chave)
const pontosDe = (q: QualidadePerfil) => Object.fromEntries(q.criterios.map(({ chave, pontos }) => [chave, pontos]))

describe('tabela de pontuação', () => {
  it('é a aprovada, e soma 10', () => {
    expect(pontosDe(avaliar())).toEqual({
      identificacao: 1, registro: 1, especialidades: 1, formacao: 1, foto: 1.5, sobre: 2, servicos: 1.5, agenda: 1,
    })
    expect(avaliar()).toMatchObject({ nota: 10, pontosRestantes: 0, estagio: 'completo' })
  })

  it.each<[CriterioQualidade, Partial<DadosQualidadePerfil>, number]>([
    ['identificacao', { nome: ' ' }, 9],
    ['identificacao', { cidade: '' }, 9],
    ['identificacao', { estado: '' }, 9],
    ['identificacao', { tipoProfissional: '', numeroRegistro: null }, 8.9],
    ['registro', { numeroRegistro: null }, 9],
    ['registro', { numeroRegistro: 'CRC' }, 9],
    ['especialidades', { especialidades: [] }, 9],
    ['especialidades', { especialidades: ['  ', '-', 'aaaa'] }, 9],
    ['formacao', { formacao: null }, 9],
    ['formacao', { formacao: '....' }, 9],
    ['foto', { avatarUrl: null }, 8.5],
    ['sobre', { sobreTexto: null }, 8],
    ['servicos', { temServicoPublicado: false }, 8.5],
    ['agenda', { temAgendaDisponivel: false }, 9],
  ])('só %s pendente (%o) → %d', (chave, extra, nota) => {
    const resultado = avaliar(extra)
    expect(pendentes(resultado)).toEqual([chave])
    expect(resultado.nota).toBe(nota)
  })

  it('perfil sem nenhuma informação fica em 0', () => {
    expect(avaliar({ ...VAZIO, tipoProfissional: 'contabilidade' })).toMatchObject({ nota: 0, pontosRestantes: 10, estagio: 'comeco' })
  })
})

describe('foto', () => {
  it.each<[string, Partial<DadosQualidadePerfil>, boolean]>([
    ['avatar', { avatarUrl: FOTO }, true],
    ['só a foto de destaque', { avatarUrl: null, fotoDestaqueUrl: FOTO }, true],
    ['sem foto: a tela desenha as iniciais', { avatarUrl: null }, false],
    ['iniciais gravadas como texto', { avatarUrl: 'MD' }, false],
    ['texto vazio', { avatarUrl: '  ' }, false],
    ['endereço inseguro', { avatarUrl: 'http://sem-https.teste/a.png' }, false],
    ['imagem embutida', { avatarUrl: 'data:image/svg+xml,<svg/>' }, false],
  ])('%s', (_, extra, atendido) => expect(pendentes(avaliar(extra)).includes('foto')).toBe(!atendido))
})

describe('Sobre mim', () => {
  it.each([[0, false], [1, false], [79, false], [80, true], [81, true], [500, true]])('%d caracteres', (tamanho, pontua) => {
    expect(texto(tamanho)).toHaveLength(tamanho)
    expect(contarCaracteresValidos(texto(tamanho))).toBe(tamanho)
    expect(avaliar({ sobreTexto: texto(tamanho) }).nota).toBe(pontua ? 10 : 8)
  })

  it.each([
    ['espaços', ' '.repeat(300)],
    ['uma letra repetida', 'a'.repeat(300)],
    ['pontuação repetida', '.'.repeat(300)],
    ['caracteres invisíveis', '\u200b'.repeat(300)],
    ['texto curto esticado com espaços', `Atendo${' '.repeat(200)}empresas`],
    ['texto curto esticado com quebras', `Atendo${'\n'.repeat(200)}empresas`],
  ])('%s não chegam ao mínimo', (_, valor) => expect(pendentes(avaliar({ sobreTexto: valor }))).toEqual(['sobre']))

  it('repetições normais da língua continuam contando', () => {
    expect(contarCaracteresValidos('carro, pessoa, voo, www e R$ 1000')).toBe('carro, pessoa, voo, www e R$ 1000'.length)
  })
})

describe('critérios aplicáveis', () => {
  it.each(TIPOS)('%s: só o que se aplica, e alcança 10', (_, extra, esperados) => {
    for (const agenda of [SEM_AGENDA, {}]) {
      const resultado = avaliar({ ...extra, ...agenda })
      expect(resultado.criterios.map(({ chave }) => chave)).toEqual(agenda === SEM_AGENDA ? esperados : [...esperados, 'agenda'])
      expect(resultado).toMatchObject({ nota: 10, pontosRestantes: 0, estagio: 'completo' })
    }
  })

  it('agenda só conta para quem a usa', () => {
    const chaves = (extra: Partial<DadosQualidadePerfil>) => avaliar({ ...SEM_AGENDA, ...extra }).criterios.map(({ chave }) => chave)
    expect(chaves({})).not.toContain('agenda')
    expect(chaves({ temServicoPorHora: true })).toContain('agenda')
    expect(chaves({ temAgendaCriada: true })).toContain('agenda')
  })
})

describe('precisão', () => {
  it('sem agenda, reparte os 10 pontos na proporção dos pesos', () => {
    expect(pontosDe(avaliar(SEM_AGENDA))).toEqual({
      identificacao: 1.1, registro: 1.1, especialidades: 1.1, formacao: 1.1, foto: 1.7, sobre: 2.2, servicos: 1.7,
    })
  })

  it('em toda combinação, nota, restantes e pendências fecham', () => {
    const faltas = Object.entries(VAZIO)
    const decimos = (n: number) => Math.round(n * 10)
    for (const [, extra] of TIPOS)
      for (const agenda of [SEM_AGENDA, {}])
        for (let mascara = 0; mascara < 2 ** faltas.length; mascara++) {
          const removidos = Object.fromEntries(faltas.filter((_, i) => mascara & (1 << i)))
          const q = avaliar({ ...extra, ...agenda, ...removidos })
          const soma = (atendido: boolean) => q.criterios.filter((c) => c.atendido === atendido).reduce((s, c) => s + decimos(c.pontos), 0)
          // Uma casa decimal exata, sem resíduo de ponto flutuante.
          const exata = q.nota === decimos(q.nota) / 10 && q.pontosRestantes === decimos(q.pontosRestantes) / 10
          const fecha = soma(true) === decimos(q.nota) && soma(false) === decimos(q.pontosRestantes) && soma(true) + soma(false) === 100
          const dezSoCompleto = (q.nota === 10) === (pendentes(q).length === 0)
          if (!exata || !fecha || !dezSoCompleto) expect.fail(JSON.stringify(q))
        }
  })

  it('concluir um item soma exatamente o valor anunciado', () => {
    const antes = avaliar({ ...SEM_AGENDA, avatarUrl: null, sobreTexto: null })
    const depois = avaliar({ ...SEM_AGENDA, sobreTexto: null })
    expect(antes).toMatchObject({ nota: 6.1, pontosRestantes: 3.9 })
    expect(depois.nota).toBe(7.8)
    expect(pontosDe(antes).foto).toBe(1.7)
  })
})

it.each([
  [0, 'comeco'], [49, 'comeco'], [50, 'ganhando_forca'], [79, 'ganhando_forca'],
  [80, 'quase_la'], [99, 'quase_la'], [100, 'completo'],
] as const)('estágio em %d décimos: %s', (decimos, estagio) => expect(estagioDaNota(decimos)).toBe(estagio))

describe('consulta privada', () => {
  const SUFIXO = '@qualidade-perfil.teste'
  let contas: Record<'dono' | 'outro' | 'colaborador' | 'emAnalise' | 'cliente' | 'gestor', ContaDeTeste>

  const minha = (conta: ContaDeTeste) => comSessao(conta.token, () => obterMinhaQualidadePerfil())
  const gravar = (conta: ContaDeTeste, valores: Partial<typeof perfisProfissionais.$inferInsert>) =>
    db.update(perfisProfissionais).set(valores).where(eq(perfisProfissionais.usuarioId, conta.id))
  const salvar = (extra: Record<string, unknown>) =>
    comSessao(contas.dono.token, () => salvarVitrineProfissional({
      apresentacao: '', especialidades: ['Tributário'], formacao: 'Ciências Contábeis', sobreTexto: texto(80), ...extra,
    }))

  beforeAll(async () => {
    contas = await criarContas(SUFIXO, {
      dono: { perfil: 'profissional', prestador: 'profissional' },
      outro: { perfil: 'profissional', prestador: 'profissional' },
      colaborador: { perfil: 'colaborador', prestador: 'colaborador' },
      emAnalise: { perfil: 'profissional', prestador: 'profissional' },
      cliente: { perfil: 'cliente' },
      gestor: { perfil: 'gestor_vincis' },
    }, '119482')
    await gravar(contas.colaborador, { tipoProfissional: 'colaborador' })
    await gravar(contas.emAnalise, { statusAnalise: 'aguardando_analise' })
  }, 120_000)

  afterAll(() => limparContas(SUFIXO))

  it('não aceita identificador e responde só a prestador habilitado', async () => {
    expect(obterMinhaQualidadePerfil).toHaveLength(0)
    expect(await comSessao(null, () => obterMinhaQualidadePerfil())).toBeNull()
    expect(await comSessao('token-invalido', () => obterMinhaQualidadePerfil())).toBeNull()
    for (const conta of [contas.cliente, contas.gestor, contas.emAnalise]) expect(await minha(conta)).toBeNull()
    expect((await minha(contas.dono))?.nota).toBe(1.1)
    expect(pendentes((await minha(contas.colaborador))!)).toEqual(['especialidades', 'formacao', 'foto'])
  })

  it('acompanha o que o dono salva e remove, sem criar exigência para salvar', async () => {
    expect((await salvar({})).sucesso).toBe(true)
    expect((await minha(contas.dono))?.nota).toBe(5.5)

    expect((await salvar({ sobreTexto: texto(79) })).sucesso).toBe(true)
    expect(pendentes((await minha(contas.dono))!)).toContain('sobre')

    expect((await salvar({ sobreTexto: '', formacao: '', especialidades: [] })).sucesso).toBe(true)
    expect((await minha(contas.dono))?.nota).toBe(1.1)
  })

  it('a descrição profissional não muda nada', async () => {
    const antes = await minha(contas.dono)
    expect((await salvar({ apresentacao: texto(150), sobreTexto: '', formacao: '', especialidades: [] })).sucesso).toBe(true)
    expect(await minha(contas.dono)).toEqual(antes)
  })

  it('serviço conta quando ativo e público; por hora traz a agenda', async () => {
    const [servico] = await db.insert(servicos).values({
      prestadorId: contas.dono.id, nome: 'Consultoria', descricaoCurta: 'Uma hora de orientação.', modeloPreco: 'por_hora', valorCentavos: 18000, ativo: false,
    }).returning({ id: servicos.id })
    const ajustar = (valores: Partial<typeof servicos.$inferInsert>) => db.update(servicos).set(valores).where(eq(servicos.id, servico.id))

    expect(pendentes((await minha(contas.dono))!)).toContain('servicos')
    await ajustar({ ativo: true, publico: false })
    expect(pendentes((await minha(contas.dono))!)).toContain('servicos')
    await ajustar({ publico: true })
    const publicado = pendentes((await minha(contas.dono))!)
    expect(publicado).not.toContain('servicos')
    expect(publicado).toContain('agenda')
  })

  it('agenda conta quando ligada e com horário ativo', async () => {
    const [agenda] = await db.insert(consultoriaConfiguracoes).values({
      prestadorId: contas.dono.id, titulo: 'Consultoria', descricaoCurta: 'Orientação.', valorCentavos: 18000, duracaoMinutos: 60,
    }).returning({ id: consultoriaConfiguracoes.id })
    const agendaPendente = async () => pendentes((await minha(contas.dono))!).includes('agenda')

    expect(await agendaPendente()).toBe(true)
    await db.insert(consultoriaDisponibilidades).values([
      { configuracaoId: agenda.id, diaSemana: 1, horaInicio: '09:00', horaFim: '12:00', ativo: false },
      { configuracaoId: agenda.id, diaSemana: 2, horaInicio: '09:00', horaFim: '12:00' },
    ])
    expect(await agendaPendente()).toBe(false)
    await db.update(consultoriaConfiguracoes).set({ ativa: false }).where(eq(consultoriaConfiguracoes.id, agenda.id))
    expect(await agendaPendente()).toBe(true)
  })

  it('isola profissionais, inclusive em consultas simultâneas', async () => {
    await gravar(contas.dono, { avatarUrl: FOTO })
    const sozinho = await minha(contas.dono)
    const respostas = await Promise.all([contas.dono, contas.outro, contas.dono, contas.outro].map(minha))
    expect(respostas[0]).toEqual(sozinho)
    expect(respostas[2]).toEqual(sozinho)
    // Nada do que o dono preencheu nos testes acima vaza para o outro.
    for (const q of [respostas[1], respostas[3]]) expect(q?.nota).toBe(1.1)
  })

  it('nota baixa não tira ninguém da vitrine', async () => {
    expect((await minha(contas.outro))?.nota).toBe(1.1)
    expect((await obterSituacaoVitrineDoPerfil(contas.outro.id))?.naVitrine).toBe(true)
    expect((await pesquisarProfissionaisReais({ tipoPrestador: 'publico', busca: 'Teste outro' })).total).toBe(1)
  })

  it('nenhuma resposta pública carrega a nota', async () => {
    const respostas = JSON.stringify([
      await pesquisarProfissionaisReais({ tipoPrestador: 'publico', busca: 'Teste dono' }),
      await obterIdentidadePublica(contas.dono.id),
      await obterSeoDoPerfil(contas.dono.id),
    ])
    expect(respostas).toContain('Teste dono')
    expect(respostas).not.toMatch(/qualidade|pontosRestantes|estagio|criterios|"nota"/i)
  })

  it('nenhum módulo público, rota de API ou action importa a nota', () => {
    const src = path.resolve(process.cwd(), 'src')
    const proibido = /^(app\/api|features\/(home|profissionais|servicos|seo|conhecimento|avaliacoes)|features\/perfis\/components\/(PaginaPerfilPublico|PerfilProfissionalV2))/
    const infratores = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .map((arquivo) => arquivo.replaceAll('\\', '/'))
      .filter((arquivo) => /\.tsx?$/.test(arquivo))
      .filter((arquivo) => {
        const conteudo = readFileSync(path.join(src, arquivo), 'utf8')
        if (!conteudo.includes('qualidade-perfil')) return false
        return proibido.test(arquivo) || /^\s*['"]use server['"]/m.test(conteudo)
      })
    expect(infratores).toEqual([])
  })
})
