"use client";
import { useRef, useState } from "react";
import {
  BriefcaseBusiness,
  Car,
  Check,
  House,
  KeyRound,
  Sprout,
  Store,
  HeartHandshake,
  Ellipsis,
  CircleHelp,
  Minus,
  Scissors,
  LockKeyhole,
  ArrowRight,
  Truck,
  Landmark,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  caminho,
  perfis,
  perguntas,
  type Perfil,
  type Respostas,
} from "../lib/consulta";
import { inicial, calcular, type Entrada } from "../lib/receitas";
import { ajudas } from "../constants/conteudo";
import { Financeiro } from "./consulta/Financeiro";
import { Resultado, Compartilhar } from "./consulta/Resultado";
const icones = {
  emprego: BriefcaseBusiness,
  servico: Scissors,
  app: Car,
  aluguel: House,
  empresa: Store,
  inativo: HeartHandshake,
  rural: Sprout,
  venda: KeyRound,
  carga: Truck,
  cartorio: Landmark,
  outro: Ellipsis,
  nenhum: Minus,
  duvida: CircleHelp,
};
const exemplos: Partial<Record<Perfil, string>> = {
  servico: "Manicure, diarista, vendas e outros serviços",
  app: "Motorista, mototáxi e entregador",
  aluguel: "Casa, apartamento ou loja",
  carga: "Transporte autônomo de cargas",
  empresa: "Atividades faturadas no CNPJ",
  cartorio: "Responsável pelo cartório",
};
const ordem = Object.keys(icones) as Perfil[];
const escolha =
  "flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-foreground/25 p-3 text-left font-semibold transition-colors hover:border-primary aria-pressed:border-amber-600 aria-pressed:bg-primary/15 aria-pressed:ring-1 aria-pressed:ring-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none";
export function Consulta() {
  const [lista, selecionar] = useState<Perfil[]>([]);
  const [r, responder] = useState<Respostas>({});
  const [e, definir] = useState<Entrada>(inicial);
  const [passo, mudar] = useState(0);
  const [mais, expandir] = useState(false);
  const caixa = useRef<HTMLElement>(null);
  const fluxo = caminho(lista, r);
  const chave = fluxo[passo - 1];
  const atual = perguntas[chave];
  const fim = passo > fluxo.length;
  const calculo = calcular(lista, e);
  const pronto = passo === 0 ? lista.length > 0 : r[chave] !== undefined;
  function ir(n: number) {
    mudar(n);
    requestAnimationFrame(() => {
      caixa.current?.focus({ preventScroll: true });
      caixa.current?.scrollIntoView({ block: "start" });
    });
  }
  function voltar(n: number) {
    const mantidas = fluxo.slice(0, n);
    if (!mantidas.includes("receita")) definir(inicial);
    responder(Object.fromEntries(mantidas.map((k) => [k, r[k]])));
    ir(n);
  }
  function limpar() {
    selecionar([]);
    expandir(false);
    voltar(0);
  }
  function alternativa(k: Perfil) {
    const Icone = icones[k],
      ativo = lista.includes(k);
    return (
      <button
        type="button"
        key={k}
        data-perfil={k}
        className={escolha}
        aria-pressed={ativo}
        aria-label={perfis[k]}
        onClick={() =>
          selecionar((antes) =>
            antes.includes(k)
              ? antes.filter((v) => v !== k)
              : k === "nenhum"
                ? [k]
                : [...antes.filter((v) => v !== "nenhum"), k],
          )
        }
      >
        <Icone className="size-6 shrink-0 text-amber-700 dark:text-amber-400" />
        <span className="min-w-0 flex-1 text-sm">
          {perfis[k]}
          {exemplos[k] && (
            <span className="mt-1 block text-xs leading-snug font-normal text-foreground/80">
              {exemplos[k]}
            </span>
          )}
        </span>
        <span
          className={
            "grid size-5 shrink-0 place-items-center rounded-full border " +
            (ativo
              ? "border-transparent bg-primary text-slate-950"
              : "border-foreground/35")
          }
        >
          {ativo && <Check size={16} strokeWidth={3} />}
        </span>
      </button>
    );
  }
  return (
    <>
      {" "}
      <section
        id="consulta"
        ref={caixa}
        aria-labelledby="pergunta"
        tabIndex={-1}
        data-clarity-mask="true"
        // O indicador do Next em desenvolvimento ocupa os últimos 54 px da tela.
        className={
          (process.env.NODE_ENV === "development" ? "max-sm:mr-6 " : "") +
          "ph-no-capture min-w-0 scroll-mt-24 rounded-3xl border border-foreground/15 bg-card p-4 text-card-foreground shadow-xl shadow-slate-950/5 outline-none target:ring-2 target:ring-primary sm:p-7"
        }
      >
        {fim ? (
          <Resultado
            lista={lista}
            respostas={r}
            memoria={calculo.memoria}
            revisar={() => voltar(passo - 1)}
            limpar={limpar}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between text-sm font-semibold">
              <span>
                {passo ? "Pergunta " + (passo + 1) : "Consulta gratuita • 2027"}
              </span>
              <button
                type="button"
                onClick={limpar}
                className="flex min-h-11 items-center gap-1"
              >
                <RotateCcw size={15} />
                Reiniciar
              </button>
            </div>
            <progress
              className="mb-4 h-1.5 w-full rounded-full accent-amber-500"
              aria-label="Etapas respondidas"
              max={fluxo.length + 1}
              value={passo}
            />
            <div
              key={passo}
              className="space-y-4 motion-safe:animate-in motion-safe:fade-in"
            >
              <h2 id="pergunta" className="text-2xl font-bold tracking-tight">
                {!passo
                  ? "Como você ganha dinheiro atualmente?"
                  : chave === "receita" &&
                      lista.includes("app") &&
                      !lista.includes("servico")
                    ? "Quanto você recebeu com suas corridas ou entregas em 2027?"
                    : atual.titulo}
              </h2>
              {!passo ? (
                <>
                  <p>
                    Se você tem mais de uma fonte de renda, pode escolher mais
                    de uma opção.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ordem.slice(0, 8).map(alternativa)}
                  </div>
                  <button
                    type="button"
                    aria-expanded={mais}
                    aria-controls="outras"
                    className="w-full rounded-xl bg-muted/50 p-3 text-left text-sm font-semibold"
                    onClick={() => expandir(!mais)}
                  >
                    {mais ? "−" : "+"} Fretes, cartório, outras atividades ou
                    nenhuma dessas{" "}
                    {lista.filter((k) => ordem.slice(8, 12).includes(k))
                      .length > 0 && "✓"}
                  </button>
                  <div id="outras" hidden={!mais}>
                    {mais && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {ordem.slice(8, 12).map(alternativa)}
                      </div>
                    )}
                  </div>
                  {alternativa("duvida")}
                  <p className="text-sm" role="status">
                    {lista.length
                      ? lista.length +
                        (lista.length === 1
                          ? " opção marcada • "
                          : " opções marcadas • ") +
                        lista.map((k) => perfis[k]).join(", ")
                      : "Inclua também atividades extras e operações com imóveis. Marque cada renda uma vez."}
                  </p>
                </>
              ) : (
                <>
                  <p>{atual.ajuda}</p>
                  <details className="rounded-xl bg-muted/40 p-3 text-sm">
                    <summary className="cursor-pointer font-semibold">
                      Como descubro? Veja um exemplo
                    </summary>
                    <p className="pt-2">{ajudas[chave]}</p>
                  </details>
                  {chave === "receita" ? (
                    <Financeiro
                      lista={lista}
                      e={e}
                      memoria={calculo.memoria}
                      alterar={(v) => {
                        definir(v);
                        responder({ ...r, receita: calcular(lista, v).indice });
                      }}
                    />
                  ) : (
                    <div className="grid gap-3">
                      {atual.opcoes.map((o, i) => (
                        <button
                          key={o}
                          type="button"
                          aria-pressed={r[chave] === i}
                          onClick={() => responder({ ...r, [chave]: i })}
                          className={escolha}
                        >
                          {r[chave] === i && <Check size={20} />}
                          {o}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              <div className="flex flex-wrap gap-2">
                {passo > 0 && (
                  <Button
                    variant="outline"
                    className="h-12"
                    onClick={() => voltar(passo - 1)}
                  >
                    Voltar
                  </Button>
                )}
                <Button
                  type="button"
                  disabled={!pronto}
                  className="h-12 flex-1 whitespace-normal px-2"
                  onClick={() => ir(passo + 1)}
                >
                  {pronto && passo === fluxo.length
                    ? "Ver meu resultado"
                    : "Continuar"}
                  <ArrowRight />
                </Button>
              </div>
              <p className="flex items-center justify-center gap-2 text-xs">
                <LockKeyhole size={14} />
                Suas respostas ficam só nesta página.
              </p>
            </div>
          </>
        )}
      </section>
      {!fim && (
        <div className="lg:col-start-2">
          <Compartilhar antes />
        </div>
      )}
    </>
  );
}
