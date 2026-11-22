import type { Metadata } from "next";
import { metadadosDaPaginaInstitucional } from "@/features/seo";

/**
 * Metadados de `/como-funciona` (Como funciona).
 *
 * A página é componente de cliente (`"use client"`) e não pode exportar
 * `metadata`; este layout de servidor existe só para isso e não adiciona
 * nenhum elemento ao HTML — devolve a página como está.
 */
export const metadata: Metadata = metadadosDaPaginaInstitucional("/como-funciona");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
