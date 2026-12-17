import {
  avaliar,
  limite,
  moeda,
  faixa,
  calcularReceita,
  type Perfil,
  type Respostas,
} from "./consulta";
import { calcular, inicial } from "./receitas";
export const pessoas = [
  {
    nome: "Maria",
    trabalho: "Manicure",
    valor: 3500,
    cor: "#9f3862",
    historia: "Atende clientes por conta própria, em casa.",
  },
  {
    nome: "João",
    trabalho: "Entregador",
    valor: 15000,
    cor: "#03636c",
    historia: "Faz entregas de bens pelo aplicativo, sem fretes de carga.",
  },
  {
    nome: "Ana",
    trabalho: "Proprietária de imóveis",
    valor: 180000,
    cor: "#5344a3",
    historia: "Aluga imóveis próprios, sem coproprietários.",
  },
  {
    nome: "Carlos",
    trabalho: "Empregado e autônomo",
    valor: 5000,
    cor: "#1d5591",
    historia: "Tem emprego fixo e também atende clientes como eletricista.",
  },
  {
    nome: "Pedro",
    trabalho: "Produtor rural",
    valor: 780000,
    cor: "#367650",
    historia:
      "Produtor independente durante todo o ano, sem opção pelo regime regular e sem participação em outras produtoras.",
  },
];
export function simular(
  i: number,
  valor: number,
  meses: number,
  imoveis: number,
  ano: number,
  salario: number,
) {
  let perfis: Perfil[] = [];
  let r: Respostas = {};
  let memoria: string[][] = [];
  let proporcao = 0;
  let condicao = "";
  if (i === 2) {
    perfis = ["aluguel"];
    // A referência de outubro não comprova o limite definitivo do exercício.
    r =
      ano !== 2026
        ? { quantidade: 2 }
        : imoveis < 4
          ? { quantidade: 1 }
          : { quantidade: 0, alugueis: 2 };
    condicao =
      ano !== 2026
        ? "A entrada em 2027 considera 2026. Operações no próprio ano exigem outra análise."
        : "Com quatro ou mais imóveis, é preciso também superar o limite atualizado. R$ 260,5 mil era a referência em outubro de 2026. Confirme a correção antes de decidir.";
    memoria = [
      [
        "Quantidade mínima de quatro imóveis",
        imoveis >= 4 ? "Atingida" : "Não atingida",
      ],
      ["Receita anual de " + ano, moeda.format(valor)],
      ["Limite corrigido", "A confirmar"],
    ];
  } else if (i === 4) {
    perfis = ["rural"];
    r = { opcao: 1, campo: 2 };
    condicao =
      "A base de R$ 3,6 milhões tem correção anual. Compare o total de 2026 com o valor oficial corrigido. Abaixo dele, nas condições de Pedro, a dispensa vai até 31/12/2028.";
    memoria = [
      ["Produção de 2026", moeda.format(valor)],
      ["Limite anual corrigido", "A confirmar"],
    ];
  } else {
    perfis = i === 1 ? ["app"] : i === 3 ? ["emprego", "servico"] : ["servico"];
    const bruto = valor * meses;
    const conta = calcular(perfis, {
      ...inicial,
      servico: String(bruto),
      app: String(bruto),
    });
    const total = calcularReceita(
      i === 1 ? "0" : String(bruto),
      i === 1 ? String(bruto) : "0",
      "ano",
    );
    proporcao = (total?.quartos ?? 0) / (limite * 4);
    r = {
      habitual: 0,
      regular: 1,
      receita: conta.indice,
      ...(conta.indice === 0 ? { permitida: 0, livre: 0 } : {}),
    };
    memoria = [
      ["Bruto mensal × meses", moeda.format(valor) + " × " + meses],
      ...conta.memoria,
    ];
    if (i === 3)
      memoria.unshift(["Salário mensal fora da conta", moeda.format(salario)]);
    condicao =
      "Exemplo com recebimentos iguais nos meses indicados de 2027, atividade já existente e permitida, sem MEI, impedimentos ou opção regular. O limite exige receita inferior a " +
      faixa +
      ".";
  }
  return { memoria, proporcao, condicao, ...avaliar(perfis, r) };
}
