import { inicial, formatarCampo, type Entrada } from "../../lib/receitas";
import type { Perfil } from "../../lib/consulta";
export function Memoria({ itens }: { itens: string[][] }) {
  return (
    <dl className="divide-y rounded-xl bg-muted/40 px-4 text-sm">
      {itens.map(([k, v]) => (
        <div key={k} className="flex flex-wrap justify-between gap-1 py-2">
          <dt>{k}</dt>
          <dd className="font-bold tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Financeiro({
  lista,
  e,
  alterar,
  memoria,
}: {
  lista: Perfil[];
  e: Entrada;
  alterar: (v: Entrada) => void;
  memoria: string[][];
}) {
  return (
    <div className="space-y-4">
      {lista.includes("app") && (
        <p className="rounded-xl bg-primary/10 p-3">
          Você não precisa fazer contas. Vamos considerar 25% do transporte
          privado individual de passageiros e da entrega de bens, com ou sem
          aplicativo. Não inclua fretes nem repita esses ganhos em outros
          serviços.
        </p>
      )}
      {lista.includes("app") && lista.includes("servico") && (
        <p>
          Se você marcou trabalho por conta própria só pelas corridas ou
          entregas, preencha os demais serviços com zero. Use os totais anuais
          se trabalhou períodos diferentes.
        </p>
      )}
      <label className="block font-semibold">
        O que você sabe informar?
        <select
          className="mt-2 w-full rounded-xl border bg-background p-3"
          value={e.modo}
          onChange={(ev) => alterar({ ...inicial, modo: ev.target.value })}
        >
          <option value="ano">Total recebido em 2027</option>
          <option value="mes">Média mensal estimada</option>
          <option value="duvida">Não sei informar</option>
        </select>
      </label>
      {e.modo !== "duvida" && (
        <>
          {(["app", "servico"] as const)
            .filter((k) => lista.includes(k))
            .map((k) => (
              <label key={k} className="block font-medium">
                {k === "app"
                  ? "Corridas e entregas"
                  : "Outros serviços e vendas"}{" "}
                • {e.modo === "mes" ? "média mensal" : "bruto anual"}
                <span className="mt-1 flex items-center gap-2 rounded-xl border bg-background px-4 focus-within:ring-2 focus-within:ring-primary">
                  R$
                  <input
                    autoComplete="off"
                    inputMode="decimal"
                    className="min-w-0 flex-1 bg-transparent py-3 outline-none"
                    placeholder="0,00"
                    maxLength={16}
                    value={e[k]}
                    onChange={(ev) => alterar({ ...e, [k]: ev.target.value })}
                    onBlur={() => alterar({ ...e, [k]: formatarCampo(e[k]) })}
                  />
                </span>
              </label>
            ))}
          {e.modo === "mes" && (
            <label className="block">
              Meses trabalhados em 2027
              <select
                className="ml-2 rounded-lg border bg-background p-2"
                value={e.meses}
                onChange={(ev) => alterar({ ...e, meses: ev.target.value })}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
            </label>
          )}
          {memoria.length ? (
            <Memoria itens={memoria} />
          ) : (
            <p role="status" className="text-sm">
              Preencha os campos com valores em reais, por exemplo 1500,50. Se
              ainda não sabe, selecione “Não sei informar”.
            </p>
          )}
          {e.modo === "mes" && (
            <p className="text-sm">
              Esta projeção ajuda a planejar. Só o total efetivo permite
              confirmar a faixa.
            </p>
          )}
        </>
      )}
    </div>
  );
}
