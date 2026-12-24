/**
 * Limites dos textos do perfil público.
 *
 * Uma fonte só para o Zod (cliente e servidor) e para o contador da tela. A
 * leitura nunca corta: texto antigo maior continua sendo exibido inteiro, e o
 * limite só é cobrado quando o próprio dono salva o perfil.
 */
export const LIMITES_TEXTO_PERFIL = {
  /** "Descrição para buscadores" (coluna `apresentacao`). */
  apresentacao: 150,
  /** Título de "Sobre o atendimento". */
  sobreTitulo: 60,
  /** Descrição de "Sobre o atendimento". */
  sobreTexto: 500,
} as const

export const MENSAGENS_LIMITE_PERFIL = {
  apresentacao: `A descrição para buscadores deve ter no máximo ${LIMITES_TEXTO_PERFIL.apresentacao} caracteres.`,
  sobreTitulo: `O título de Sobre o atendimento deve ter no máximo ${LIMITES_TEXTO_PERFIL.sobreTitulo} caracteres.`,
  sobreTexto: `A descrição de Sobre o atendimento deve ter no máximo ${LIMITES_TEXTO_PERFIL.sobreTexto} caracteres.`,
} as const
