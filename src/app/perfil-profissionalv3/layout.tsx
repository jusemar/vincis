import type { Metadata } from "next";
import { METADADOS_PAGINA_DEMONSTRACAO } from "@/features/seo";

/**
 * `/perfil-profissionalv3` é só demonstração (conteúdo fictício): continua abrindo, mas fica
 * fora do índice (`noindex, follow`). A página é componente de cliente; este
 * layout de servidor existe só para os metadados e não adiciona elementos.
 */
export const metadata: Metadata = METADADOS_PAGINA_DEMONSTRACAO;

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
