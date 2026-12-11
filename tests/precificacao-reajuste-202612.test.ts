import { beforeAll, describe, expect, it } from 'vitest'
import { problemasDaTabela } from '@/features/precificacao/lib/coerencia'
import { violacoesComerciais } from '@/features/precificacao/lib/invariantes'
import {
  adicionalIncluidoNasRespostas,
  calcularPreco,
} from '@/features/precificacao/lib/motor'
import { obterTabelaPrecificacao } from '@/features/precificacao/queries/obter-tabela-precificacao'
import type {
  RespostasPrecificacao,
  TabelaPrecificacao,
} from '@/features/precificacao/types/precificacao'
import { calcularComissaoVincis } from '@/features/servicos/constants/comissao'

/**
 * O reajuste da precificação recorrente de dezembro/2026.
 *
 * A tabela do banco de testes nasce das migrations (valores antigos). Aqui ela
 * recebe, em memória, exatamente os valores do reajuste — os mesmos do script
 * aplicado no banco — e o motor de verdade é conferido contra a tabela
 * comercial aprovada. Os esperados estão escritos em centavos, não recalculados.
 */

function reajustar(original: TabelaPrecificacao): TabelaPrecificacao {
  const t: TabelaPrecificacao = structuredClone(original)
  const base: Record<string, number> = { mei: 20000, simples: 50000, presumido: 120000, real: 350000 }
  for (const p of t.precosBase) if (p.grupo === 'contabil') p.valorCentavos = base[p.regime]
  t.servicos.find((s) => s.codigo === 'consultiva')!.multiplicadorMilesimos = 1800
  const fatores: Record<string, number> = {
    'atividade/servicos': 1000,
    'atividade/comercio': 1200,
    'atividade/industria': 1400,
    'atendimento/digital': 1000,
    'atendimento/hibrido': 1100,
    'atendimento/prioritario': 1250,
    'rotina/compartilhado': 1000,
    'rotina/vincis': 1200,
  }
  for (const d of t.dimensoes)
    for (const o of d.opcoes) {
      const novo = fatores[`${d.codigo}/${o.codigo}`]
      if (novo !== undefined) o.multiplicadorMilesimos = novo
    }
  const faixas: Record<string, number> = {
    'funcionarios/excedente': 5000,
    'notas_fiscais/ate10': 0,
    'notas_fiscais/11a30': 6000,
    'notas_fiscais/31a100': 18000,
    'notas_fiscais/101a250': 40000,
    'notas_fiscais/mais250': 80000,
    'faturamento/ate50k': 0,
    'faturamento/50a150k': 15000,
    'faturamento/150a500k': 45000,
    'faturamento/500ka1m': 100000,
    'faturamento/acima1m': 200000,
  }
  for (const f of t.faixas)
    if (f.grupo === 'contabil') f.valorCentavos = faixas[`${f.tipo}/${f.codigo}`]
  const adicionais: Record<string, number> = {
    reuniao_mensal: 14900,
    suporte_prioritario: 9900,
    especialista_dedicado: 24900,
  }
  for (const a of t.adicionais)
    if (adicionais[a.codigo] !== undefined) a.valorMensalCentavos = adicionais[a.codigo]
  const descontos: Record<string, number> = { mensal: 0, seis_meses: 50, doze_meses: 100 }
  for (const d of t.descontos)
    if (descontos[d.codigo] !== undefined) d.descontoMilesimos = descontos[d.codigo]
  t.parametros.folhaMeiCentavos = 5000
  return t
}

/** Perfil sem nenhum adicional: isola preço-base × ramo. */
const LIMPO: RespostasPrecificacao = {
  regime: 'simples',
  atividades: ['servicos'],
  funcionarios: 0,
  notasFiscais: 'ate10',
  emissor: 'vincis',
  faturamento: 'ate50k',
  atendimento: 'digital',
  rotina: 'compartilhado',
  adicionais: [],
}

let original: TabelaPrecificacao
let tabela: TabelaPrecificacao
const preco = (servico: string, r: Partial<RespostasPrecificacao> = {}) =>
  calcularPreco(tabela, servico, { ...LIMPO, ...r }).mensalCentavos

beforeAll(async () => {
  original = await obterTabelaPrecificacao()
  tabela = reajustar(original)
})

describe('reajuste de dez/2026 — tabela-base', () => {
  const TABELA: [string, string, number, number][] = [
    ['mei', 'servicos', 20000, 36000],
    ['mei', 'comercio', 24000, 43000],
    ['mei', 'industria', 28000, 50500],
    ['simples', 'servicos', 50000, 90000],
    ['simples', 'comercio', 60000, 108000],
    ['simples', 'industria', 70000, 126000],
    ['presumido', 'servicos', 120000, 216000],
    ['presumido', 'comercio', 144000, 259000],
    ['presumido', 'industria', 168000, 302500],
    ['real', 'servicos', 350000, 630000],
    ['real', 'comercio', 420000, 756000],
    ['real', 'industria', 490000, 882000],
  ]
  it.each(TABELA)('%s / %s', (regime, ramo, padrao, consultiva) => {
    expect(preco('padrao', { regime, atividades: [ramo] })).toBe(padrao)
    expect(preco('consultiva', { regime, atividades: [ramo] })).toBe(consultiva)
  })

  it('a tabela nova passa na estrutura e nas garantias comerciais', () => {
    expect(problemasDaTabela(tabela)).toEqual([])
    expect(violacoesComerciais(tabela)).toEqual([])
  })

  it('vários ramos: só o primeiro multiplica, sem somar fatores', () => {
    expect(preco('padrao', { atividades: ['comercio', 'industria'] })).toBe(60000)
    expect(preco('padrao', { atividades: ['industria', 'comercio'] })).toBe(70000)
  })
})

describe('funcionários', () => {
  it.each([
    [0, 0],
    [2, 0],
    [3, 5000],
    [4, 10000],
    [5, 15000],
    [10, 40000],
  ])('ME/EPP com %i: +%i', (funcionarios, acrescimo) => {
    expect(preco('padrao', { funcionarios })).toBe(50000 + acrescimo)
    expect(preco('consultiva', { funcionarios })).toBe(90000 + acrescimo)
  })

  it('MEI: o empregado permitido custa R$ 50, sem os 2 inclusos', () => {
    expect(preco('padrao', { regime: 'mei', funcionarios: 0 })).toBe(20000)
    expect(preco('padrao', { regime: 'mei', funcionarios: 1 })).toBe(25000)
    expect(preco('consultiva', { regime: 'mei', funcionarios: 1 })).toBe(41000)
    const linhas = calcularPreco(tabela, 'padrao', { ...LIMPO, regime: 'mei', funcionarios: 1 }).linhas
    expect(linhas.filter((l) => l.tipo === 'funcionarios')).toHaveLength(1)
  })

  it('sem o parâmetro (0), o MEI segue a faixa de excedentes de antes', () => {
    const semRegra = structuredClone(tabela)
    semRegra.parametros.folhaMeiCentavos = 0
    expect(
      calcularPreco(semRegra, 'padrao', { ...LIMPO, regime: 'mei', funcionarios: 1 }).mensalCentavos,
    ).toBe(20000)
  })
})

describe('notas fiscais e faturamento', () => {
  it.each([
    ['ate10', 0],
    ['11a30', 6000],
    ['31a100', 18000],
    ['101a250', 40000],
    ['mais250', 80000],
  ])('notas %s emitidas pela Vincis: +%i (só a faixa)', (notasFiscais, acrescimo) => {
    expect(preco('padrao', { notasFiscais })).toBe(50000 + acrescimo)
    expect(preco('padrao', { notasFiscais, emissor: 'empresa' })).toBe(50000)
  })

  it.each([
    ['ate50k', 0],
    ['50a150k', 15000],
    ['150a500k', 45000],
    ['500ka1m', 100000],
    ['acima1m', 200000],
  ])('faturamento %s: +%i, igual nas duas modalidades', (faturamento, acrescimo) => {
    expect(preco('padrao', { faturamento })).toBe(50000 + acrescimo)
    expect(preco('consultiva', { faturamento })).toBe(90000 + acrescimo)
  })
})

describe('atendimento, rotina, adicionais e prazos', () => {
  it('fatores de atendimento e rotina, na ordem do motor', () => {
    expect(preco('padrao', { atendimento: 'hibrido' })).toBe(55000)
    expect(preco('padrao', { atendimento: 'prioritario' })).toBe(62500)
    expect(preco('padrao', { rotina: 'vincis' })).toBe(60000)
    expect(preco('padrao', { atendimento: 'prioritario', rotina: 'vincis' })).toBe(75000)
  })

  it('adicionais pelo valor cheio; total arredondado a R$ 5; avulsas extra sem alteração', () => {
    // 500 + 149 = 649 → 650; 500 + 99 = 599 → 600; 500 + 249 = 749 → 750
    expect(preco('padrao', { adicionais: ['reuniao_mensal'] })).toBe(65000)
    expect(preco('padrao', { adicionais: ['suporte_prioritario'] })).toBe(60000)
    expect(preco('padrao', { adicionais: ['especialista_dedicado'] })).toBe(75000)
    expect(calcularPreco(tabela, 'padrao', { ...LIMPO, adicionais: ['reuniao_mensal'] }).adicionaisCentavos).toBe(14900)
    const avulsas = original.adicionais.find((a) => a.codigo === 'emissao_extra')!
    expect(tabela.adicionais.find((a) => a.codigo === 'emissao_extra')!.valorMensalCentavos).toBe(
      avulsas.valorMensalCentavos,
    )
  })

  it('suporte prioritário não é cobrado de quem já escolheu atendimento prioritário', () => {
    const r = { ...LIMPO, atendimento: 'prioritario', adicionais: ['suporte_prioritario'] }
    expect(adicionalIncluidoNasRespostas('suporte_prioritario', r)).toBe(true)
    expect(calcularPreco(tabela, 'padrao', r).mensalCentavos).toBe(62500)
    expect(calcularPreco(tabela, 'padrao', r).adicionaisCentavos).toBe(0)
  })

  it('adicional repetido é cobrado uma vez só', () => {
    const r = { ...LIMPO, adicionais: ['especialista_dedicado', 'especialista_dedicado'] }
    expect(calcularPreco(tabela, 'padrao', r).adicionaisCentavos).toBe(24900)
    expect(calcularPreco(tabela, 'padrao', r).mensalCentavos).toBe(75000)
  })

  it('adicional desativado pela Gestão é recusado no cálculo', () => {
    const semAvulsas = structuredClone(tabela)
    semAvulsas.adicionais.find((a) => a.codigo === 'emissao_extra')!.ativo = false
    expect(() =>
      calcularPreco(semAvulsas, 'padrao', { ...LIMPO, adicionais: ['emissao_extra'] }),
    ).toThrow()
    expect(calcularPreco(semAvulsas, 'padrao', LIMPO).mensalCentavos).toBe(50000)
    expect(violacoesComerciais(semAvulsas)).toEqual([])
  })

  it('código de adicional desconhecido continua recusado', () => {
    expect(() => preco('padrao', { adicionais: ['inventado'] })).toThrow()
  })

  it('prazos: mensal 0%, 6 meses 5%, 12 meses 10%, múltiplos de R$ 5', () => {
    const periodos = calcularPreco(tabela, 'consultiva', LIMPO).periodos
    expect(periodos.map((p) => [p.periodo, p.mensalCentavos, p.totalPeriodoCentavos])).toEqual([
      ['mensal', 90000, 90000],
      ['seis_meses', 85500, 513000],
      ['doze_meses', 81000, 972000],
    ])
    // MEI Indústria Consultiva: 505 → 479,75 → 480 (6m) e 454,50 → 455 (12m)
    const mei = calcularPreco(tabela, 'consultiva', { ...LIMPO, regime: 'mei', atividades: ['industria'] })
    expect(mei.periodos.map((p) => p.mensalCentavos)).toEqual([50500, 48000, 45500])
  })

  it('divisão 25/75 sobre a mensalidade da Consultiva', () => {
    expect(calcularComissaoVincis(90000, 250)).toEqual({
      milesimos: 250,
      comissaoCentavos: 22500,
      profissionalCentavos: 67500,
    })
  })
})
