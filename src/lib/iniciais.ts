/**
 * Formas de tratamento e conectivos que não são nome de ninguém.
 *
 * "Dra. Ana Carolina Silva" é a Ana Silva: as iniciais dela são AS, e não DA.
 * Título acadêmico e preposição não entram na conta.
 */
const TRATAMENTOS = new Set(['dr', 'dra', 'sr', 'sra', 'srta', 'prof', 'profa', 'adv'])
const CONECTIVOS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

function semAcento(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/**
 * Iniciais de uma pessoa: primeira letra do primeiro nome + primeira letra do
 * último sobrenome.
 */
export function iniciais(nome: string) {
  const partes = nome
    .trim()
    .split(/\s+/)
    .map((parte) => parte.replace(/\./g, ''))
    // "Silva & Associados" é SA: símbolo solto não é inicial.
    .filter((parte) => /^[\p{L}\p{N}]/u.test(parte))
    .filter((parte) => !TRATAMENTOS.has(semAcento(parte)))
    .filter((parte) => !CONECTIVOS.has(semAcento(parte)))

  if (!partes.length) return nome.trim().slice(0, 2).toUpperCase()
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase()
}
