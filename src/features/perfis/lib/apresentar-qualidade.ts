import { ORDEM_MELHORIAS } from '../constants/melhorias-perfil'
import type { CriterioAvaliado, QualidadePerfil } from '../types/qualidade-perfil'

export function formatarPontos(pontos: number): string {
  return pontos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}

/** "Faltam 3,5 pontos" / "Falta 1 ponto". */
export function textoPontosRestantes(pontos: number): string {
  return pontos > 1 ? `Faltam ${formatarPontos(pontos)} pontos` : `Falta ${formatarPontos(pontos)} ponto`
}

/** Pendências na ordem aprovada. Não recalcula nada: só ordena o que a regra devolveu. */
export function melhoriasPendentes(qualidade: QualidadePerfil): CriterioAvaliado[] {
  return qualidade.criterios
    .filter(({ atendido }) => !atendido)
    .sort((a, b) => ORDEM_MELHORIAS.indexOf(a.chave) - ORDEM_MELHORIAS.indexOf(b.chave))
}
