import { and, isNull, type SQL } from 'drizzle-orm'
import { perfisProfissionais } from '@/db/schema'
import { condicaoIdentidadePessoal } from '@/features/usuarios/lib/identidade-publica'
import { condicaoPrestadorPublico } from '@/features/usuarios/lib/prestador'

/**
 * Quem aparece na **vitrine pública** — regra única.
 *
 * Vitrine = busca de `/profissionais`, filtro de localizações, demonstração da
 * Home, sitemap e índice dos buscadores. O perfil em si continua abrindo por
 * link direto (`identidade-publica`), para que atendimentos, agendamentos,
 * contratações e links compartilhados não quebrem; ele só deixa de ser
 * anunciado.
 *
 * Três condições, todas no banco (a consulta precisa juntar `usuarios`):
 * 1. prestador público (profissional habilitado ou colaborador com vitrine);
 * 2. não ocultado pela Gestão (`oculto_vitrine_em` nulo — perfis de teste);
 * 3. identidade pública `pessoal`: a equipe Vincis (Gestor que também testa os
 *    fluxos de prestador) não é anunciada como profissional — sem perder
 *    nenhuma permissão, que vem de outro lugar.
 *
 * A foto **não** é critério (decisão de 22/12/2026): sem ela, o card e o perfil
 * mostram as iniciais (`components/shared/AvatarPessoa`).
 *
 * Nenhum registro é apagado por esta regra.
 */

/**
 * Formato aceito como foto pública: caminho interno (`/api/armazenamento-local/…`
 * no localhost, `/images/…`) ou endereço `https://`. Texto vazio, `http://` e
 * `//host` ficam de fora — não são imagem utilizável por um visitante.
 */
const PADRAO_FOTO_PUBLICA = '^(https://[^\\s]+|/[^/\\s][^\\s]*)$'

/** Versão TypeScript da mesma regra, para quem já tem as URLs em mãos. */
export function ehFotoPublicaValida(url: string | null | undefined): boolean {
  const limpa = url?.trim()
  return Boolean(limpa && new RegExp(PADRAO_FOTO_PUBLICA).test(limpa))
}

/** A foto que o card deve usar: avatar, ou a imagem do perfil quando não há avatar. */
export function fotoDoCard(avatarUrl: string | null, fotoDestaqueUrl: string | null): string | null {
  if (ehFotoPublicaValida(avatarUrl)) return avatarUrl!.trim()
  if (ehFotoPublicaValida(fotoDestaqueUrl)) return fotoDestaqueUrl!.trim()
  return null
}

export function condicaoNaoOcultoDaVitrine(): SQL {
  return isNull(perfisProfissionais.ocultoVitrineEm)
}

/**
 * Prestador público + não ocultado + identidade pessoal. A foto é opcional.
 * Combine com conta ativa e verificada. Exige `usuarios` na consulta.
 */
export function condicaoVitrinePublica(): SQL {
  return and(
    condicaoPrestadorPublico(),
    condicaoNaoOcultoDaVitrine(),
    condicaoIdentidadePessoal(),
  ) as SQL
}
