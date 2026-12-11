import { calcularComissaoVincis } from '@/features/servicos/constants/comissao'
import { CONDICOES_COMERCIAIS } from '../constants/condicoes-comerciais'

export function projetarReceita(clientes: number, honorarioCentavos: number) {
  // Cada mensalidade é uma cobrança. Arredondar antes de somar preserva o repasse por cliente.
  const porCliente = calcularComissaoVincis(honorarioCentavos, CONDICOES_COMERCIAIS.comissaoIntermediada * 10)
  const repasseMensal = clientes * porCliente.profissionalCentavos
  return {
    brutoMensal: clientes * honorarioCentavos,
    comissaoMensal: clientes * porCliente.comissaoCentavos,
    repasseMensal,
    repasseAnual: repasseMensal * 12,
  }
}
