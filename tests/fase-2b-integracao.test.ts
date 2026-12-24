import { count, eq, inArray } from 'drizzle-orm'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/connection'
import {
  atendimentoManifestacoes, atendimentos, cobrancasPix, configuracoesPlataforma, contratacoesServico, notificacoes, perfisProfissionais, servicos,
} from '@/db/schema'
import { buscarHorariosDaData } from '@/features/consultorias/actions/agenda'
import { salvarConsultoria, salvarDisponibilidades } from '@/features/consultorias/actions/consultoria'
import { obterAgendaDoPerfilPublico } from '@/features/consultorias/queries/agenda-publica'
import { obterMinhasCondicoesOportunidades } from '@/features/perfis/queries/condicoes-oportunidades'
import { obterMinhaQualidadePerfil } from '@/features/perfis/queries/minha-qualidade-perfil'
import { pesquisarProfissionaisReais } from '@/features/profissionais/queries/pesquisar-profissionais'
import { obterSeoDoPerfil } from '@/features/seo/queries/perfil-publico'
import { alternarServicoAtivo, atualizarServico, criarServico, listarMeusServicos } from '@/features/servicos/actions/catalogo'
import { contratarServicoGratuito, iniciarPagamentoDoServico, prepararContratacaoDoServico } from '@/features/servicos/actions/contratar'
import { CHAVE_COMISSAO_SERVICOS_AVULSOS } from '@/features/servicos/constants/comissao'
import { listarServicosPublicos } from '@/features/servicos/queries/vitrine-publica'
import { contratarServico } from './setup/contratar-servico'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { efiDeTeste } from './setup/efi-de-teste'
import { entrarComo, sairDaSessao } from './setup/sessao'

vi.mock('@/features/usuarios/lib/comprovante-profissional', () => ({ enviarComprovantePrivado: vi.fn(), removerComprovantePrivado: vi.fn() }))
const { salvarPerfilProfissional } = await import('@/features/usuarios/actions/salvar-perfil-profissional')
const { salvarVitrineProfissional } = await import('@/features/usuarios/actions/salvar-vitrine-profissional')

const SUFIXO = '@fase2b.teste'
let c: Record<'contador' | 'advogado' | 'cliente' | 'outro', ContaDeTeste>

const GRATIS = { nome: 'Orientação inicial', descricaoCurta: 'Primeira conversa sobre o seu caso.', modeloPreco: 'fixo' as const, valor: '0,00' }
async function criar(conta: ContaDeTeste, extra: Record<string, unknown> = {}) {
  entrarComo(conta.token)
  const r = await criarServico({ ...GRATIS, ...extra })
  if (!r.sucesso) throw new Error(r.mensagem)
  return r.dados!.id
}
const contratacoesDe = (servicoId: string) => db.select().from(contratacoesServico).where(eq(contratacoesServico.servicoId, servicoId))

async function limpar() {
  sairDaSessao()
  const ids = c ? Object.values(c).map(({ id }) => id) : []
  if (ids.length) await db.delete(notificacoes).where(inArray(notificacoes.destinatarioId, ids))
  await limparContas(SUFIXO)
}

beforeEach(async () => {
  c = await criarContas(SUFIXO, {
    contador: { perfil: 'profissional', prestador: 'profissional' },
    advogado: { perfil: 'profissional', prestador: 'profissional' },
    cliente: { perfil: 'cliente' },
    outro: { perfil: 'cliente' },
  }, '119477')
  await db.update(perfisProfissionais).set({ tipoProfissional: 'advocacia' }).where(eq(perfisProfissionais.usuarioId, c.advogado.id))
}, 60_000)
afterAll(limpar, 60_000)

describe('serviço gratuito', () => {
  it('é contratado sem cobrança, comissão ou Pix, e abre um Atendimento', async () => {
    const id = await criar(c.contador)
    const [{ antes }] = await db.select({ antes: count() }).from(cobrancasPix)
    const emissoes = efiDeTeste.emissoes

    entrarComo(c.cliente.token)
    expect(await prepararContratacaoDoServico({ servicoId: id })).toMatchObject({ situacao: 'pronto', resumo: { valorCentavos: 0 } })
    // Pedir pagamento de um gratuito nunca gera cobrança.
    expect((await iniciarPagamentoDoServico({ servicoId: id })).situacao).toBe('indisponivel')
    const r = await contratarServicoGratuito({ servicoId: id, mensagem: 'Preciso de ajuda.' })
    if (r.situacao !== 'contratado') throw new Error(JSON.stringify(r))

    const [contratacao, ...resto] = await contratacoesDe(id)
    expect(resto).toEqual([])
    expect(contratacao).toMatchObject({
      cobrancaId: null, valorSnapshotCentavos: 0, modeloPrecoSnapshot: 'fixo', status: 'pendente', clienteUsuarioId: c.cliente.id, prestadorId: c.contador.id,
    })
    for (const [coluna, valor] of Object.entries(contratacao)) if (/comissao|profissionalCentavos/i.test(coluna)) expect(valor).toBeNull()
    const [atendimento] = await db.select().from(atendimentos).where(eq(atendimentos.contratacaoId, contratacao.id))
    expect(atendimento.protocolo).toBe(r.protocolo)
    const mensagens = await db.select().from(atendimentoManifestacoes).where(eq(atendimentoManifestacoes.atendimentoId, atendimento.id))
    expect(JSON.stringify(mensagens)).toContain('Preciso de ajuda.')
    const avisos = await db.select().from(notificacoes).where(eq(notificacoes.destinatarioId, c.contador.id))
    const aviso = avisos.find(({ tipo }) => tipo === 'servico_gratuito_solicitado')
    expect(aviso?.titulo).toBe('Serviço gratuito solicitado')
    expect(avisos.some(({ tipo }) => tipo === 'servico_pago')).toBe(false)

    const [{ depois }] = await db.select({ depois: count() }).from(cobrancasPix)
    expect(depois).toBe(antes)
    expect(efiDeTeste.emissoes).toBe(emissoes)
  })

  it('cliques simultâneos criam uma contratação só', async () => {
    const id = await criar(c.contador)
    entrarComo(c.cliente.token)
    const respostas = await Promise.all([1, 2, 3, 4].map(() => contratarServicoGratuito({ servicoId: id })))
    expect(respostas.map(({ situacao }) => situacao).sort()).toEqual(['contratado', 'ja_contratado', 'ja_contratado', 'ja_contratado'])
    expect(await contratacoesDe(id)).toHaveLength(1)
    entrarComo(c.outro.token)
    expect((await contratarServicoGratuito({ servicoId: id })).situacao).toBe('contratado')
  })

  it('recusa sem sessão, próprio dono, serviço pago, sem preço, inativo e não publicado', async () => {
    const id = await criar(c.contador)
    const pago = await criar(c.contador, { nome: 'Serviço pago', valor: '350,00' })
    entrarComo(c.contador.token)
    expect((await contratarServicoGratuito({ servicoId: id })).situacao).toBe('nao_permitido')
    sairDaSessao()
    expect((await contratarServicoGratuito({ servicoId: id })).situacao).toBe('precisa_entrar')
    entrarComo(c.cliente.token)
    expect((await contratarServicoGratuito({ servicoId: pago })).situacao).toBe('indisponivel')
    for (const mudanca of [{ ativo: false }, { ativo: true, publico: false }, { publico: true, valorCentavos: null }]) {
      await db.update(servicos).set(mudanca).where(eq(servicos.id, id))
      expect((await contratarServicoGratuito({ servicoId: id })).situacao).toBe('indisponivel')
    }
    expect(await contratacoesDe(id)).toEqual([])
    expect(await contratacoesDe(pago)).toEqual([])
  })

  it('não depende da comissão configurada; o pago continua dependendo', async () => {
    const id = await criar(c.contador)
    const pago = await criar(c.contador, { nome: 'Serviço pago', valor: '350,00' })
    const [linha] = await db.select().from(configuracoesPlataforma).where(eq(configuracoesPlataforma.chave, CHAVE_COMISSAO_SERVICOS_AVULSOS))
    await db.delete(configuracoesPlataforma).where(eq(configuracoesPlataforma.chave, CHAVE_COMISSAO_SERVICOS_AVULSOS))
    try {
      entrarComo(c.cliente.token)
      expect((await prepararContratacaoDoServico({ servicoId: pago })).situacao).toBe('indisponivel')
      expect((await contratarServicoGratuito({ servicoId: id })).situacao).toBe('contratado')
    } finally {
      await db.insert(configuracoesPlataforma).values(linha)
    }
    // Pago segue pelo Pix, com cobrança e divisão.
    expect((await contratarServico({ servicoId: pago })).sucesso).toBe(true)
    const [contratacao] = await contratacoesDe(pago)
    expect(contratacao.cobrancaId).not.toBeNull()
    expect(contratacao.valorSnapshotCentavos).toBe(35_000)
  })

  it('advogado não cadastra, não edita para zero, não aparece e não é contratado', async () => {
    entrarComo(c.advogado.token)
    expect((await criarServico(GRATIS)).sucesso).toBe(false)
    expect(await listarMeusServicos()).toMatchObject({ permiteGratuito: false })
    const id = await criar(c.advogado, { valor: '200,00' })
    expect((await atualizarServico(id, GRATIS)).sucesso).toBe(false)
    // Nem com o valor zero já gravado por outro caminho.
    await db.update(servicos).set({ valorCentavos: 0 }).where(eq(servicos.id, id))
    expect((await listarServicosPublicos(c.advogado.id, { incluirGratuitos: true }))[0].price).toBe('Consultar honorários')
    const { profissionais } = await pesquisarProfissionaisReais({ porPagina: 30 })
    expect(profissionais.find((p) => p.id === c.advogado.id)?.ofereceGratuito).toBe(false)
    entrarComo(c.cliente.token)
    expect((await contratarServicoGratuito({ servicoId: id })).situacao).toBe('requer_orcamento')
  })

  it('perfil público mostra "Gratuito"; o card acompanha ativação; a consulta padrão (Home) não muda', async () => {
    const id = await criar(c.contador)
    expect(await listarServicosPublicos(c.contador.id)).toEqual([])
    expect(await listarServicosPublicos(c.contador.id, { incluirGratuitos: true })).toMatchObject([{ price: 'Gratuito', gratuito: true, cta: 'Solicitar atendimento' }])
    const oferece = async () => (await pesquisarProfissionaisReais({ porPagina: 30 })).profissionais.find((p) => p.id === c.contador.id)?.ofereceGratuito
    expect(await oferece()).toBe(true)
    entrarComo(c.contador.token)
    await alternarServicoAtivo({ servicoId: id, ativo: false })
    expect(await oferece()).toBe(false)
  })
})

describe('calendário do perfil público', () => {
  it('sem agenda: mês navegável, nenhum dia, nenhum preço', async () => {
    const agenda = await obterAgendaDoPerfilPublico({ prestadorId: c.contador.id, agora: new Date('2026-12-24T01:30:00Z') })
    expect(agenda).toMatchObject({ consultoria: null, dias: [], semHorariosNoPeriodo: true, hoje: '2026-12-23', mes: { ano: 2026, mes: 12 } })
    expect(agenda.ultimoDia! > agenda.hoje!).toBe(true)
    // O servidor continua recusando horário inventado.
    expect(JSON.stringify(await buscarHorariosDaData({ prestadorId: c.contador.id, data: '2027-01-04' }))).not.toContain('inicioEm')
  })

  it('com agenda: dias reais; sem faixa nenhuma: aviso de indisponível', async () => {
    entrarComo(c.contador.token)
    expect((await salvarConsultoria({
      titulo: 'Consultoria', descricaoCurta: 'Conversa ao vivo.', valorCentavos: 18_000, duracaoMinutos: 60, intervaloMinutos: 0,
      antecedenciaMinimaMinutos: 60, horizonteDias: 60, timezone: 'America/Sao_Paulo',
    })).sucesso).toBe(true)
    expect((await obterAgendaDoPerfilPublico({ prestadorId: c.contador.id })).semHorariosNoPeriodo).toBe(true)
    await salvarDisponibilidades([0, 1, 2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana, horaInicio: '09:00', horaFim: '12:00' })))
    const agenda = await obterAgendaDoPerfilPublico({ prestadorId: c.contador.id })
    expect(agenda.consultoria?.valorCentavos).toBe(18_000)
    expect(agenda.semHorariosNoPeriodo ?? false).toBe(false)
  })
})

describe('descrição para buscadores', () => {
  const antigo = 'Atendimento contábil para pequenas empresas. '.repeat(8).trim()
  const payload = (extra: Record<string, unknown> = {}) => ({
    tipoProfissional: 'contabilidade' as const, numeroRegistro: 'CRC-123456', areasAtuacao: 'contabil', apresentacao: antigo, nomeAtuacao: 'contador',
    modalidadeAtuacao: 'individual' as const, cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: 'São Paulo', estado: 'SP',
    tempoExperiencia: 0, formacao: 'Ciências Contábeis', instituicaoEnsino: '', especialidades: 'IRPF', certificacoes: '', valorHora: 350,
    disponivelAtendimento: true, regimesAtendidos: ['simples_nacional' as const], telefoneContato: '11999998888', emailProfissional: `contador${SUFIXO}`, ...extra,
  })
  const gravado = async () => (await db.select().from(perfisProfissionais).where(eq(perfisProfissionais.usuarioId, c.contador.id)))[0]

  it('texto antigo acima do limite é preservado; editar exige 150; vazio é aceito e o SEO segue válido', async () => {
    expect(antigo.length).toBeGreaterThan(150)
    await db.update(perfisProfissionais).set({ apresentacao: antigo, tempoExperiencia: 0 }).where(eq(perfisProfissionais.usuarioId, c.contador.id))
    entrarComo(c.contador.token)
    const salvo = await salvarPerfilProfissional(payload({ valorHora: 400 }))
    expect(salvo).toMatchObject({ sucesso: true })
    expect(await gravado()).toMatchObject({ apresentacao: antigo, valorHoraCentavos: 40_000 })
    expect((await salvarPerfilProfissional(payload({ apresentacao: `${antigo}!` }))).sucesso).toBe(false)
    expect((await gravado()).apresentacao).toBe(antigo)
    expect((await salvarPerfilProfissional(payload({ apresentacao: '' }))).sucesso).toBe(true)
    expect((await gravado()).apresentacao).toBe('')
    await expect(obterSeoDoPerfil(c.contador.id)).resolves.not.toThrow()
  })

  it('editar o perfil público não apaga a descrição, e o Sobre mim atualiza a nota após gravar', async () => {
    entrarComo(c.contador.token)
    const antes = (await obterMinhaQualidadePerfil())!.nota
    const vitrine = {
      especialidades: ['IRPF'], certificacoes: [], formacao: 'Ciências Contábeis', instituicaoEnsino: '', anoFormacao: null, areasAtuacao: ['contabil'],
      cidade: 'São Paulo', estado: 'SP', disponivelAtendimento: true, regimesAtendidos: ['simples_nacional'], sobreTitulo: '',
      sobreTexto: 'Ajudo pequenas empresas a organizar impostos, folha e abertura de negócio, com atendimento próximo.',
    }
    expect(await salvarVitrineProfissional(vitrine)).toMatchObject({ sucesso: true })
    expect((await gravado()).apresentacao).toBe('Conta criada por teste automatizado.')
    const depois = (await obterMinhaQualidadePerfil())!.nota
    expect(depois).toBeGreaterThan(antes)
    // Salvamento recusado não dá ponto; texto apagado derruba a nota.
    expect((await salvarVitrineProfissional({ ...vitrine, sobreTexto: 'a'.repeat(501) })).sucesso).toBe(false)
    expect((await obterMinhaQualidadePerfil())!.nota).toBe(depois)
    await salvarVitrineProfissional({ ...vitrine, sobreTexto: '' })
    expect((await obterMinhaQualidadePerfil())!.nota).toBeLessThan(depois)
  })
})

describe('condições de "Vá ainda mais longe"', () => {
  it('são privadas e refletem o tipo de perfil', async () => {
    sairDaSessao()
    expect(await obterMinhasCondicoesOportunidades()).toBeNull()
    entrarComo(c.cliente.token)
    expect(await obterMinhasCondicoesOportunidades()).toBeNull()
    entrarComo(c.contador.token)
    expect(await obterMinhasCondicoesOportunidades()).toMatchObject({ advocacia: false, temCatalogo: true, temAtendimentoConcluido: false })
    entrarComo(c.advogado.token)
    expect(await obterMinhasCondicoesOportunidades()).toMatchObject({ advocacia: true })
  })
})
