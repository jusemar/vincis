/**
 * Pesos da qualidade do perfil, em décimos de ponto (100 = nota 10).
 *
 * Tabela aprovada em 23/12/2026. Inteiros de propósito: somar 0,1 em ponto
 * flutuante faria um perfil completo parar em 9,9. A ordem desempata a
 * distribuição proporcional (`lib/qualidade-perfil.ts`).
 *
 * A "Breve apresentação" fica de fora por decisão: será descontinuada, e o
 * ponto dela já está no Sobre mim.
 */
export const PESOS_QUALIDADE_PERFIL = {
  identificacao: 10,
  registro: 10,
  especialidades: 10,
  formacao: 10,
  foto: 15,
  sobre: 20,
  servicos: 15,
  agenda: 10,
} as const

/** Nota máxima, em décimos. */
export const NOTA_MAXIMA_DECIMOS = 100

/**
 * Tamanho a partir do qual o Sobre mim pontua. Vale **só** para a nota: salvar
 * e publicar continuam aceitando texto menor ou vazio.
 */
export const MINIMO_SOBRE_PARA_PONTUAR = 80

/** Início de cada estágio, em décimos, do maior para o menor. */
export const ESTAGIOS_QUALIDADE_PERFIL = [
  { chave: 'completo', aPartirDe: 100 },
  { chave: 'quase_la', aPartirDe: 80 },
  { chave: 'ganhando_forca', aPartirDe: 50 },
  { chave: 'comeco', aPartirDe: 0 },
] as const
