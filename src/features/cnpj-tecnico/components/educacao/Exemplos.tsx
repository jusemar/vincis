"use client";
import { useState } from "react";
import { pessoas, simular } from "../../lib/simulacao";
import { CircleCheck, ClipboardList, Search } from "lucide-react";
const estilos = {
  nao: {
    nome: "Sem indicação de obrigatoriedade",
    Icone: CircleCheck,
    cor: "bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
  },
  sim: {
    nome: "Com indicação de obrigatoriedade",
    Icone: ClipboardList,
    cor: "bg-orange-50 text-orange-950 dark:bg-orange-950 dark:text-orange-100",
  },
  rever: {
    nome: "Necessidade de análise complementar",
    Icone: Search,
    cor: "bg-blue-50 text-blue-950 dark:bg-blue-950 dark:text-blue-100",
  },
};
function Conclusao({
  tipo,
  motivos,
}: {
  tipo: keyof typeof estilos;
  motivos: string[];
}) {
  const { Icone, nome, cor } = estilos[tipo];
  return (
    <div className={"space-y-2 rounded-2xl p-4 " + cor}>
      <strong className="flex gap-2 leading-snug">
        <Icone className="size-6 shrink-0" />
        {nome}
      </strong>
      {motivos.map((m) => (
        <p key={m}>{m}</p>
      ))}
    </div>
  );
}
import { Memoria } from "../consulta/Financeiro";
import { Retrato } from "./Retrato";
function Exemplo({ i }: { i: number }) {
  const pessoa = pessoas[i];
  const [valor, mudar] = useState(String(pessoa.valor));
  const [meses, definir] = useState(12);
  const [quantidade, contar] = useState(2);
  const [ano, alterar] = useState(2026);
  const [salario, pagar] = useState("3000");
  const max = i === 4 ? 6000000 : i === 2 ? 600000 : 40000;
  const ok =
    Number(valor) > 0 &&
    Number(valor) <= max &&
    Number.isInteger(Number(valor)) &&
    Number(salario) >= 0 &&
    !!salario;
  const s = ok
    ? simular(i, Number(valor), meses, quantidade, ano, Number(salario))
    : null;
  const campo = "mt-1 w-full rounded-xl border bg-background p-3 text-base";
  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-24 shrink-0">
            <Retrato i={i} />
          </div>
          <div>
            <h3 className="text-xl font-bold">
              {pessoa.nome} • {pessoa.trabalho}
            </h3>
            {pessoa.historia}
          </div>
        </div>
        {i === 3 && (
          <label className="block">
            Salário mensal em R$
            <input
              className={campo}
              type="number"
              min={0}
              value={salario}
              onChange={(e) => pagar(e.target.value)}
            />
          </label>
        )}
        <label className="block">
          {i === 4
            ? "Receita rural de 2026"
            : i === 2
              ? "Aluguel anual"
              : "Trabalho por conta própria por mês"}{" "}
          em R$
          <input
            className={campo}
            type="number"
            min="1"
            max={max}
            value={valor}
            onChange={(e) => mudar(e.target.value)}
          />
        </label>
        <input
          type="range"
          className="w-full accent-amber-500"
          min="100"
          max={max}
          step={100}
          value={valor || 100}
          aria-label="Ajustar valor do exemplo"
          onChange={(e) => mudar(e.target.value)}
        />
        {i === 2 ? (
          <div className="flex gap-3">
            <label>
              Imóveis distintos
              <select
                className={campo}
                value={quantidade}
                onChange={(e) => contar(Number(e.target.value))}
              >
                {Array.from({ length: 10 }, (_, j) => (
                  <option key={j}>{j + 1}</option>
                ))}
              </select>
            </label>
            <label>
              Ano
              <select
                className={campo}
                value={ano}
                onChange={(e) => alterar(Number(e.target.value))}
              >
                <option>2026</option>
                <option>2027</option>
              </select>
            </label>
          </div>
        ) : (
          i !== 4 && (
            <label className="block">
              Meses com receita em 2027 • {meses}
              <input
                className="w-full accent-amber-500"
                type="range"
                min={1}
                max={12}
                value={meses}
                onChange={(e) => definir(Number(e.target.value))}
              />
            </label>
          )
        )}
      </div>
      <div
        className="min-w-0 space-y-3 rounded-2xl bg-background p-4"
        aria-live="polite"
      >
        {s ? (
          <>
            <Memoria itens={s.memoria} />
            {s.proporcao > 0 && (
              <>
                <progress
                  aria-label="Parcela do limite"
                  className="w-full accent-amber-500"
                  max={1}
                  value={Math.min(s.proporcao, 1)}
                />
                <small>
                  {(s.proporcao * 100).toLocaleString("pt-BR", {
                    maximumFractionDigits: 2,
                  })}
                  % do limite
                </small>
              </>
            )}
            <Conclusao tipo={s.tipo} motivos={s.motivos} />
            <p className="text-sm">{s.condicao}</p>
          </>
        ) : (
          <p>
            Use valores inteiros positivos até {max.toLocaleString("pt-BR")}{" "}
            reais no exemplo.
          </p>
        )}
        <a href="#consulta" className="inline-block font-bold underline">
          Ir para minha consulta ↑
        </a>
      </div>
    </div>
  );
}
export function Exemplos() {
  const [i, escolher] = useState(0);
  return (
    <section id="exemplos" className="scroll-mt-28">
      <h2 className="text-3xl font-bold tracking-tight">
        Veja como funciona na prática
      </h2>
      <p className="mt-2">
        Escolha uma pessoa e experimente mudar os valores. Esses exemplos
        fictícios não alteram sua consulta.
      </p>
      <div className="my-5 grid gap-2 min-[370px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {pessoas.map((p, j) => (
          <button
            key={p.nome}
            aria-pressed={j === i}
            onClick={() => escolher(j)}
            aria-label={p.nome + " — " + p.trabalho}
            className="flex items-center gap-2 rounded-2xl border border-foreground/15 bg-card p-2 text-left hover:border-primary aria-pressed:border-orange-500 aria-pressed:bg-orange-50 aria-pressed:ring-1 aria-pressed:ring-orange-500 dark:aria-pressed:bg-orange-950/60"
          >
            <span className="w-12 shrink-0 xl:w-14">
              <Retrato i={j} />
            </span>
            <span>
              <strong className="block">{p.nome}</strong>
              <span className="block text-sm leading-snug">{p.trabalho}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="rounded-3xl bg-muted/35 p-3 sm:p-6">
        <Exemplo key={i} i={i} />
      </div>
    </section>
  );
}
