import {
  avaliar,
  caminho,
  perfis,
  perguntas,
  type Perfil,
  type Respostas,
} from "./consulta";
import { fontes, inscricao } from "../constants/fontes";
export function orientar(lista: Perfil[], r: Respostas) {
  const geral = avaliar(lista, r);
  const trabalho: Perfil[] = lista.filter(
    (p) => p === "app" || p === "servico",
  );
  // As duas receitas usam uma única faixa. As demais atividades têm explicações independentes.
  const grupos = lista.filter((p) => !trabalho.includes(p)).map((p) => [p]);
  if (trabalho.length) grupos.unshift(trabalho);
  const detalhes = grupos.map((grupo) => {
    const etapas = caminho(grupo, r);
    const respostas = Object.fromEntries(etapas.map((k) => [k, r[k]]));
    const resultado = avaliar(grupo, respostas);
    if (grupo === trabalho && lista.includes("empresa") && r.livre === 0) {
      resultado.tipo = "rever";
      resultado.motivos = [
        "Confirme se a participação na empresa impede a dispensa do nanoempreendedor.",
      ];
    }
    return {
      nome: grupo.map((k) => perfis[k]).join(" + "),
      ...resultado,
      condicoes: etapas
        .filter((k) => k !== "receita")
        .map((k) => [perguntas[k].titulo, perguntas[k].opcoes[r[k]!]]),
    };
  });
  const causas = detalhes.filter((d) => d.tipo === "sim").map((d) => d.nome);
  const resumo = causas.length
    ? "A indicação vem da atividade que você marcou como “" +
      causas.join("” e “") +
      "”." +
      (lista.includes("emprego") ? " O salário ficou fora do cálculo." : "")
    : geral.tipo === "rever"
      ? "Algumas informações precisam de confirmação antes de concluir."
      : "Pelas condições informadas, não identificamos necessidade de uma nova inscrição.";
  const passos: string[] = [];
  const links: Record<string, string> = {};
  if (geral.tipo === "sim") {
    passos.push(
      "Para quem já se enquadra, a exigência começa em 1º de janeiro de 2027. Confirme desde quando a regra vale para você e se já tem o cadastro correto. A inscrição na Receita é gratuita.",
    );
    if (lista.includes("rural"))
      passos.push(
        "Para a produção rural, consulte o Coletor Nacional no Portal de Serviços da Receita.",
      );
    if (lista.includes("carga"))
      passos.push(
        "Confirme a disponibilidade do cadastro específico de transportador na Receita.",
      );
    if (
      detalhes.some(
        (d, i) =>
          d.tipo === "sim" &&
          !grupos[i].some((k) => k === "rural" || k === "carga"),
      )
    )
      links["Solicitar inscrição na Receita"] = inscricao;
  }
  if (detalhes.some((d) => d.tipo === "rever"))
    passos.push(
      "Confira os pontos pendentes nos documentos da atividade e consulte a Receita ou um contador.",
    );
  if (geral.tipo === "nao")
    passos.push(
      "Refaça a consulta se mudar de atividade ou aumentar sua receita.",
    );
  if (
    lista.includes("rural") ||
    lista.includes("venda") ||
    lista.includes("aluguel")
  )
    passos.push(
      "A análise dessas operações considera a entrada em 2027. Mudanças durante o ano exigem nova avaliação.",
    );
  links["Receita Federal"] = fontes["Receita Federal"];
  links["LC 214/2025"] = fontes["LC 214 • Câmara"];
  const artigos = ["21", "26"];
  if (lista.includes("rural")) artigos.push("164–166");
  if (lista.includes("carga")) artigos.push("169");
  if (lista.includes("venda") || lista.includes("aluguel")) artigos.push("251");
  return {
    tipo: geral.tipo,
    detalhes,
    resumo,
    passos,
    links,
    artigos: artigos.join(", "),
  };
}
