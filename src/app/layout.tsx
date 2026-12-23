import type { Metadata, Viewport } from "next";
import { Providers } from "./providers";
import { AppChrome } from "@/components/shared/AppChrome";
import { listarMenuCabecalhoPublico } from "@/features/cms/queries/publico";
import { montarMetadadosDoSite } from "@/features/seo";
import Footer from "@/components/shared/Footer";
import { ScriptTemaInicial } from "@/components/shared/ScriptTemaInicial";
import { obterAtendimentoPublico } from "@/features/suporte/queries/atendimento-publico";
import "./globals.css";
import { emissorAnunciado } from "@/features/emissor-fiscal/lib/publicacao";

// metadataBase no domínio canônico, padrão sem "SaaS" e sem meta keywords.
// Regras e textos em `features/seo`.
export const metadata: Metadata = montarMetadadosDoSite();

/**
 * `viewportFit: "cover"` é o que habilita `env(safe-area-inset-*)` no navegador
 * móvel. Sem ele os insets valem sempre 0 e qualquer ação colada na base fica
 * atrás da barra de gestos do iOS/Android. `maximumScale`/`userScalable` ficam
 * de fora de propósito: bloquear zoom é uma barreira de acessibilidade.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // O menu do cabeçalho vem do CMS. `AppChrome` e `NavigationNext` são
  // componentes de cliente e não consultam banco: a leitura acontece aqui, no
  // servidor, em cache etiquetado (`cms-navegacao`), e não lança — na falha,
  // ficam os links fixos. A apresentação do contato vem do CMS no servidor;
  // os links e os dados oficiais do rodapé continuam em `features/institucional`.
  const [navegacaoCabecalho, atendimento] = await Promise.all([listarMenuCabecalhoPublico(), obterAtendimentoPublico()]);

  // `data-scroll-behavior="smooth"` declara ao Next que a rolagem suave do
  // `globals.css` é intencional. Sem o atributo o roteador avisa a cada
  // navegação e desliga a suavização durante as transições de rota.
  return (
    <html
      lang="pt-BR"
      className="relative"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Tema salvo aplicado antes da pintura: sem cintilação de tema/logo. */}
        <ScriptTemaInicial />
      </head>
      <body className="antialiased">
        <Providers>
          <AppChrome mostrarEmissor={emissorAnunciado()} navegacaoCabecalho={navegacaoCabecalho} rodape={<Footer contato={atendimento.contato} />} rodapeHome={<Footer contato={null} />}>
            {children}
          </AppChrome>
        </Providers>
      </body>
    </html>
  );
}
