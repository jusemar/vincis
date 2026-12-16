"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  Bell, BriefcaseBusiness, CalendarDays, Check, ChevronLeft, ChevronRight,
  CircleDollarSign, Clock, FileText, FolderOpen, MessageSquare, Pause, Play,
  RotateCcw, Search, Send, UserRound, UsersRound,
} from "lucide-react";
import { LogoVincis } from "@/components/shared/LogoVincis";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const oportunidades = [
  "Enquanto Marina atende, Ana quer abrir uma empresa.",
  "Ana pesquisa por especialidade e encontra o perfil de Marina.",
  "Ana pede um orçamento direto pelo perfil da contadora.",
  "O pedido de Ana chega em Oportunidades.",
  "Bruno também pede uma proposta, agora para contabilidade mensal.",
  "Marina abre o pedido de Ana e define o escopo, o valor e o prazo.",
  "Ana recebe a proposta. Ela decide se quer contratar.",
  "Ana aceita a proposta avulsa e segue para o Pix.",
  "Com o Pix confirmado, o atendimento ganha um protocolo.",
  "Bruno e Marina acertam diretamente os honorários mensais.",
  "Enquanto você trabalha, novas oportunidades podem chegar ao seu escritório.",
];

const suporte = [
  "Com novos atendimentos na agenda, Marina decide delegar uma tarefa.",
  "Em Profissionais, Marina filtra por Assistente Contábil.",
  "Ela compara especialidades e escolhe um perfil público.",
  "Marina pede um orçamento para organizar os documentos do mês.",
  "Lia avalia o pedido e envia uma proposta pontual.",
  "Marina aceita o orçamento e faz o pagamento pelo Pix.",
  "Com o pagamento confirmado, Lia começa a organizar os arquivos.",
  "Lia separa os documentos por cliente e por mês.",
  "Lia entrega os arquivos. Marina faz a revisão contábil.",
  "Amplie sua capacidade de atendimento sem necessariamente aumentar sua equipe fixa.",
];

const entrada = { opacity: 0, y: 8 };
const pronto = { opacity: 1, y: 0 };
const linha = "flex items-center gap-2 rounded-xl border bg-card px-2 py-1 text-xs md:py-2 md:text-sm lg:px-3";
const avatar = "grid size-9 shrink-0 place-items-center rounded-full bg-primary/20 font-semibold";

function Perfil({ nome, detalhe }: { nome: string; detalhe: string }) {
  return (
    <motion.div initial={entrada} animate={pronto} className={linha}>
      <span className={avatar}>{nome.split(" ").map(n => n[0]).join("")}</span>
      <div><strong>{nome}</strong><p className="text-xs text-muted-foreground">{detalhe}</p></div>
    </motion.div>
  );
}

function Conector({ ativo, inverso }: { ativo: boolean; inverso: boolean }) {
  return (
    <div aria-hidden className="relative mx-auto h-3 w-px self-center bg-border md:h-px md:w-full">
      {ativo && <motion.span key={String(inverso)} initial={{ scale: 0 }} animate={{ scale: 1 }}
        className="absolute inset-0 bg-primary">
        <motion.span initial={{ left: inverso ? "100%" : "0%", top: inverso ? "100%" : "0%" }}
          animate={{ left: inverso ? "0%" : "100%", top: inverso ? "0%" : "100%" }}

          className="absolute -ml-1 -mt-1 size-2 rounded-full bg-primary" />
      </motion.span>}
    </div>
  );
}

function Pedidos({ passo, atraso }: { passo: number; atraso: number }) {
  return (
    <>
      <div className={linha}><CalendarDays size={16} /> Reunião com cliente
        <motion.span key={passo} initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="ml-auto">
          {passo < 3 ? <Clock size={16} /> : <Check size={16} />}
        </motion.span>
      </div>
      {passo < 3 && <>
        <div className={linha}><FolderOpen size={16} /> Conferir documentos</div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
          <motion.div className="h-full bg-primary" animate={{ width: (passo + 1) * 32 + "%" }} />
        </div>
      </>}
      {["Abertura de empresa", "Contabilidade mensal"].map((nome, i) => {
        if (passo < 3 + i) return null;
        const nova = passo === 3 + i;
        const estado = i ? (passo >= 9 ? "Contrato direto iniciado" : "Pedido de Bruno")
          : ["Pedido de Ana", "Em análise", "Proposta enviada", "Aguardando Pix", "Protocolo aberto"][Math.max(0, Math.min(4, passo - 4))];
        return (
          <motion.div key={nome} transition={{ delay: nova ? atraso : 0 }} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}
             className={cn(linha, nova && "border-primary bg-primary/15")}>
            {nova ? <Bell size={18} /> : i ? <CalendarDays size={18} /> : <FileText size={18} />}
            <div>
              <p className="text-xs">{nova ? "Nova oportunidade" : estado}</p>
              <strong className="block">{nome}</strong>
              <span className="text-xs text-muted-foreground">{i ? "Serviço recorrente" : "Serviço avulso"}</span>
            </div>
          </motion.div>
        );
      })}
    </>
  );
}

function Apoio({ passo }: { passo: number }) {
  if (!passo) return (
    <div className="space-y-2">
      <div className={linha}><FolderOpen size={16} /> Organização de documentos</div>
      <div className={linha}><FileText size={16} /> Rotinas administrativas</div>
    </div>
  );
  return (
    <>
      <Perfil nome="Lia Costa" detalhe="Organização de documentos" />
      {passo < 3 ? <Perfil nome="Rui Melo" detalhe="Rotinas administrativas" /> :
        passo < 6 ? <motion.div key={passo} initial={entrada} animate={pronto} className={linha}>
          <Bell size={16} /> {["Pedido de orçamento", "Proposta enviada", "Aguardando pagamento"][passo - 3]}
        </motion.div> :
        ["Separar arquivos", "Agrupar por mês", "Entregar pastas"].map((item, i) => (
          <div key={item} className="flex items-center gap-2 text-sm">
            {passo >= 6 + i ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="rounded-full bg-primary p-1 text-primary-foreground"><Check size={13} /></motion.span> : <Clock size={16} />}
            {item}
          </div>
        ))}
    </>
  );
}

function Plataforma({ apoio, passo }: { apoio: boolean; passo: number }) {
  const busca = apoio ? "Assistente Contábil" : passo === 4 ? "Contabilidade mensal" : "Contadores";
  const proposta = apoio ? 4 : 6;
  const aceitou = passo >= proposta + 1;
  const pago = passo >= proposta + 2;
  const mensal = !apoio && passo >= 9;
  return (
    <>
      {passo < proposta ? <>
        <div className={linha}><Search size={16} />
          <motion.span key={passo === 0 ? "inicio" : busca} initial={{ clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }} >
            {passo === 0 ? "Nome ou especialidade" : busca}
          </motion.span>
        </div>
        {passo >= (apoio ? 2 : 1) && <Perfil nome={apoio ? "Lia Costa" : "Marina Duarte"} detalhe={apoio ? "Assistente Contábil" : "Contadora · Comércio"} />}
        {passo >= (apoio ? 3 : 2) && <motion.div initial={entrada} animate={pronto} className={cn(linha, "border-primary bg-primary/15 font-medium")}>
          <Send size={15} /> {passo === 5 ? "Elaborar proposta" : "Orçamento solicitado"}
        </motion.div>}
      </> : <motion.div key={passo} initial={entrada} animate={pronto} className="space-y-2 rounded-xl border bg-card p-2 text-xs md:p-3 md:text-sm">
        <strong className="flex items-center gap-2">{pago ? <Check size={17} /> : <FileText size={17} />}
          {mensal ? "Acordo direto" : pago ? "Atendimentos" : "Orçamentos"}
        </strong>
        <p>{apoio ? "Organização de arquivos" : mensal ? "Contabilidade mensal" : "Abertura de empresa"}</p>
        <p className="border-t pt-2 text-xs">{mensal ? "Pagamento ao contador" : pago ? "Pix confirmado · Protocolo aberto" : aceitou ? "Proposta aceita · Aguardando Pix" : apoio ? "R$ 180 · 2 dias" : "R$ 450 · 5 dias úteis"}</p>
      </motion.div>}
    </>
  );
}

function Solicitante({ apoio, passo }: { apoio: boolean; passo: number }) {
  const bruno = !apoio && (passo === 4 || passo >= 9);
  const mensagem = apoio ? [
    "Novos clientes na agenda", "Preciso organizar os arquivos.", "Vou pedir um orçamento.",
    "Pode separar as pastas deste mês?", "Recebi a proposta da Lia.", "Proposta aceita",
    "Pix confirmado", "Reunião com novo cliente", "Revisão dos documentos", "Agenda de clientes em dia",
  ] : [
    "Preciso abrir minha empresa.", "Buscando uma contadora", "Quero abrir uma loja.",
    "Aguardando proposta", "Preciso de contabilidade mensal.", "Abertura de uma loja de roupas",
    "Conferindo valor e prazo", "Proposta aceita", "Pagamento confirmado", "Honorários combinados", "Atendimento mensal iniciado",
  ];
  const Icone = passo === (apoio ? 5 : 7) ? CircleDollarSign : passo < 8 ? MessageSquare : Check;
  return (
    <>
      <Perfil nome={apoio ? "Marina Duarte" : bruno ? "Bruno Reis" : "Ana Lima"}
        detalhe={apoio ? "Contadora" : bruno ? "Café do Largo" : "Loja de roupas"} />
      <motion.div key={passo} initial={entrada} animate={pronto} className={cn(linha, "rounded-tl-none bg-primary/10")}>
        <Icone size={16} className="shrink-0" /> {mensagem[passo]}
      </motion.div>
      {!apoio && passo < 3 && <motion.div key={passo + 10} initial={entrada} animate={pronto}
        className="mt-auto hidden border-t pt-3 text-xs text-muted-foreground md:block">
        <p className="mb-1 font-semibold">Outras buscas</p>
        {["Regularizar meu CNPJ", "Encontrar um contador", "Ajuda com obrigações fiscais"][passo]}
      </motion.div>}
      {apoio && <div className={linha}><FolderOpen size={16} /> {passo < 8 ? "Documentos do mês" : "Pastas recebidas"}</div>}
    </>
  );
}

const coluna = "flex min-w-0 flex-col gap-2 rounded-2xl border bg-background/80 p-2 md:p-3 lg:p-5 max-md:gap-1";
const cabecalho = "mb-1 flex items-center gap-2 text-sm font-semibold md:mb-2 md:border-b md:pb-3";

const preferencia = "(prefers-reduced-motion: reduce)";
function observarMovimento(aviso: () => void) {
  const consulta = window.matchMedia(preferencia);
  consulta.addEventListener("change", aviso);
  return () => consulta.removeEventListener("change", aviso);
}

export function JornadaEscritorio({ apoio = false }: { apoio?: boolean }) {
  const etapas = apoio ? suporte : oportunidades;
  const [passo, definir] = useState(0);
  const [pausa, pausar] = useState<boolean | null>(null);
  const [visivel, mostrar] = useState(false);
  const reduzido = useSyncExternalStore(observarMovimento, () => window.matchMedia(preferencia).matches, () => true);
  const parado = pausa ?? reduzido;
  const painel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!painel.current) return;
    let naTela = false;
    const atualizar = () => mostrar(naTela && !document.hidden);
    const observador = new IntersectionObserver(([entrada]) => {
      naTela = entrada.intersectionRatio >= 0.45;
      atualizar();
    }, { threshold: 0.45 });
    observador.observe(painel.current);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, []);

  // Cada quadro deriva de um único índice. Voltar ou reiniciar não acumula avisos.
  useEffect(() => {
    if (!visivel || parado) return;
    const timer = window.setTimeout(() => definir((passo + 1) % etapas.length), 4200);
    return () => window.clearTimeout(timer);
  }, [etapas.length, passo, visivel, parado]);

  function ir(indice: number) {
    pausar(true);
    definir((indice + etapas.length) % etapas.length);
  }

  const final = passo === etapas.length - 1;
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: reduzido ? 0 : 0.4 }}>
      <div ref={painel} role="group" aria-label={apoio ? "Apoio temporário" : "Chegada de oportunidades"}
        className="rounded-3xl border bg-card p-2 shadow-sm sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground"><span className="hidden sm:inline">Demonstração · </span>Dados fictícios</span>
          <div className="flex items-center gap-1 max-[400px]:gap-0">
            <span className="mr-2 text-xs tabular-nums">{passo + 1} / {etapas.length}</span>
            <Button variant="ghost" size="icon" aria-label="Voltar etapa" onClick={() => ir(passo - 1)}><ChevronLeft /></Button>
            <Button size="icon" aria-label={parado ? "Reproduzir" : "Pausar"} onClick={() => pausar(!parado)}>{parado ? <Play /> : <Pause />}</Button>
            <Button variant="ghost" size="icon" aria-label="Avançar etapa" onClick={() => ir(passo + 1)}><ChevronRight /></Button>
            <Button variant="ghost" size="icon" aria-label="Reiniciar" onClick={() => { definir(0); pausar(!!reduzido); }}><RotateCcw /></Button>
          </div>
        </div>
        <div className="mb-3 flex gap-1" aria-hidden>
          {etapas.map((titulo, i) => <span key={titulo} className={cn("h-1 flex-1 rounded-full bg-muted", i <= passo && "bg-primary")} />)}
        </div>
        <div className="grid md:min-h-[390px] lg:min-h-[328px] md:grid-cols-[1fr_4%_1fr_4%_1.1fr]">
          <div className={cn(coluna, apoio ? "min-h-[174px]" : "min-h-[138px]")}>
            <div className={cabecalho}><UserRound size={18} />{apoio ? "Escritório" : "Cliente"}</div>
            <Solicitante apoio={apoio} passo={passo} />
          </div>
          <Conector key={'a'+passo} ativo={passo > 0 && !final} inverso={passo === (apoio ? 4 : 6)} />
          <div className={cn(coluna, "min-h-[168px] bg-muted/60")}>
            <div className={cabecalho}>
              <LogoVincis variante="simbolo" tamanho="xs" rotulo="" /> Vincis
              <span className="ml-auto text-xs font-normal text-muted-foreground md:max-lg:hidden">{passo < 3 ? "Profissionais" : passo < (apoio ? 6 : 8) ? "Orçamentos" : "Atendimentos"}</span>
            </div>
            <Plataforma apoio={apoio} passo={passo} />
          </div>
          <Conector key={'b'+passo} ativo={passo >= 2 && !final} inverso={passo === (apoio ? 4 : 6)} />
          <div className={cn(coluna, "min-h-[220px]")}>
            <div className={cabecalho}>
              {apoio ? <UsersRound size={18} /> : <BriefcaseBusiness size={18} />}
              {apoio ? passo ? "Assistentes" : "Atividades de apoio" : "Escritório de Marina"}
            </div>
            {apoio ? <Apoio passo={passo} /> : <Pedidos passo={passo} atraso={reduzido || parado ? 0 : 0.55} />}
          </div>
        </div>
        <div aria-live={parado ? "polite" : "off"} className="mt-1 grid min-h-20 place-items-center text-center sm:min-h-14">
          <motion.p key={passo} initial={entrada} animate={pronto} className={cn("text-balance text-sm font-medium sm:text-base", final && "font-bold")}>
            {etapas[passo]}
          </motion.p>
        </div>
      </div>
    </MotionConfig>
  );
}
