import { ACOES_FISCAIS, MATRIZ_FISCAL, PAPEIS_FISCAIS, type AcaoFiscal, type PapelFiscal } from '../constants/permissoes'

export function ehPapelFiscal(valor: string): valor is PapelFiscal {
  return (PAPEIS_FISCAIS as readonly string[]).includes(valor)
}

/** Extra que o papel não admite é ignorado, mesmo que esteja gravado. */
export function acoesDoAcesso(papel: string, extras: readonly string[]): AcaoFiscal[] {
  if (!ehPapelFiscal(papel)) return []
  const { padrao, opcionais } = MATRIZ_FISCAL[papel]
  return ACOES_FISCAIS.filter((acao) => padrao.includes(acao) || (opcionais.includes(acao) && extras.includes(acao)))
}

/** Só o proprietário cria ou altera outro proprietário ou administrador. */
export function podeConcederPapel(papelDeQuemConcede: string, papelConcedido: PapelFiscal): boolean {
  if (papelDeQuemConcede === 'proprietario') return true
  return papelDeQuemConcede === 'administrador' && !['proprietario', 'administrador'].includes(papelConcedido)
}
