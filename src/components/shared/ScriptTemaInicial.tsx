import { CHAVE_TEMA } from "@/constants/tema";

/**
 * Aplica o tema salvo em `<html data-theme>` antes da primeira pintura.
 *
 * Sem isto o servidor sempre entrega o tema claro e o `ThemeProvider` só troca
 * depois da hidratação: no tema escuro, a página — e a logo clara — piscavam
 * por um instante. O script é síncrono, minúsculo e não toca no estado React
 * (o `<html>` já tem `suppressHydrationWarning`). Só lê a preferência do
 * próprio navegador; nenhum dado vem de entrada externa.
 */
const SCRIPT = `try{document.documentElement.setAttribute("data-theme",localStorage.getItem(${JSON.stringify(
  CHAVE_TEMA,
)})==="dark"?"dark":"light")}catch(e){}`;

export function ScriptTemaInicial() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
