"use client";

import { useState } from "react";
import { ArrowRight, Building2, Check, Cloud, FileKey2, Fingerprint, GitCompare, ShieldCheck, Usb, UserRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

const perfis = [
  ["e-CNPJ", "Pessoa Jurídica", Building2],
  ["e-CPF", "Pessoa Física", UserRound],
] as const;

const modelos = {
  A1: [FileKey2, "Arquivo digital", "Instale no computador ou importe em um sistema compatível."],
  "A3 Nuvem": [Cloud, "Nuvem", "Autorize assinaturas pelo celular sem carregar mídia física."],
  "A3 Token/cartão": [Usb, "Mídia física", "Conecte a mídia ao computador para assinar. Mídia e frete inclusos. Leitora não inclusa."],
} as const;

type Perfil = typeof perfis[number][0];
type Oferta = { tipo: keyof typeof modelos; precos: Record<number, number> };

// Preço total em centavos por validade em meses.
const catalogo: Record<Perfil, Oferta[]> = {
  "e-CNPJ": [
    { tipo: "A1", precos: { 12: 10387 } },
    { tipo: "A3 Token/cartão", precos: { 12: 27287, 24: 29887 } },
  ],
  "e-CPF": [
    { tipo: "A1", precos: { 12: 9087 } },
    { tipo: "A3 Nuvem", precos: { 4: 5187, 12: 10387, 24: 12987 } },
    { tipo: "A3 Token/cartão", precos: { 12: 25987, 24: 28587 } },
  ],
};

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const opcao = "flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:ring-1 aria-pressed:ring-primary";

export function Vitrine() {
  const [perfil, perfilAtual] = useState<Perfil>("e-CNPJ");
  const [indice, selecionar] = useState(0);
  const [prazo, definirPrazo] = useState(12);
  const [comparar, abrir] = useState(false);
  const ofertas = catalogo[perfil];
  const { tipo, precos } = ofertas[indice];
  const [, meio, uso] = modelos[tipo];
  const meses = prazo in precos ? prazo : Number(Object.keys(precos)[0]);

  function escolher(i: number, validade = 12) {
    selecionar(i);
    definirPrazo(validade);
  }

  return (
    <section id="aquisicao" className="grid scroll-mt-28 overflow-hidden rounded-3xl border bg-card shadow-lg lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-6 p-5 sm:p-9">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Escolha seu certificado digital</h1>
        <div className="grid grid-cols-2 gap-2">
          {perfis.map(([id, nome, Icon]) => (
            <button key={id} aria-pressed={perfil === id} className={opcao + " flex-col sm:flex-row"}
              onClick={() => { perfilAtual(id); escolher(0); }}>
              <Icon size={21} />
              <span>{nome}<small className="block text-muted-foreground">{id}</small></span>
            </button>
          ))}
        </div>
        <fieldset>
          <legend className="mb-3 font-semibold">Tipo de certificado</legend>
          <div className="grid gap-2">
            {ofertas.map(({ tipo: id }, i) => {
              const [Icon, formato] = modelos[id];
              return (
                <button key={id} className={opcao} aria-pressed={i === indice} onClick={() => escolher(i)}>
                  <Icon size={19} /> {id}
                  <span className="ml-auto text-xs text-muted-foreground">{formato}</span>
                  {i === indice && <Check size={16} />}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-3 font-semibold">Validade</legend>
          <div className="flex flex-wrap gap-2">
            {Object.keys(precos).map(m => (
              <button className={opcao} key={m} aria-pressed={meses === +m} onClick={() => definirPrazo(+m)}>{m} meses</button>
            ))}
          </div>
        </fieldset>
        <button className="flex items-center gap-2 text-sm font-semibold underline underline-offset-4"
          aria-expanded={comparar} aria-controls="comparativo" onClick={() => abrir(!comparar)}>
          <GitCompare size={18} /> {comparar ? "Fechar comparação" : "Comparar certificados"}
        </button>
        <div hidden={!comparar} id="comparativo">
          {ofertas.map(({ tipo: id, precos: valores }, i) => (
            <div key={id} className="space-y-2 border-t py-3 text-sm">
              <strong>{perfil} {id}</strong>
              <p className="text-muted-foreground">{modelos[id][2]}</p>
              {Object.entries(valores).map(([m, valor]) => (
                <button key={m} className="flex w-full justify-between rounded-lg bg-muted p-2 hover:bg-primary/20"
                  onClick={() => { escolher(i, +m); abrir(false); document.getElementById("resumo")?.focus(); }}>
                  {m} meses <span>{moeda.format(valor / 100)} →</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div id="resumo" tabIndex={-1} className="scroll-mt-28 bg-[#101c32] p-5 text-white sm:p-9">
        <div aria-live="polite" aria-atomic="true">
          <div key={perfil + tipo + meses} className="relative isolate overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-[#34527b] to-[#091328] p-5 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 sm:p-7">
            <svg aria-hidden="true" viewBox="0 0 480 220" preserveAspectRatio="none" className="absolute inset-0 -z-10 size-full">
              {Array.from({ length: 36 }, (_, i) => (
                <path key={i} d={`M 0 ${180+i*3} C 240 250 290 ${200-i*6} 490 ${15+i*4}`} fill="none" stroke="#ffc85a" opacity=".45" strokeWidth=".7" />
              ))}
            </svg>
            <div className="flex items-center gap-2 text-xs font-bold tracking-[.24em]"><ShieldCheck className="text-primary"/> VINCIS</div>
            <Fingerprint className="absolute right-5 top-5 size-16 text-amber-200" strokeWidth={1}/>
            <h2 className="mt-10 text-2xl font-semibold">{perfil} {tipo}</h2>
            <p className="mt-1 text-sm">{meio} · {meses} meses</p>
          </div>
          <div className="my-5 space-y-2 text-sm leading-relaxed text-slate-200">
            {perfil === "e-CNPJ" && tipo === "A1" && <p className="font-semibold text-amber-300">Recomendado para empresas que emitem notas fiscais com certificado digital.</p>}
            <p>{uso}</p>
            <p>Assine documentos em {perfil === "e-CPF" ? "seu nome" : "nome da empresa"}.</p>
          </div>
          <p className="border-t border-white/20 pt-4 text-sm text-slate-300">Valor total · {meses} meses</p>
          <p className="mt-1 text-4xl font-bold tracking-tight">{moeda.format(precos[meses] / 100)}</p>
        </div>
        <a href="/contato" className={buttonVariants({ size: "lg", className: "mt-5 w-full px-2" })}>
          Consultar disponibilidade <ArrowRight size={16} />
        </a>
        <p className="mt-3 text-center text-xs text-slate-300">A compra pela Vincis ainda não está disponível.</p>
      </div>
    </section>
  );
}
