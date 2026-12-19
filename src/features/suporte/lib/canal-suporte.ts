/**
 * Canal de contato com o Suporte Vincis — arquivo puro.
 *
 * Hoje o destino é a Central de Ajuda da própria Vincis (`/suporte`), uma
 * página real com os canais oficiais. O botão funciona de verdade, sem URL
 * inventada.
 *
 * Ponto de extensão para o futuro: um provedor de conversa (ex.: o Jaaa) entra
 * em `PROVEDORES_CONVERSA` e devolve o link da conversa com o atendente. Nada
 * de nenhum provedor é configurado ou chamado nesta versão — a lista está
 * vazia de propósito. Quem desenha o botão não precisa mudar.
 */
export type CanalSuporte = {
  rotulo: string
  href: string
  /** `pagina_suporte` (Central de Ajuda) ou `conversa` (provedor externo). */
  tipo: 'pagina_suporte' | 'conversa'
  /** Abre em outra aba (provedor externo). */
  externo: boolean
}

export type ProvedorConversaSuporte = {
  nome: string
  /** Link da conversa com o atendente, ou `null` quando não há (o próximo é tentado). */
  linkDaConversa: (atendenteId: string) => string | null
}

/** Vazio: nenhuma integração ativa. Ver comentário do arquivo. */
const PROVEDORES_CONVERSA: readonly ProvedorConversaSuporte[] = []

const ROTA_CENTRAL_DE_AJUDA = '/suporte'
export const ROTULO_FALAR_COM_SUPORTE = 'Falar com o Suporte Vincis'

const ORIGEM_JAAA = 'https://jaaa.com.br'

/** Link do Jaa: abre a conversa com o @usuario informado. */
export function linkConversaJaaa(nomeUsuario: string): string {
  return `${ORIGEM_JAAA}/@${encodeURIComponent(nomeUsuario)}`
}

/** Identidade institucional compartilhada pela página de contato e pelo banner. */
const USUARIO_SUPORTE_VINCIS_JAAA = 'suporte_vincis'

export const ATENDIMENTO_VINCIS_JAAA = {
  nome: 'Suporte Vincis',
  nomeUsuario: USUARIO_SUPORTE_VINCIS_JAAA,
  href: linkConversaJaaa(USUARIO_SUPORTE_VINCIS_JAAA),
} as const

/**
 * WhatsApp institucional (pedido do proprietário, 19/12/2026). Aparece só como
 * ícone ao lado do contato do Jaaa: o número fica no link, não no texto.
 */
const NUMERO_WHATSAPP_VINCIS = '5531992525777'

export const WHATSAPP_VINCIS = {
  href: `https://wa.me/${NUMERO_WHATSAPP_VINCIS}`,
} as const

/** Canal para falar com um integrante da equipe Vincis (autor de artigo, por exemplo). */
export function canalSuporteDoAtendente(atendenteId: string): CanalSuporte {
  for (const provedor of PROVEDORES_CONVERSA) {
    const link = provedor.linkDaConversa(atendenteId)
    if (link) return { rotulo: ROTULO_FALAR_COM_SUPORTE, href: link, tipo: 'conversa', externo: true }
  }
  return { rotulo: ROTULO_FALAR_COM_SUPORTE, href: ROTA_CENTRAL_DE_AJUDA, tipo: 'pagina_suporte', externo: false }
}
