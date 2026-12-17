import Image from "next/image";
import { useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Search,
  Printer,
  Copy,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { titulos, type Perfil, type Respostas } from "../../lib/consulta";
import { orientar } from "../../lib/orientacao";
import { publico, mensagem, contador, revisao } from "../../constants/fontes";
import { Memoria } from "./Financeiro";
import "./relatorio.css";
export function Compartilhar({ antes = false }: { antes?: boolean }) {
  const [aviso, dizer] = useState("");
  async function copiar() {
    try {
      await navigator.clipboard.writeText(publico);
      dizer("Link copiado. O endereço público funcionará após a publicação.");
    } catch {
      dizer(publico);
    }
  }
  return (
    <div
      id={antes ? "compartilhar-consulta" : "compartilhar"}
      className={
        antes
          ? "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/15 p-4"
          : "space-y-3 rounded-2xl bg-emerald-500/10 p-4"
      }
    >
      {antes ? (
        <strong>Conhece alguém que também precisa saber disso?</strong>
      ) : (
        <>
          <h3 className="text-lg font-bold">
            Conhece alguém que também pode ter essa dúvida?
          </h3>
          <p>
            Compartilhe a consulta gratuita. Suas respostas e seu resultado
            ficam de fora.
          </p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
        <a
          className="rounded-lg bg-emerald-800 px-4 py-3 text-white"
          target="_blank"
          rel="noreferrer"
          href={
            "https://wa.me/?text=" +
            encodeURIComponent(mensagem + " " + publico)
          }
        >
          WhatsApp
        </a>
        <Button variant="outline" onClick={copiar}>
          <Copy />
          Copiar link
        </Button>
        {typeof navigator !== "undefined" &&
          typeof navigator.share === "function" && (
            <Button
              variant="outline"
              onClick={() =>
                navigator
                  .share({ text: mensagem, url: publico })
                  .catch(() => dizer("Compartilhamento cancelado."))
              }
            >
              <Share2 />
              Compartilhar
            </Button>
          )}
      </div>
      <p role="status" className="break-all text-sm empty:hidden">
        {aviso}
      </p>
    </div>
  );
}
export function Resultado({
  lista,
  respostas,
  memoria,
  revisar,
  limpar,
}: {
  lista: Perfil[];
  respostas: Respostas;
  memoria: string[][];
  revisar: () => void;
  limpar: () => void;
}) {
  const o = orientar(lista, respostas);
  const Icone = { sim: ClipboardList, nao: CheckCircle2, rever: Search }[
    o.tipo
  ];
  const [data] = useState(() => new Date().toLocaleDateString("pt-BR"));
  return (
    <div className="space-y-5">
      <div id="parecer-cnpj" className="space-y-5">
        <div className="hidden print:block">
          <Image
            unoptimized
            loading="eager"
            src="/images/logos/logo-tema-claro.webp"
            width={100}
            height={36}
            alt="Vincis"
          />
          <h1>Resultado da consulta de CNPJ técnico</h1>Consulta de {data} • Ano
          de referência 2027
        </div>
        <div className="rounded-2xl border border-primary/60 bg-primary/10 p-4">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Icone />
            Sua orientação • 2027
          </span>
          <h2 className="my-2 text-2xl font-bold leading-tight" id="pergunta">
            {titulos[o.tipo]}
          </h2>
          <p>{o.resumo}</p>
        </div>
        <section>
          <h3>Entenda o motivo</h3>
          {o.detalhes.map((d) => (
            <div key={d.nome} className="mt-3 border-l-2 border-primary pl-3">
              <strong>{d.nome}</strong>
              {d.motivos.map((m) => (
                <p key={m}>{m}</p>
              ))}
            </div>
          ))}
        </section>
        <section>
          <h3>Como chegamos ao resultado</h3>
          {memoria.length > 0 && <Memoria itens={memoria} />}
          {respostas.receita === 2 && (
            <p>
              Receita efetiva ainda não confirmada. Uma estimativa não define a
              faixa.
            </p>
          )}
          {o.detalhes
            .flatMap((d) => d.condicoes)
            .map(([k, v]) => (
              <p key={k} className="mt-2 text-sm">
                {k} <b>{v}</b>
              </p>
            ))}
          {!o.detalhes.some((d) => d.condicoes.length) && (
            <p>Consideramos as atividades acima, sem estimar valores.</p>
          )}
        </section>
        <section>
          <h3>O que fazer agora?</h3>
          {o.passos.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <div className="my-3 flex flex-wrap gap-3 text-sm font-semibold">
            {Object.entries(o.links).map(([k, v]) => (
              <a
                key={k}
                className="underline"
                href={v}
                target="_blank"
                rel="noreferrer"
              >
                {k}
              </a>
            ))}
          </div>
          <p className="text-sm">
            LC 214/2025, arts. {o.artigos} • Decreto 12.955/2026, art. 105 •
            Revisão em {revisao}
          </p>
        </section>
        <div className="flex items-center gap-3 border-t pt-3 text-sm">
          <Image
            unoptimized
            loading="eager"
            className="hidden print:block"
            width={91}
            height={91}
            alt="Nova consulta"
            src="/images/cnpj-tecnico/consulta.png"
          />
          <div>
            <p className="hidden print:block">
              <b>Vincis • Nova consulta</b> <a href={publico}>{publico}</a>
            </p>
            Orientação baseada nas suas respostas e nas regras consultadas pela
            Vincis. Casos específicos podem exigir análise profissional. Sem
            valor de certidão oficial.
          </div>
        </div>
      </div>
      <div className="grid gap-3">
        <Button
          className="min-h-12 h-auto whitespace-normal"
          onClick={() => window.print()}
        >
          <Printer />
          Salvar resultado em PDF
        </Button>
        <p className="text-xs">
          Na impressão, escolha Salvar como PDF e desative os cabeçalhos e
          rodapés do navegador.
        </p>
        <Button
          variant="outline"
          className="h-auto whitespace-normal"
          onClick={revisar}
        >
          Revisar minhas respostas
        </Button>
        <button className="min-h-11 underline" onClick={limpar}>
          Fazer nova consulta
        </button>
      </div>
      <Compartilhar />
      <a className="block text-center font-semibold underline" href={contador}>
        Encontrar um contador
      </a>
    </div>
  );
}
