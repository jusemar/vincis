import type { Metadata } from 'next'
import { URL_CANONICA_SITE } from '../constants/indexacao'
import {
  SEO_PAGINAS_INSTITUCIONAIS,
  SEO_PADRAO_SITE,
  type CaminhoInstitucional,
} from '../constants/paginas-institucionais'

const NOME_SITE = 'Vincis'
const IDIOMA = 'pt_BR'

/**
 * Metadados do layout raiz.
 *
 * `metadataBase` fixo no domínio canônico — como o sitemap —, para que
 * nenhuma URL relativa de metadado seja resolvida contra localhost ou a
 * homologação. O Open Graph do layout só leva o que vale para o site todo:
 * título, descrição e `og:url` são sempre da própria página. Sem
 * `<meta name="keywords">`: o Google a ignora e o Bing a trata como sinal fraco.
 */
export function montarMetadadosDoSite(): Metadata {
  return {
    metadataBase: new URL(URL_CANONICA_SITE),
    title: SEO_PADRAO_SITE.titulo,
    description: SEO_PADRAO_SITE.descricao,
    openGraph: { siteName: NOME_SITE, locale: IDIOMA, type: 'website' },
    // Favicon só com o V da marca. O .ico (16/32 px) tem fundo escuro próprio
    // e fica legível em aba clara ou escura: é o padrão, também servido em
    // /favicon.ico (caminho pedido por navegadores e robôs). O SVG tem o V
    // prateado sem fundo — some em aba clara —, então só vale com o sistema
    // em modo escuro.
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '16x16 32x32' },
        { url: '/images/logos/favicon.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: dark)' },
      ],
      shortcut: '/favicon.ico',
    },
  }
}

/**
 * Metadados completos de uma página institucional fixa: título, descrição,
 * canonical (sem parâmetros de busca — consolida `?area=`, `?orcamento=` e
 * afins), Open Graph e Twitter Card.
 *
 * O Open Graph é declarado inteiro porque o do filho substitui o do layout
 * (o Next não mescla os campos internos).
 */
export function metadadosDaPaginaInstitucional(caminho: CaminhoInstitucional): Metadata {
  const { titulo, descricao } = SEO_PAGINAS_INSTITUCIONAIS[caminho]
  const url = new URL(caminho, URL_CANONICA_SITE).toString()
  return {
    title: { absolute: titulo },
    description: descricao,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: NOME_SITE,
      locale: IDIOMA,
      title: titulo,
      description: descricao,
      url,
    },
    twitter: { card: 'summary', title: titulo, description: descricao },
  }
}

/**
 * Páginas só de demonstração (conteúdo fictício): continuam abrindo e com os
 * links seguíveis, mas fora do índice. Não entram no robots.txt de propósito —
 * bloqueadas lá, o robô nem leria este `noindex`.
 */
export const METADADOS_PAGINA_DEMONSTRACAO: Metadata = {
  title: { absolute: 'Demonstração de perfil | Vincis' },
  robots: { index: false, follow: true },
}
