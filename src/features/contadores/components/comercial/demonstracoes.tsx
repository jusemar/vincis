'use client'

import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Lightbulb,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Search,
  Store,
  UserRound,
  UsersRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { LogoVincis } from '@/components/shared/LogoVincis'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Cena = {
  titulo: string
  explicacao: string
  interface: string
  item: string
  detalhe: string
  estado: string
  icone: LucideIcon
}

const jornada: Cena[] = [
  { titulo: 'O cliente tem uma necessidade', explicacao: 'A dona do Ateliê Ipê procura ajuda para regularizar a loja. Na Vincis, ela pesquisa por especialidade.', interface: 'Profissionais', item: 'Buscar por nome ou especialidade', detalhe: 'Regularização de empresas', estado: 'Contabilidade', icone: Search },
  { titulo: 'A lojista encontra Marina', explicacao: 'Na vitrine, o cliente conhece as especialidades e os serviços publicados pelo contador.', interface: 'Perfil profissional', item: 'Marina Duarte • Contadora', detalhe: 'Empresas do Simples Nacional e regularização cadastral', estado: 'Serviços disponíveis', icone: UserRound },
  { titulo: 'O cliente solicita orçamento', explicacao: 'Para um serviço sob orçamento, o cliente pode enviar um pedido diretamente ao profissional escolhido.', interface: 'Solicitar orçamento', item: 'Regularização cadastral', detalhe: 'Preciso verificar pendências da minha loja e regularizar o cadastro.', estado: 'Solicitação direta', icone: MessageSquare },
  { titulo: 'O contador envia uma proposta', explicacao: 'O pedido aparece em Oportunidades. O profissional avalia o caso e informa condições, valor e prazo.', interface: 'Oportunidades', item: 'Pedido de orçamento • Regularização cadastral', detalhe: 'Elaborar proposta para o diagnóstico cadastral', estado: 'Enviar proposta', icone: ClipboardList },
  { titulo: 'A proposta vira contratação', explicacao: 'Quando o cliente aceita a proposta com valor definido, a contratação avulsa intermediada pode seguir para o Pix da Vincis.', interface: 'Área do Cliente › Orçamentos', item: 'Diagnóstico cadastral', detalhe: 'Proposta aceita pelo cliente', estado: 'Aguardando pagamento', icone: CircleDollarSign },
  { titulo: 'O trabalho ganha um protocolo', explicacao: 'Após a confirmação do Pix, o atendimento é criado. No protocolo, o contador acompanha o trabalho, as mensagens e os arquivos.', interface: 'Painel › Atendimentos', item: 'Regularização cadastral • Protocolo de exemplo', detalhe: 'Mensagem inicial e documentos da empresa', estado: 'Atendimento criado', icone: BriefcaseBusiness },
  { titulo: 'A cliente recebe a entrega', explicacao: 'Marina entrega o diagnóstico e registra a conclusão. Com o pagamento integral confirmado e o serviço concluído, a parte do profissional fica disponível para repasse.', interface: 'Atendimentos › Protocolo', item: 'Diagnóstico cadastral entregue', detalhe: 'Serviço avulso com cobrança pela Vincis', estado: 'Concluído', icone: Check },
]

const ferramentas: (Cena & { id: string; aba: string })[] = [
  { id: 'vitrine', aba: 'Vitrine e agenda', titulo: 'Mostre o que seu escritório oferece', explicacao: 'Marina publica a consultoria e indica os horários disponíveis. A lojista encontra no mesmo perfil o serviço e uma data para conversar.', interface: 'Perfil profissional › Serviços', item: 'Consultoria contábil', detalhe: 'Próximo horário disponível • terça, 14h', estado: 'Agendar consultoria', icone: CalendarDays },
  { id: 'carteira', aba: 'Clientes e equipe', titulo: 'Organize a carteira do escritório', explicacao: 'No escritório, o Ateliê Ipê fica associado a uma responsável. A equipe sabe quem acompanha a loja, conforme suas permissões.', interface: 'Painel › Equipe', item: 'Ateliê Ipê', detalhe: 'Cliente atribuído a Marina Duarte', estado: 'Carteira do escritório', icone: UsersRound },
  { id: 'atendimento', aba: 'Atendimentos', titulo: 'Mantenha o histórico do trabalho em um só lugar', explicacao: 'Quando a lojista envia um comprovante, Marina retoma a conversa no protocolo e encontra o arquivo junto ao pedido.', interface: 'Painel › Atendimentos', item: 'Regularização cadastral', detalhe: 'Comprovante anexado ao protocolo', estado: 'Em andamento', icone: MessageSquare },
  { id: 'fiscal', aba: 'Documentos fiscais', titulo: 'Consulte os dados do XML importado', explicacao: 'Marina importa o XML da NF-e do ateliê e confere emitente, itens e tributos no painel para revisar a nota.', interface: 'Painel › Documentos Fiscais', item: 'NF-e • Ateliê Ipê', detalhe: 'Emitente, destinatário, itens e tributos', estado: 'XML importado', icone: FileText },
]

const melhorias = [
  { titulo: 'Você identifica', detalhe: 'Uma etapa do atendimento consome mais tempo do que deveria.', icone: Lightbulb },
  { titulo: 'Você compartilha', detalhe: 'Conte à Vincis como essa necessidade aparece na sua rotina.', icone: MessageSquare },
  { titulo: 'A Vincis avalia', detalhe: 'A equipe considera o problema, o alcance e a viabilidade.', icone: ClipboardList },
  { titulo: 'A plataforma evolui', detalhe: 'As contribuições ajudam a orientar os próximos aprimoramentos.', icone: Check },
]

const painel = 'rounded-2xl border border-border bg-card text-card-foreground'
const realce = 'flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-foreground'

function JanelaDemonstracao({ cena }: { cena: Cena }) {
  const Icone = cena.icone
  return (
    <div className={cn(painel, 'min-w-0 overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3 sm:px-5">
        <span className="text-sm font-semibold">{cena.interface}</span>
        <span className="text-xs text-muted-foreground">Exemplo fictício</span>
      </div>
      <div key={cena.titulo} className="flex min-h-36 items-start gap-3 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 sm:gap-4 sm:p-5">
        <span className={realce}><Icone aria-hidden="true" className="size-5" /></span>
        <div className="min-w-0 space-y-2">
          <p className="font-semibold">{cena.item}</p>
          <p className="text-sm text-muted-foreground">{cena.detalhe}</p>
          <span className="inline-block rounded-md border border-primary/35 bg-primary/10 px-2 py-1 text-xs font-medium">{cena.estado}</span>
        </div>
      </div>
    </div>
  )
}

// Cada sequência avança apenas quando está visível. A preferência de movimento
// do sistema impede a reprodução automática, mantendo a navegação manual.
function useVisibilidade(limiar: number, umaVez = false) {
  const ref = useRef<HTMLDivElement>(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const elemento = ref.current
    if (!elemento) return
    if (!('IntersectionObserver' in window)) return

    const observador = new IntersectionObserver(([entrada]) => {
      setVisivel(entrada.isIntersecting)
      if (umaVez && entrada.isIntersecting) observador.disconnect()
    }, { threshold: limiar })

    observador.observe(elemento)
    return () => observador.disconnect()
  }, [limiar, umaVez])

  return { ref, visivel }
}

const conexao = [
  { titulo: 'A lojista pesquisa', detalhe: '“Preciso regularizar minha empresa.”', icone: Search },
  { titulo: 'A busca encontra sua vitrine', detalhe: 'Marina Duarte · Contabilidade para o comércio', icone: Store },
  { titulo: 'O pedido chega ao escritório', detalhe: 'Ateliê Ipê solicitou um orçamento.', icone: MessageSquare },
]

export function ConexaoContabil() {
  const { ref, visivel } = useVisibilidade(0.15, true)
  return (
    <figure className={cn(painel, 'overflow-hidden shadow-sm')}>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3 sm:px-6">
        <span className="flex items-center gap-2 text-sm font-semibold"><LogoVincis variante="simbolo" tamanho="xs" rotulo="" />Da busca ao orçamento</span>
        <span className="text-xs text-muted-foreground">Demonstração fictícia</span>
      </figcaption>
      <div ref={ref} className="bg-gradient-to-br from-primary/10 via-card to-card p-4 sm:p-6">
        <ol className="relative space-y-4 before:absolute before:bottom-9 before:left-5 before:top-6 before:w-px before:bg-border">
          {conexao.map(({ titulo, detalhe, icone: Icone }, indice) => (
            <li key={titulo} className={cn('relative flex items-start gap-3', visivel && 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500')}
              style={{ animationDelay: `${indice * 250}ms`, animationFillMode: 'both' }}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card"><Icone aria-hidden className="size-4" /></span>
              <div className={cn('min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2', indice === conexao.length - 1 && 'border-primary/50 bg-primary/10')}>
                <p className="text-sm font-semibold">{titulo}</p>
                <p className="mt-1 text-sm text-foreground/80">{detalhe}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}

const atividadesContador = [
  { texto: 'Responder a quem pergunta quais serviços você oferece', icone: FileText },
  { texto: 'Localizar o orçamento e os anexos de um cliente', icone: MessageSquare },
  { texto: 'Conciliar prazos e distribuir o trabalho da equipe', icone: ClipboardList },
]

const atividadesVincis = [
  { texto: 'Seu perfil apresenta serviços e horários de consultoria', icone: Search },
  { texto: 'O protocolo reúne as mensagens e os documentos do caso', icone: Store },
  { texto: 'No escritório, cada cliente pode ter um responsável', icone: MessageSquare },
]

export function TrabalhoEmParalelo() {
  const { ref, visivel } = useVisibilidade(0.15, true)
  return (
    <div ref={ref} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {[
          { titulo: 'Quando tudo passa por você', atividades: atividadesContador },
          { titulo: 'Com a estrutura da Vincis', atividades: atividadesVincis },
        ].map(({ titulo, atividades }, coluna) => (
          <div key={titulo} className={cn(painel, 'p-4 sm:p-6', coluna === 1 && 'border-primary/35 bg-primary/5')}>
            <h3 className="px-1 font-semibold">{titulo}</h3>
            <ol className="mt-3 space-y-2">
              {atividades.map(({ texto, icone: Icone }, indice) => (
                <li
                  key={texto}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm',
                    visivel && 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500',
                  )}
                  style={{ animationDelay: `${indice * 240 + coluna * 100}ms`, animationFillMode: 'both' }}
                >
                  <Icone aria-hidden="true" className="size-4 shrink-0" />
                  {texto}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Nos planos recorrentes operados pela Vincis, a plataforma também organiza a contratação e a alocação do contador habilitado.</p>
    </div>
  )
}

export function DemonstracaoJornada() {
  const [etapa, definirEtapa] = useState(0)
  const [pausado, definirPausa] = useState(false)
  const [movimentoReduzido, definirMovimentoReduzido] = useState(true)
  const { ref, visivel } = useVisibilidade(0.35)
  const ultimaEtapa = etapa === jornada.length - 1
  const reproduzindo = !pausado && !movimentoReduzido && !ultimaEtapa

  useEffect(() => {
    const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)')
    const atualizar = () => definirMovimentoReduzido(preferencia.matches)
    atualizar()
    preferencia.addEventListener('change', atualizar)
    return () => preferencia.removeEventListener('change', atualizar)
  }, [])

  useEffect(() => {
    if (!visivel || !reproduzindo) return
    const temporizador = window.setTimeout(() => definirEtapa((atual) => atual + 1), 7200)
    return () => window.clearTimeout(temporizador)
  }, [etapa, reproduzindo, visivel])

  function navegar(direcao: number) {
    definirPausa(true)
    definirEtapa((atual) => atual + direcao)
  }

  const cena = jornada[etapa]

  return (
    <div ref={ref} className={cn(painel, 'grid gap-5 p-4 sm:p-6 lg:grid-cols-2 lg:gap-8 lg:p-8')}>
      <div className="min-w-0">
        <div className="mb-4 flex gap-1" aria-hidden="true">
          {jornada.map(({ titulo }, indice) => <span key={titulo} className={cn('h-1.5 flex-1 rounded-full', indice <= etapa ? 'bg-primary' : 'bg-muted')} />)}
        </div>
        <div aria-live={reproduzindo ? 'off' : 'polite'} aria-atomic="true" className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">Etapa {etapa + 1} de {jornada.length} · Serviço avulso</p>
          <h3 className="font-serif text-2xl font-bold">{cena.titulo}</h3>
          <p className="min-h-20 text-sm leading-relaxed text-muted-foreground sm:min-h-16">{cena.explicacao}</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Controles da demonstração">
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Etapa anterior" disabled={etapa === 0} onClick={() => navegar(-1)}><ArrowLeft aria-hidden="true" /></Button>
          {!movimentoReduzido && (
            <Button type="button" variant="outline" size="icon" className="size-11" aria-label={reproduzindo ? 'Pausar demonstração' : 'Reproduzir demonstração'} disabled={ultimaEtapa} onClick={() => definirPausa(reproduzindo)}>
              {reproduzindo ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </Button>
          )}
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Próxima etapa" disabled={ultimaEtapa} onClick={() => navegar(1)}><ArrowRight aria-hidden="true" /></Button>
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Reiniciar demonstração" onClick={() => { definirEtapa(0); definirPausa(false) }}><RotateCcw aria-hidden="true" /></Button>
        </div>
      </div>
      <div className="min-w-0 self-center"><JanelaDemonstracao cena={cena} /></div>
    </div>
  )
}

export function DemonstracaoFerramentas() {
  return (
    <Tabs defaultValue={ferramentas[0].id} className="gap-4">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <span className={realce}><BriefcaseBusiness aria-hidden className="size-5" /></span>
        <div><p className="font-semibold">Escritório de Marina Duarte</p><p className="text-sm text-muted-foreground">Explore o atendimento ao Ateliê Ipê neste escritório fictício.</p></div>
      </div>
      <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:grid-cols-4" aria-label="Ferramentas do contador">
        {ferramentas.map(({ id, aba }) => <TabsTrigger key={id} value={id} className="h-auto min-h-11 whitespace-normal text-center">{aba}</TabsTrigger>)}
      </TabsList>
      {ferramentas.map((cena) => (
        <TabsContent key={cena.id} value={cena.id} className={cn(painel, 'grid gap-5 p-4 data-[state=inactive]:hidden sm:p-6 lg:grid-cols-2 lg:items-center lg:gap-8 lg:p-8')}>
          <div>
            <h3 className="font-serif text-2xl font-bold">{cena.titulo}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{cena.explicacao}</p>
          </div>
          <JanelaDemonstracao cena={cena} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

export function CicloDeMelhorias() {
  const { ref, visivel } = useVisibilidade(0.15, true)
  return (
    <div ref={ref}>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {melhorias.map(({ titulo, detalhe, icone: Icone }, indice) => (
          <li
            key={titulo}
            className={cn('relative border-l-2 border-primary/50 py-2 pl-4', visivel && 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500')}
            style={{ animationDelay: `${indice * 180}ms`, animationFillMode: 'both' }}
          >
            <Icone aria-hidden="true" className="mb-2 size-5" />
            <h3 className="font-semibold">{titulo}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{detalhe}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
