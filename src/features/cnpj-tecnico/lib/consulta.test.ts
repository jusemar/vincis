import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avaliar,
  calcularReceita,
  caminho,
  estimar,
  type Perfil,
  type Respostas,
} from "./consulta";

const habitual = { habitual: 0, regular: 1 };
const pequeno = { ...habitual, receita: 0, permitida: 0, livre: 0 };
const casos: [Perfil[], Respostas, string][] = [
  [["emprego", "inativo", "empresa"], {}, "nao"],
  [["carga"], { frete: 1 }, "nao"],
  [["carga"], { frete: 0 }, "sim"],
  [["carga"], { frete: 2 }, "rever"],
  [["cartorio", "carga"], { frete: 1 }, "sim"],
  [["nenhum"], {}, "nao"],
  [["duvida"], {}, "rever"],
  [["emprego", "outro"], {}, "rever"],
  [["servico"], { habitual: 1 }, "nao"],
  [["servico"], { habitual: 2 }, "rever"],
  [["servico"], { habitual: 0, regular: 0 }, "sim"],
  [["servico"], pequeno, "nao"],
  [["app", "servico"], pequeno, "nao"],
  [["app", "empresa"], pequeno, "rever"],
  [["servico"], { ...pequeno, livre: 1 }, "sim"],
  [["servico"], { ...pequeno, livre: 2 }, "rever"],
  [["servico"], { ...habitual, receita: 0, permitida: 1 }, "sim"],
  [["servico"], { ...habitual, receita: 1 }, "sim"],
  [["app"], { ...pequeno, receita: 2 }, "rever"],
  [
    ["app", "emprego", "aluguel"],
    { ...pequeno, quantidade: 0, alugueis: 0 },
    "sim",
  ],
  [["app", "aluguel"], { ...habitual, receita: 1, quantidade: 2 }, "sim"],
  [["aluguel"], { quantidade: 1 }, "nao"],
  [["aluguel"], { quantidade: 0, alugueis: 1 }, "nao"],
  [["aluguel"], { quantidade: 0, alugueis: 2 }, "rever"],
  [["venda"], { vendas: 0 }, "sim"],
  [["venda"], { vendas: 1, obras: 0 }, "sim"],
  [["venda"], { vendas: 1, obras: 1 }, "nao"],
  [["venda"], { vendas: 2 }, "rever"],
  [["rural"], { opcao: 0 }, "sim"],
  [["rural"], { opcao: 1, campo: 0 }, "nao"],
  [["rural"], { opcao: 1, campo: 1 }, "sim"],
  [["rural"], { opcao: 1, campo: 2 }, "rever"],
  [[], {}, "rever"],
  [["nenhum", "app"], {}, "rever"],
  [["app"], { habitual: 4 }, "rever"],
  [["app"], { habitual: 1, regular: 1 }, "rever"],
  [["app"], {}, "rever"],
];
for (const [i, [lista, r, tipo]] of casos.entries())
  test(`Cenário ${i + 1} • ${lista} • ${tipo}`, () =>
    assert.equal(avaliar(lista, r).tipo, tipo));
test("Alteração elimina etapas dispensáveis", () =>
  assert.deepEqual(caminho(["app", "venda"], { ...pequeno, habitual: 1 }), [
    "habitual",
    "vendas",
  ]));
test("Estimativa mensal ponderada nos centavos ao redor do limite", () => {
  for (const [valor, esperado] of [
    ["10000,01", "54.999,99"],
    ["10000,02", "55.000,02"],
    ["10000,03", "55.000,05"],
  ])
    assert.equal(estimar("2083,33", valor)?.split(/\s/).pop(), esperado);
  assert.match(estimar("0", "15000")!, /45\.000,00/);
  for (const invalido of ["-1", "1.5", "1,001", "NaN", "1e5", ""])
    assert.equal(estimar(invalido, "0"), null);
});

test("Receita anual exata, inclusive frações de centavo das plataformas", () => {
  for (const [servico, app, abaixo] of [
    ["54999,99", "0", true],
    ["55000", "0", false],
    ["55000,01", "0", false],
    ["0", "219999,99", true],
    ["0", "220000", false],
    ["0", "220000,01", false],
    ["30000", "100000", false],
  ] as const)
    assert.equal(calcularReceita(servico, app, "ano")?.abaixo, abaixo);
});
