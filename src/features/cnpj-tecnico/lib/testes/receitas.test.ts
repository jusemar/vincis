import { test } from "node:test";
import assert from "node:assert/strict";
import { calcular, inicial, formatarCampo } from "../receitas";
import { avaliar, calcularReceita, caminho } from "../consulta";
import { orientar } from "../orientacao";
import { simular } from "../simulacao";
for (const [bruto, esperado] of [
  [60000, 15000],
  [120000, 30000],
  [180000, 45000],
  [220000, 55000],
  [240000, 60000],
]) {
  test("Corridas e entregas, bruto de " + bruto, () => {
    const resultado = calcularReceita("0", String(bruto), "ano");
    assert.equal(resultado?.quartos, esperado * 400);
    assert.equal(
      calcular(["emprego", "app"], { ...inicial, app: String(bruto) }).indice,
      esperado < 55000 ? 0 : 1,
    );
  });
}
test("Somar corridas e entregas variáveis, mesmo em meses sem recebimento", () => {
  const meses = [0, 10001, 23000, 0, 7, 15, 0, 40, 3400, 0, 100, 1];
  const soma = meses.reduce((s, n) => s + n, 0);
  assert.equal(
    calcularReceita("0", String(soma), "ano")?.quartos,
    meses.reduce((s, n) => s + n * 100, 0),
  );
});
test("Não aplica o desconto a serviços, salário ou frete", () => {
  assert.equal(
    calcular(["app", "servico", "carga", "emprego"], {
      ...inicial,
      servico: "25.000,00",
      app: "120000",
    }).indice,
    1,
  );
  assert.equal(
    calcular(["servico"], { ...inicial, servico: "30000", app: "120000" })
      .indice,
    0,
  );
  assert.deepEqual(caminho(["carga"], {}), ["frete"]);
});
test("Estimativa parcial identifica meses sem determinar a faixa", () => {
  const c = calcular(["app"], {
    ...inicial,
    modo: "mes",
    meses: "3",
    app: "20.000,00",
  });
  assert.equal(c.indice, 2);
  assert.match(JSON.stringify(c.memoria), /15.000,00/);
  for (const meses of ["0", "13", "1.5"])
    assert.equal(
      calcular(["app"], { ...inicial, modo: "mes", meses, app: "10" }).indice,
      undefined,
    );
});
test("Faixas sem arredondar as frações", () => {
  for (const [app, indice] of [
    ["219.999,99", 0],
    ["220.000,00", 1],
    ["220.000,01", 1],
  ] as const)
    assert.equal(calcular(["app"], { ...inicial, app }).indice, indice);
});
test("Valores brasileiros e entradas inválidas", () => {
  assert.match(formatarCampo("120000"), /120.000,00/);
  for (const app of ["1.1", "999,999", "-2", "", "0", "2e3"])
    assert.equal(calcular(["app"], { ...inicial, app }).indice, undefined);
});
test("Relatório atribui a indicação somente às entregas", () => {
  const o = orientar(["emprego", "app"], {
    habitual: 0,
    regular: 1,
    receita: 1,
  });
  assert.deepEqual(
    o.detalhes.map((d) => d.tipo),
    ["sim", "nao"],
  );
  assert.doesNotMatch(o.passos.join(" "), /rural|imóveis/);
});
test("Exemplos usam as mesmas condições da consulta", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((i) => simular(i, 5000, 12, 2, 2026, 3000).tipo),
    ["sim", "nao", "nao", "sim", "rever"],
  );
  assert.equal(simular(2, 400000, 12, 4, 2026, 0).tipo, "rever");
  assert.equal(simular(2, 400000, 12, 2, 2027, 0).tipo, "rever");
});
test("Produtor integrado e casos especiais", () => {
  assert.equal(avaliar(["rural"], { opcao: 1, campo: 3 }).tipo, "nao");
  assert.equal(avaliar(["rural"], { opcao: 1, campo: 2 }).tipo, "rever");
  assert.equal(
    avaliar(["rural", "cartorio"], { opcao: 1, campo: 3 }).tipo,
    "sim",
  );
});
test("Dúvida na ocupação não apaga obrigação independente", () => {
  const r = { habitual: 0, regular: 1, receita: 0, permitida: 2 };
  assert.equal(avaliar(["servico"], r).tipo, "rever");
  assert.equal(avaliar(["servico", "venda"], { ...r, vendas: 0 }).tipo, "sim");
});
