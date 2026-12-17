import type { Metadata } from "next";
import { URL_CANONICA_SITE } from "@/features/seo/constants/indexacao";
import { Guia } from "@/features/cnpj-tecnico/components/Guia";
const url = new URL("/cnpj-tecnico", URL_CANONICA_SITE).href;
const title = "CNPJ técnico 2027 — Descubra se você precisa | Vincis";
const description =
  "Confira gratuitamente se a Reforma Tributária pode exigir CNPJ para sua atividade como pessoa física. Sem cadastro ou CPF.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: {
    title,
    description,
    url,
    type: "website",
    images: [
      {
        url: new URL("/images/cnpj-tecnico/compartilhar.png", URL_CANONICA_SITE)
          .href,
        width: 1200,
        height: 630,
        alt: "Você precisa de um CNPJ técnico? Descubra gratuitamente na Vincis.",
      },
    ],
    locale: "pt_BR",
    siteName: "Vincis",
  },
};
export default function Pagina() {
  return <Guia />;
}
