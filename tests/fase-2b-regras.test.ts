import { describe, expect, it } from 'vitest'
import { contarConsultoriasDeHoje } from '@/features/consultorias/lib/consultorias-de-hoje'
import { formatarPontos, melhoriasPendentes, textoPontosRestantes } from '@/features/perfis/lib/apresentar-qualidade'
import { avisosDoCadastro } from '@/features/perfis/lib/avisos-cadastro'
import { oportunidadesDeCrescimento, type CondicoesOportunidades } from '@/features/perfis/lib/oportunidades-crescimento'
import type { QualidadePerfil } from '@/features/perfis/types/qualidade-perfil'
import type { SituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'
import { rotuloPreco, servicoGratuito } from '@/features/servicos/lib/formatar-preco'
import { ServicoSchema, valorZeroExplicito } from '@/features/servicos/schemas/servico'
import { esquemaPerfilProfissional } from '@/features/usuarios/schemas/perfil-profissional'

const situacao = (extra: Partial<SituacaoVitrine> = {}): SituacaoVitrine => ({
  naVitrine: false, requisitos: [], pendencias: [], foraPorEscolha: false, equipeVincis: false, semFoto: true, exigeAcaoDoDono: true, ...extra,
})
const pendencia = (chave: 'conta' | 'cadastro' | 'liberacao_gestao') =>
  ({ chave, atendido: false, rotulo: chave, orientacao: `Orientação de ${chave}` }) as unknown as SituacaoVitrine['pendencias'][number]

describe('serviço gratuito: só o preço fixo explicitamente zero', () => {
  it.each([
    ['fixo', 0, true], ['fixo', 1, false], ['fixo', null, false],
    ['a_partir_de', 0, false], ['por_hora', 0, false], ['sob_orcamento', null, false], ['sob_orcamento', 0, false],
  ] as const)('%s com %s → %s', (modeloPreco, valorCentavos, esperado) => {
    expect(servicoGratuito({ modeloPreco, valorCentavos })).toBe(esperado)
    expect(rotuloPreco(modeloPreco, valorCentavos) === 'Gratuito').toBe(esperado)
  })

  it.each(['0', '0,00', '0.00', 'R$ 0,00', 'r$0', ' 00,0 '])('"%s" é zero digitado', (v) => expect(valorZeroExplicito(v)).toBe(true))
  it.each(['', ' ', 'R$', 'grátis', '-0', '-1', '0,01', '10', '0,0,0'])('"%s" não é', (v) => expect(valorZeroExplicito(v)).toBe(false))

  it('o cadastro separa zero de campo vazio, inválido e dos outros modelos', () => {
    const aceita = (modeloPreco: string, valor?: string) =>
      ServicoSchema.safeParse({ nome: 'Orientação inicial', descricaoCurta: 'Primeira conversa.', modeloPreco, valor }).success
    expect(aceita('fixo', '0,00')).toBe(true)
    expect(aceita('fixo', '350,00')).toBe(true)
    for (const valor of [undefined, '', 'abc', '-10']) expect(aceita('fixo', valor)).toBe(false)
    expect(aceita('a_partir_de', '0,00')).toBe(false)
    expect(aceita('por_hora', '0,00')).toBe(false)
    expect(aceita('sob_orcamento', '')).toBe(true)
  })
})

describe('avisos cadastrais', () => {
  it('situação regular, escolha própria e falta de foto não geram aviso', () => {
    expect(avisosDoCadastro(situacao({ exigeAcaoDoDono: false, naVitrine: true }), 'aprovado')).toEqual([])
    expect(avisosDoCadastro(situacao({ exigeAcaoDoDono: false, foraPorEscolha: true }), 'aprovado')).toEqual([])
    expect(avisosDoCadastro(situacao(), 'aprovado')).toEqual([])
  })

  it.each([
    ['aguardando_analise', 'analise', undefined],
    ['correcao_solicitada', 'correcao', '/cadastro-profissional'],
    ['rejeitado', 'encerrado', '/suporte'],
  ])('cadastro %s', (status, tipo, rota) => {
    const [aviso, ...resto] = avisosDoCadastro(situacao({ pendencias: [pendencia('cadastro')] }), status)
    expect(resto).toEqual([])
    expect(aviso.tipo).toBe(tipo)
    expect(aviso.acao && 'rota' in aviso.acao ? aviso.acao.rota : undefined).toBe(rota)
  })

  it('cada aviso some sozinho quando a pendência é resolvida', () => {
    const chaves = (...pendencias: ('conta' | 'cadastro' | 'liberacao_gestao')[]) =>
      avisosDoCadastro(situacao({ pendencias: pendencias.map(pendencia) }), 'aguardando_analise').map(({ chave }) => chave)
    expect(chaves('conta', 'cadastro')).toEqual(['conta', 'cadastro'])
    expect(chaves('cadastro')).toEqual(['cadastro'])
    expect(chaves('liberacao_gestao')).toEqual(['liberacao_gestao'])
    expect(chaves()).toEqual([])
  })
})

describe('apresentação da nota', () => {
  it('formata os pontos em português e no singular', () => {
    expect(formatarPontos(8.5)).toBe('8,5')
    expect(formatarPontos(10)).toBe('10')
    expect(textoPontosRestantes(3.5)).toBe('Faltam 3,5 pontos')
    expect(textoPontosRestantes(1)).toBe('Falta 1 ponto')
    expect(textoPontosRestantes(0.5)).toBe('Falta 0,5 ponto')
  })

  it('lista só o pendente, sem mudar pontos', () => {
    const criterios = [
      { chave: 'servicos', pontos: 1.5, atendido: false }, { chave: 'foto', pontos: 1.5, atendido: true }, { chave: 'sobre', pontos: 2, atendido: false },
    ] as QualidadePerfil['criterios']
    const pendentes = melhoriasPendentes({ criterios } as QualidadePerfil)
    expect(pendentes).toHaveLength(2)
    expect(pendentes).toEqual(expect.arrayContaining([criterios[0], criterios[2]]))
  })
})

describe('Vá ainda mais longe', () => {
  const avisos = (extra: Partial<CondicoesOportunidades> = {}) =>
    oportunidadesDeCrescimento({ artigos: 'liberado', temAtendimentoConcluido: true, advocacia: false, temCatalogo: true, ...extra }).map(({ aviso }) => aviso)

  it('libera ou explica cada uma', () => {
    expect(avisos()).toEqual([null, null, null])
    expect(avisos({ artigos: 'falta_foto' })[0]).toContain('foto')
    expect(avisos({ artigos: 'perfil_nao_publicado' })[0]).toContain('publicado')
    expect(avisos({ temAtendimentoConcluido: false })[1]).toContain('primeiro atendimento')
    expect(avisos({ advocacia: true })[2]).toContain('advocacia')
    expect(avisos({ temCatalogo: false })[2]).not.toBeNull()
  })
})

describe('agendamentos de hoje', () => {
  const agora = new Date('2026-12-24T01:30:00Z') // 23/12 às 22h30 em São Paulo
  const c = (data: string, status = 'confirmada', timezone = 'America/Sao_Paulo') => ({ data, status, timezone })
  it('usa o fuso da agenda e ignora cancelada', () => {
    expect(contarConsultoriasDeHoje([], agora)).toBe(0)
    expect(contarConsultoriasDeHoje([c('2026-12-23'), c('2026-12-23', 'concluida'), c('2026-12-23', 'cancelada'), c('2026-12-24')], agora)).toBe(2)
  })
})

describe('descrição para buscadores', () => {
  const erro = (gravada: string | null, apresentacao: string) =>
    esquemaPerfilProfissional(gravada).safeParse({ apresentacao }).error?.issues.find(({ path }) => path[0] === 'apresentacao')?.message
  const antigo = 'Texto antigo. '.repeat(40).trim()
  it('é opcional, vai até 150 e aceita o texto antigo intocado', () => {
    expect(erro(null, '')).toBeUndefined()
    expect(erro(null, 'a'.repeat(150))).toBeUndefined()
    expect(erro(null, 'a'.repeat(151))).toContain('150')
    expect(erro(antigo, antigo)).toBeUndefined()
    expect(erro(antigo, `${antigo}!`)).toContain('150')
  })
})
