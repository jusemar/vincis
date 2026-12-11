import { describe, expect, it } from 'vitest'
import { projetarReceita } from '@/features/contadores/lib/projetar-receita'

describe('projeção pública da carteira intermediada', () => {
  it('divide dez mensalidades de R$ 500 e anualiza o repasse', () => {
    expect(projetarReceita(10, 50_000)).toEqual({
      brutoMensal: 500_000, comissaoMensal: 125_000, repasseMensal: 375_000, repasseAnual: 4_500_000,
    })
  })

  it('arredonda a comissão de cada cobrança antes de somar os repasses', () => {
    expect(projetarReceita(3, 102)).toEqual({
      brutoMensal: 306, comissaoMensal: 78, repasseMensal: 228, repasseAnual: 2736,
    })
  })

  it.each([[0, 50000], [10, 0]])('aceita carteira ou preço zero', (clientes, valor) => {
    expect(projetarReceita(clientes, valor)).toEqual({
      brutoMensal: 0, comissaoMensal: 0, repasseMensal: 0, repasseAnual: 0,
    })
  })
})
