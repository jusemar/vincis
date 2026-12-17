"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, ArrowRight } from "lucide-react";
import { Retrato } from "./Retrato";
const cenas = [
  ["Você já tem um CPF.", "Ele identifica você como pessoa física."],
  [
    "João também faz entregas.",
    "O trabalho por conta própria pode entrar nas novas regras de impostos sobre o consumo, chamadas IBS e CBS.",
  ],
  [
    "É preciso conferir a atividade.",
    "O tipo de serviço, a frequência e a receita ajudam a definir se é necessário um cadastro adicional.",
  ],
  [
    "O CPF continua com você.",
    "Se houver obrigação, os dois números passam a coexistir. João continua sendo pessoa física.",
  ],
  [
    "Um número para a atividade.",
    "O CNPJ técnico identifica determinadas atividades para fins tributários. O cadastro, por si só, não abre uma empresa.",
  ],
];
export function Historia() {
  const [i, ir] = useState(0),
    [rodando, tocar] = useState(false),
    [visivel, mostrar] = useState(false);
  const area = useRef<HTMLElement>(null);
  useEffect(() => {
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)");
    const ajustar = () => tocar(!reduzir.matches);
    ajustar();
    reduzir.addEventListener("change", ajustar);
    const observer = new IntersectionObserver(
      ([item]) => mostrar(item.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(area.current!);
    return () => {
      observer.disconnect();
      reduzir.removeEventListener("change", ajustar);
    };
  }, []);
  useEffect(() => {
    if (!rodando || !visivel) return;
    const t = setTimeout(() => {
      if (i === 4) tocar(false);
      else ir(i + 1);
    }, 4700);
    return () => clearTimeout(t);
  }, [i, rodando, visivel]);
  const transicao = "motion-safe:transition-all motion-safe:duration-700";
  return (
    <section ref={area} id="entender" className="scroll-mt-28">
      <h2 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        Afinal, o que é CNPJ técnico?
      </h2>
      <div className="grid items-center gap-6 rounded-3xl border border-foreground/15 p-4 sm:p-7 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl bg-[#112341]">
          <svg viewBox="0 0 420 300" aria-hidden="true" className="w-full">
            <circle cx="212" cy="148" r="128" fill="#193259" />
            <circle
              cx="212"
              cy="148"
              r="113"
              stroke="#41709a"
              strokeDasharray="5 6"
              fill="none"
            />
            <path
              d="M-10 87L119 154V255H243V134H364L430 67"
              stroke="#49749d"
              strokeWidth="13"
              fill="none"
            />
            <path
              d="M-10 87L119 154V255H243V134H364L430 67"
              stroke="#fbb943"
              strokeWidth="3"
              strokeDasharray="5 7"
              fill="none"
              className={transicao}
              opacity={i === 1 ? 1 : 0}
            />
            <g
              className={transicao}
              style={{
                transform:
                  i === 1 ? "translate(307px,65px)" : "translate(451px,65px)",
              }}
            >
              <path d="M0 16L33 0L67 16V57L33 74L0 57Z" fill="#e59b36" />
              <path d="M0 16L33 0L67 16L33 33Z" fill="#ffe4a3" />
              <path d="M33 33L67 16V57L33 74Z" fill="#bd6929" />
              <path stroke="white" strokeWidth="6" d="M17 9L50 25V44" />
            </g>
            <g
              className={transicao}
              style={{
                transform:
                  i >= 3 ? "translate(31px,166px)" : "translate(119px,166px)",
              }}
            >
              <rect width="175" height="101" rx="14" fill="#f4f8ff" />
              <text
                x="16"
                y="32"
                fontSize="21"
                fontWeight="bold"
                fill="#102444"
              >
                CPF
              </text>
              <circle cx="143" cy="28" r="12" fill="#6bbcc5" />
              <path
                d="M15 56H155M15 76H91"
                stroke="#93abc2"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </g>
            <g
              className={transicao}
              style={{
                transform:
                  i >= 3 ? "translate(215px,166px)" : "translate(215px,320px)",
              }}
            >
              <rect width="175" height="101" rx="14" fill="#ffbd43" />
              <text
                x="13"
                y="33"
                fontSize="19"
                fontWeight="bold"
                fill="#112341"
              >
                CNPJ técnico
              </text>
              <path
                d="M17 57H150M17 76H108"
                stroke="#916120"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </g>
            <g
              className={transicao}
              style={{
                transform:
                  i === 2 ? "translate(275px,135px)" : "translate(480px,135px)",
              }}
            >
              <path
                d="M38 38L81 81"
                stroke="#ffc357"
                strokeWidth="19"
                strokeLinecap="round"
              />
              <circle r="53" fill="#204676" stroke="#eef9ff" strokeWidth="9" />
              <path
                d="M-20 0L-5 15L25 -17"
                stroke="#79e5b9"
                strokeWidth="10"
                fill="none"
              />
            </g>
            <path
              d="M210 123V147H116V165M210 147H302V165"
              stroke="#ffe297"
              strokeWidth="3"
              fill="none"
              className={transicao}
              opacity={i >= 3 ? 1 : 0}
            />
          </svg>
          <div className="absolute top-[5%] left-[36%] w-[28%] rounded-full bg-white">
            <Retrato i={1} />
          </div>
        </div>
        <div>
          <span className="text-sm font-bold uppercase tracking-widest text-amber-800 dark:text-amber-400">
            Cena {i + 1} de 5
          </span>
          <div className="min-h-40">
            <h3 className="my-3 text-2xl font-bold">{cenas[i][0]}</h3>
            <p>{cenas[i][1]}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 py-3">
            <button
              className="rounded-full border p-3"
              aria-label={rodando ? "Pausar" : "Reproduzir"}
              onClick={() => {
                if (!rodando && i === 4) ir(0);
                tocar(!rodando);
              }}
            >
              {rodando ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button
              className="flex min-h-11 items-center gap-1"
              onClick={() => {
                tocar(false);
                ir((i + 1) % 5);
              }}
            >
              Avançar <ArrowRight size={17} />
            </button>
            <button
              aria-label="Repetir"
              className="p-3"
              onClick={() => {
                ir(0);
                tocar(true);
              }}
            >
              <RotateCcw size={18} />
            </button>
          </div>
          <a className="font-semibold underline" href="#consulta">
            Descobrir se preciso ↑
          </a>
        </div>
      </div>
    </section>
  );
}
