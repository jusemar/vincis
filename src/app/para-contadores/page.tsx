import type { Metadata } from "next";
import { URL_CANONICA_SITE } from "@/features/seo/constants/indexacao";
import { PaginaParaContadores } from "@/features/contadores/components/comercial/PaginaParaContadores";

const titulo = "Vincis para contadores | Ferramentas e novas oportunidades";
const descricao =
  "Monte a vitrine gratuita do seu escritório contábil, veja como um orçamento vira atendimento e simule o repasse dos planos intermediados pela Vincis.";
const url = new URL("/para-contadores", URL_CANONICA_SITE).toString();
const imagem = {
  url: new URL("/images/para-contadores/compartilhamento.jpg", URL_CANONICA_SITE).toString(),
  width: 1200,
  height: 630,
  alt: "Vincis para contadores. Você cuida da contabilidade. A gente ajuda você a chegar a novos clientes.",
};

export const metadata: Metadata = {
  title: titulo,
  description: descricao,
  alternates: { canonical: url },
  openGraph: { type: "website", siteName: "Vincis", locale: "pt_BR", url, title: titulo, description: descricao, images: [imagem] },
  twitter: { card: "summary_large_image", title: titulo, description: descricao, images: [imagem] },
};

export default function ParaContadoresRoute() {
  return <PaginaParaContadores />;
}
