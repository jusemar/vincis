import { MINIMO_SOBRE_PARA_PONTUAR } from '../constants/qualidade-perfil'

export { MINIMO_SOBRE_PARA_PONTUAR }

/**
 * Texto que conta para a nota: sem caracteres invisíveis, com espaços seguidos
 * valendo um e repetição de quatro ou mais iguais ("aaaa", "....") valendo um.
 * Mede presença de conteúdo; não julga o que foi escrito.
 *
 * Arquivo puro: a regra da nota (servidor) e o contador do campo (navegador)
 * contam pela mesma função.
 */
export function textoValido(texto: string | null | undefined): string {
  return (texto ?? '')
    .replace(/\p{Cf}/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/(.)\1{3,}/gu, '$1')
    .trim()
}

export function contarCaracteresValidos(texto: string | null | undefined): number {
  return textoValido(texto).length
}

/** Quantos caracteres válidos faltam para o Sobre mim pontuar. Zero = pontua. */
export function faltamParaSobrePontuar(texto: string | null | undefined): number {
  return Math.max(0, MINIMO_SOBRE_PARA_PONTUAR - contarCaracteresValidos(texto))
}

/** "Falta 1 caractere válido" / "Faltam 36 caracteres válidos". */
export function textoFaltamCaracteres(faltam: number): string {
  return faltam === 1 ? 'Falta 1 caractere válido' : `Faltam ${faltam} caracteres válidos`
}
