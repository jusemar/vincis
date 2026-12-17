import { calcularReceita, moeda, faixa, type Perfil } from "./consulta";
export const inicial = { modo: "ano", meses: "12", app: "", servico: "" };
export type Entrada = typeof inicial;
export function reais(centavos: number) {
  return moeda.format(centavos / 100);
}
// Valida a posição dos separadores antes de retirar os pontos de milhar.
function normalizar(s: string) {
  return /^(?:\d{1,9}|\d{1,3}(?:\.\d{3}){1,2})(?:,\d{1,2})?$/.test(s.trim())
    ? s.trim().replaceAll(".", "")
    : "";
}
export function formatarCampo(s: string) {
  const n = normalizar(s);
  return n
    ? Number(n.replace(",", ".")).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
      })
    : s;
}
export function calcular(p: Perfil[], e: Entrada) {
  const memoria: [string, string][] = [];
  if (e.modo === "duvida") return { indice: 2, memoria };
  const mensal = e.modo === "mes";
  const meses = mensal ? Number(e.meses) : 1;
  const app = p.includes("app"),
    servico = p.includes("servico");
  const c = calcularReceita(
    servico ? normalizar(e.servico) : "0",
    app ? normalizar(e.app) : "0",
    mensal ? "mes" : "ano",
    meses,
  );
  if (!c || !c.quartos) return { indice: undefined, memoria };
  if (mensal) {
    if (app)
      memoria.push([
        "Média mensal de corridas e entregas",
        reais(c.brutoApp / meses),
      ]);
    if (servico)
      memoria.push([
        "Média dos demais serviços e vendas",
        reais(c.brutoServico / meses),
      ]);
    memoria.push(["Meses trabalhados", String(meses)]);
  }
  // Mostra as frações exatas para que o PDF explique a decisão mesmo junto ao corte.
  const exato = (q: number) =>
    q % 4
      ? new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: "BRL",
          minimumFractionDigits: 4,
        }).format(q / 400)
      : reais(q / 4);
  if (app)
    memoria.push(
      ["Corridas e entregas • bruto anual", reais(c.brutoApp)],
      ["Parcela considerada (25%)", exato(c.brutoApp)],
    );
  if (servico)
    memoria.push([
      "Outros serviços e vendas • anual (100%)",
      reais(c.brutoServico),
    ]);
  memoria.push(
    [
      mensal ? "Estimativa anual" : "Receita anual considerada",
      exato(c.quartos),
    ],
    ["Para ser nanoempreendedor", "Menos de " + faixa],
  );
  return { indice: mensal ? 2 : c.abaixo ? 0 : 1, memoria };
}
