"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell, Calendar, Check, ChevronLeft, ChevronRight, Clock, FileText, Headphones,
  MousePointer2, Pause, Play, RotateCcw, Target, Ticket, UsersRound,
} from "lucide-react";
import { LogoVincis } from "@/components/shared/LogoVincis";
import { Button } from "@/components/ui/button";
import { useDemonstracao } from "@/features/home/hooks/useDemonstracao";
import { cn } from "@/lib/utils";

const pedidos = [
  ["Abertura de empresa", "Serviço avulso"],
  ["Contabilidade para pequena empresa", "Atendimento mensal"],
  ["Declaração de Imposto de Renda", "Serviço avulso"],
  ["Regularização de MEI", "Serviço avulso"],
  ["Consultoria contábil", "Consulta"],
];
const cenas = [
  "Enquanto você cuida dos seus clientes...",
  "Novas oportunidades podem chegar até você.",
  "Conquiste oportunidades de atendimento recorrente.",
  "Uma pessoa procura ajuda para declarar o Imposto de Renda.",
  "Um MEI precisa regularizar o cadastro.",
  "Outra empresa quer uma consultoria contábil.",
  "Conheça cada oportunidade e escolha como atender.",
  "Enquanto você trabalha, a Vincis busca seus próximos clientes.",
];
const duracao = 3800;
const menu = [
  [UsersRound, "Equipe"], [Ticket, "Mensagens"], [Calendar, "Agenda"],
  [Headphones, "Atendimentos"], [Target, "Oportunidades"],
] as const;

// Apenas apresentação: o cabeçalho autenticado carrega e marca notificações reais.
const Painel = memo(function Painel({ etapa, reduzir, abrir }: {
  etapa: number; reduzir: boolean; abrir: boolean;
}) {
  const quantidade = Math.min(etapa, pedidos.length);
  const aviso = etapa > 0 && etapa <= pedidos.length;
  const destino = etapa === 6;
  const tempo = reduzir ? 0 : 0.48;
  return (
    <div className="relative flex overflow-hidden rounded-2xl border bg-background text-left text-sm">
      <aside className="hidden w-52 shrink-0 bg-slate-900 px-3 py-4 text-white md:block">
        <div className="mb-6 flex items-center gap-2 px-3 text-lg font-bold"><LogoVincis variante="simbolo" tamanho="xs" rotulo="" /> Vincis</div>
        {menu.map(([Icone, nome], i) => (
          <div key={nome} className={cn("mb-1 flex h-11 items-center gap-3 rounded-xl px-3 transition-colors",
            (i === (destino || abrir ? 4 : 3)) && "bg-primary text-primary-foreground")}>
            <Icone size={17} />{nome}
          </div>
        ))}
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex h-14 items-center gap-3 border-b bg-card px-3 sm:px-6">
          <div className="flex items-center gap-1 font-semibold md:hidden"><Target size={17} /> Oportunidades</div>
          <span className="hidden font-medium md:inline">Escritório de Marina Duarte</span>
          <motion.div key={quantidade} animate={{ rotate: aviso && !reduzir ? [0,-18,18,-10,0] : 0 }}
            className="relative ml-auto mr-2">
            <Bell size={21} />
            {quantidade > 0 && <span className="absolute -right-2 -top-2 grid size-4 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{quantidade}</span>}
          </motion.div>
          <span className="grid size-8 place-items-center rounded-full bg-primary/15 text-xs font-bold">MD</span>
        </div>
        <div className="relative h-[356px] overflow-hidden lg:h-[310px]">
          <motion.div animate={{ scale: aviso && !reduzir ? 1.025 : 1 }} transition={{ duration: tempo }}
            className="h-full p-3 sm:p-5">
            <h3 className="mb-3 text-lg font-semibold">{abrir ? "Oportunidades" : "Atendimentos"}</h3>
            {abrir ? (
              <div className="divide-y rounded-xl border bg-card">
                {pedidos.map(([titulo, detalhe], i) => (
                  <motion.div key={titulo} initial={{ opacity: 0, y: reduzir ? 0 : 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: tempo, delay: i * tempo / 4 }}
                    className="flex min-h-11 items-center gap-2 px-3 py-1.5 text-xs sm:text-sm">
                    <Target size={16} className="shrink-0" />
                    <div className="flex flex-1 flex-col justify-between lg:flex-row lg:gap-2">
                      <span className="font-medium">{titulo}</span><span className="text-xs text-muted-foreground">{detalhe}</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {["Conferir documentos", "Revisar folha de pagamento", "Reunião com cliente"].map((item, i) => (
                  <div key={item} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15">
                      {etapa > i + 1 ? <Check size={18} /> : <FileText size={18} />}
                    </span>
                    <div><p className="font-medium">{item}</p>
                      <p className="text-xs text-muted-foreground">{["Ateliê Ipê", "Casa Lima", "Café do Largo"][i]}</p>
                    </div>
                    <Clock className="ml-auto hidden sm:block" size={15} />
                  </div>
                ))}
              </div>
            )}
          </motion.div>
          <AnimatePresence>
            {aviso && (
              <motion.div key={etapa} initial={{ opacity: 0, y: reduzir ? 0 : -20, scale: reduzir ? 1 : 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduzir ? 0 : 12 }}
                transition={{ duration: tempo, ease: "easeOut" }}
                className="absolute inset-x-2 top-16 rounded-2xl border border-primary/60 bg-card p-4 shadow-xl sm:left-auto sm:right-5 sm:top-14 sm:w-80 lg:top-3">
                <div className="mb-3 flex items-center gap-2 text-xs font-medium">
                  <span className="rounded-full bg-primary p-1.5 text-primary-foreground"><Bell size={15} /></span>
                  Nova oportunidade <span className="ml-auto text-muted-foreground">Agora</span>
                </div>
                <strong className="block text-base">{pedidos[etapa-1][0]}</strong>
                <p className="mt-1 text-sm text-muted-foreground">{pedidos[etapa-1][1]}</p>
                <p className="mt-3 border-t pt-2 text-xs">Solicitação de orçamento</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      {!reduzir && <motion.div aria-hidden
        className="pointer-events-none absolute z-10 [--alvo-x:110px] [--alvo-y:32px] md:[--alvo-y:292px]"
        animate={destino ? { left: "var(--alvo-x)", top: "var(--alvo-y)", scale: [1,1,0.8,1] } : {
          left: abrir ? "46%" : aviso ? "87%" : "43%", top: abrir ? "93%" : aviso ? "17%" : "63%",
        }} transition={{ duration: 0.8, ease: "easeInOut" }}>
        <MousePointer2 className="size-7 fill-slate-950 text-white drop-shadow-md" />
      </motion.div>}
    </div>
  );
});

export function PainelOportunidades() {
  const { ref, tempo, setTempo, pausado, setPausado, movimentoReduzido } = useDemonstracao();
  const etapa = Math.floor(tempo / duracao) % cenas.length;
  const abrir = etapa >= 6 && (etapa === 7 || tempo % duracao >= 950 || movimentoReduzido);
  function ir(n: number) {
    setPausado(true);
    setTempo(((n + cenas.length) % cenas.length) * duracao + 1000);
  }
  return (
    <section ref={ref} aria-label="Recebendo oportunidades" className="mx-auto max-w-5xl rounded-3xl border bg-card p-2 shadow-sm sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-1 px-1">
        <span className="text-xs text-muted-foreground"><span className="hidden sm:inline">Painel do contador · </span>Dados fictícios</span>
        <div className="flex items-center">
          <span className="mr-2 text-xs tabular-nums">{etapa + 1} / {cenas.length}</span>
          <Button variant="ghost" size="icon" aria-label="Voltar etapa" onClick={() => ir(etapa-1)}><ChevronLeft /></Button>
          {!movimentoReduzido && <Button size="icon" aria-label={pausado ? "Reproduzir" : "Pausar"} onClick={() => setPausado(!pausado)}>{pausado ? <Play /> : <Pause />}</Button>}
          <Button variant="ghost" size="icon" aria-label="Avançar etapa" onClick={() => ir(etapa+1)}><ChevronRight /></Button>
          <Button variant="ghost" size="icon" aria-label="Reiniciar" onClick={() => { setTempo(0); setPausado(false); }}><RotateCcw /></Button>
        </div>
      </div>
      <Painel etapa={etapa} abrir={abrir} reduzir={movimentoReduzido} />
      <p aria-live={pausado || movimentoReduzido ? "polite" : "off"} className="grid min-h-20 place-items-center text-balance text-center text-sm font-semibold sm:min-h-14 sm:text-lg">{cenas[etapa]}</p>
      <div className="flex gap-1 px-2 pb-1" aria-hidden>{cenas.map((c,i) => <span key={c} className={cn("h-1 flex-1 rounded-full bg-muted",i <= etapa && "bg-primary")} />)}</div>
    </section>
  );
}
