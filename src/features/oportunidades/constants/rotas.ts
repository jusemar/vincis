/**
 * Endereço de uma oportunidade para links que vêm de fora da Vincis.
 *
 * É uma página pública e vazia de dados: o cookie de sessão é `SameSite=Strict`
 * e não acompanha um clique vindo do e-mail, então ir direto ao painel levaria
 * até quem está conectado para a página inicial.
 */
const PREFIXO = '/oportunidade/'

export const rotaDaOportunidade = (id: string) => `${PREFIXO}${id}`

export const rotaDoPainelDaOportunidade = (id: string) =>
  `/admin?pagina=oportunidades&oportunidade=${encodeURIComponent(id)}`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** O id, só se for um uuid: o que chega pela URL nunca vira destino livre. */
export const lerIdDaOportunidade = (valor: unknown) =>
  typeof valor === 'string' && UUID.test(valor) ? valor : null

/** O id quando o caminho é o da página de entrada da oportunidade. */
export const oportunidadeDoCaminho = (caminho: string) =>
  caminho.startsWith(PREFIXO) ? lerIdDaOportunidade(caminho.slice(PREFIXO.length)) : null
