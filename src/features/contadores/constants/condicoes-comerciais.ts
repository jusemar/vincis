// Condições aprovadas para apresentação pública. A cobrança usa sua própria configuração administrativa.
const comissaoIntermediada = 25
const comissaoDireta = 0

export const CONDICOES_COMERCIAIS = {
  comissaoIntermediada,
  repasseIntermediado: 100 - comissaoIntermediada,
  comissaoDireta,
  repasseDireto: 100 - comissaoDireta,
} as const
