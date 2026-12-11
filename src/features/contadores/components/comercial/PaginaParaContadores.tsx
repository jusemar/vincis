import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowUpRight, CalendarDays, Check, CircleHelp, ClipboardList,
  FileText, UsersRound,
} from "lucide-react";
import { ROTULO_BLOCO_EXTRA } from "@/features/franquia-armazenamento/constants/franquia";
import { Button } from "@/components/ui/button";
import { ROTULO_MODELO_CONTRATACAO } from "@/features/profissionais/constants/modelo-contratacao";
import { BotaoCadastroContador, CadastroContador } from "./CadastroContador";
import { CompartilharPagina } from "./CompartilharPagina";
import { SimuladorCrescimento } from "./SimuladorCrescimento";
import {
  CicloDeMelhorias, ConexaoContabil, DemonstracaoFerramentas, DemonstracaoJornada,
  TrabalhoEmParalelo,
} from "./demonstracoes";

import { CONDICOES_COMERCIAIS as condicoes } from "@/features/contadores/constants/condicoes-comerciais";

const largura = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
const tituloSecao = "text-balance text-3xl font-bold tracking-tight sm:text-4xl";
const texto = "text-pretty leading-relaxed text-foreground/80";

const rotina = [
  { Icone: UsersRound, titulo: "Atrair clientes", descricao: "Divulgar serviços e responder às primeiras dúvidas." },
  { Icone: CalendarDays, titulo: "Organizar a agenda", descricao: "Conciliar prazos técnicos, reuniões e novos pedidos." },
  { Icone: FileText, titulo: "Centralizar informações", descricao: "Reunir conversas e documentos de cada atendimento." },
  { Icone: ClipboardList, titulo: "Acompanhar os trabalhos", descricao: "Conferir propostas, entregas e recebimentos, quando aplicável." },
];

const passos = [
  ["Crie sua conta", "Selecione Sou Profissional e confirme sua conta por e-mail ou celular."],
  ["Complete o cadastro", "Escolha Contabilidade, informe seu CRC e envie o comprovante de registro para análise."],
  ["Monte sua vitrine", "Após a aprovação, apresente suas especialidades e publique os serviços que oferece no painel."],
  ["Organize sua atuação", "Configure a agenda, explore as ferramentas e procure a equipe se tiver interesse na Contratação pela Vincis."],
];

const perguntas = [
  ["Preciso pagar para começar?", "A criação da conta e os recursos básicos do profissional são gratuitos. Há franquia gratuita de armazenamento para Autônomos, com ampliação paga opcional."],
  ["Quando a Vincis recebe comissão?", `Nos serviços avulsos pagos pela plataforma e nos planos recorrentes intermediados, a comissão de ${condicoes.comissaoIntermediada}% já está incluída no preço total. O repasse ao contador corresponde a ${condicoes.repasseIntermediado}% desse valor, antes de seus tributos e custos.`],
  ["Posso atender meus próprios clientes?", "Sim. Você pode cadastrar e organizar seus clientes no painel. Na contabilidade recorrente contratada diretamente com um Autônomo, a negociação e o pagamento são tratados com o contador, sem comissão da Vincis."],
  ["Preciso aderir à Contratação pela Vincis?", "Você pode atuar como Autônomo, usar as ferramentas e divulgar seus serviços. A modalidade de contratação é definida pela equipe da Vincis."],
  ["A Vincis garante novos clientes?", "A vitrine dá visibilidade ao seu trabalho. Nos planos intermediados, a alocação depende da procura, da sua habilitação e da disponibilidade para atender."],
  ["Existe mensalidade obrigatória para usar as ferramentas básicas?", "Você pode manter o perfil, divulgar serviços e organizar atendimentos sem mensalidade de uso. A ampliação de armazenamento do Autônomo é opcional e paga."],
  ["Como começo a usar?", "Clique em Começar gratuitamente, selecione Sou Profissional e complete o cadastro de Contabilidade para análise."],
  ["Como os clientes encontram meu perfil?", "Com o cadastro aprovado e a vitrine publicada, seu perfil pode aparecer na busca de profissionais da Vincis. Você também pode compartilhar o link do perfil diretamente."],
  ["Posso sugerir melhorias?", "Sim. Use a página de Contato para contar o que dificulta seu trabalho e sugerir melhorias. A equipe avalia as sugestões."],
  ["Preciso instalar algum programa?", "Você acessa a Vincis pelo navegador no celular ou computador."],
];

function Secao({
  id, rotulo, titulo, descricao, children, alternada = false,
}: {
  id: string;
  rotulo?: string;
  titulo: string;
  descricao?: string;
  children: ReactNode;
  alternada?: boolean;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`scroll-mt-24 border-b border-border/70 py-14 sm:py-20 ${alternada ? "bg-muted/40" : ""}`}>
      <div className={largura}>
        <div className="mb-7 max-w-2xl sm:mb-9">
          {rotulo && <p className="mb-3 text-sm font-semibold text-foreground">{rotulo}</p>}
          <h2 id={`${id}-titulo`} className={tituloSecao}>{titulo}</h2>
          {descricao && <p className={`mt-4 ${texto}`}>{descricao}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

function Modalidades() {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <p className="mb-2 text-sm font-medium text-muted-foreground">Relação direta com o cliente</p>
          <h3 className="text-2xl font-bold">{ROTULO_MODELO_CONTRATACAO.autonomo.selo}</h3>
          <ul className="mt-5 space-y-4">
            <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> Publique seu perfil, apresente seus serviços e use a estrutura profissional gratuita.</li>
            <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> Na contabilidade mensal direta, você negocia os honorários e recebe {condicoes.repasseDireto}% do cliente. A comissão da Vincis é de {condicoes.comissaoDireta}%.</li>
            <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> Se um avulso for pago pela plataforma, a comissão de {condicoes.comissaoIntermediada}% está incluída no preço desse serviço.</li>
          </ul>
        </article>
        <article className="rounded-2xl border border-primary/50 bg-card p-5 sm:p-7">
          <p className="mb-2 text-sm font-medium text-muted-foreground">Intermediação comercial</p>
          <h3 className="text-2xl font-bold">{ROTULO_MODELO_CONTRATACAO.vincis.selo}</h3>
          <ul className="mt-5 space-y-4">
            <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> A Vincis oferece os planos, intermedeia a contratação e processa os pagamentos pela plataforma.</li>
            <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> Contadores habilitados com disponibilidade podem receber clientes desses planos e acompanhar as mensalidades da carteira.</li>
            <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> Você responde pelo atendimento, pelas entregas e pela execução técnica do serviço.</li>
          </ul>
        </article>
      </div>
      <div className="mt-4 rounded-2xl bg-muted px-5 py-4 text-sm leading-relaxed text-foreground/80 sm:px-7">
        <strong className="text-foreground">Como funciona o repasse.</strong>{" "}
        Nos avulsos pagos pela plataforma e nos planos intermediados, o preço total já inclui {condicoes.comissaoIntermediada}% de comissão. O contador recebe {condicoes.repasseIntermediado}% antes de seus tributos e custos.
        O repasse depende da confirmação do pagamento e da conclusão do serviço. Em planos, considera cada mês prestado.

      </div>
    </>
  );
}

export function PaginaParaContadores() {
  return (
    <CadastroContador>
      <div className="bg-background text-foreground">
        <section aria-labelledby="para-contadores-titulo" className="border-b border-border bg-gradient-to-b from-primary/10 to-background pt-24 sm:pt-32">
          <div className={`${largura} grid items-center gap-9 pb-14 sm:pb-20 lg:grid-cols-2 lg:gap-12`}>
            <div className="min-w-0">
              <p className="mb-4 text-sm font-semibold">Vincis para contadores</p>
              <h1 id="para-contadores-titulo" className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-5xl xl:text-6xl">
                Você cuida da contabilidade. <span className="text-foreground/75">Nós ajudamos você a conquistar novos clientes.</span>
              </h1>
              <p className={`mt-5 max-w-xl text-lg ${texto}`}>
                Crie sua vitrine gratuita, receba pedidos de orçamento e organize os atendimentos do seu escritório. Você pode começar com seus próprios clientes.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <BotaoCadastroContador />
                <Button asChild variant="outline" size="lg" className="min-h-11 rounded-xl">
                  <a href="#como-funciona">Veja uma contratação <ArrowDown aria-hidden="true" /></a>
                </Button>
              </div>
            </div>
            <div className="min-w-0"><ConexaoContabil /></div>
          </div>
        </section>

        <Secao id="rotina" titulo="Entre um fechamento e outro, quem cuida do próximo cliente?"
          descricao="Uma empresa pede orçamento, outra envia um XML e a reunião da tarde ainda precisa de horário. Onde você encontra cada informação quando precisa dela?">
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {rotina.map(({ Icone, titulo, descricao }) => (
              <li key={titulo} className="flex gap-3 border-t border-border pt-4">
                <Icone className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div><h3 className="font-semibold">{titulo}</h3><p className={`mt-1 text-sm ${texto}`}>{descricao}</p></div>
              </li>
            ))}
          </ul>
        </Secao>

        <Secao id="em-paralelo" titulo="Enquanto você atende, sua vitrine trabalha com você"
          descricao="Enquanto você cuida da parte técnica, quem procura contabilidade pode conhecer seus serviços e enviar um pedido. Veja onde a plataforma entra nessa rotina." alternada>
          <TrabalhoEmParalelo />
        </Secao>

        <Secao id="como-funciona" titulo="Veja como funciona na prática"
          descricao="Uma lojista precisa regularizar a empresa. Acompanhe o caminho do primeiro orçamento até a entrega do serviço avulso.">
          <DemonstracaoJornada />
        </Secao>

        <Secao id="ferramentas" titulo="Por dentro do escritório"
          descricao="Explore a vitrine, a carteira de clientes e os documentos de um escritório fictício. Abra cada aba para acompanhar uma tarefa." alternada>
          <DemonstracaoFerramentas />
        </Secao>

        <Secao id="modalidades" titulo="Duas formas de atuar"
          descricao="Compare o atendimento direto com a contratação intermediada. A equipe da Vincis define a modalidade no cadastro profissional.">
          <Modalidades />
        </Secao>

        <Secao id="simulador" titulo="Simule o potencial da sua carteira"
          descricao="Informe quantos clientes contratariam um plano pela Vincis e o preço mensal por cliente. Veja quanto seria destinado ao seu escritório." alternada>
          <SimuladorCrescimento />
        </Secao>

        <Secao id="estrutura" titulo="Uma estrutura profissional para começar de graça"
          descricao="Você pode cuidar da presença comercial, dos atendimentos e da organização do escritório pelo mesmo painel, sem mensalidade de uso para a conta contábil.">
          <div className="flex gap-4 rounded-2xl border border-border bg-card p-5 sm:p-7">
            <FileText className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="font-semibold">Franquia gratuita para o Autônomo</h3>
              <p className={`mt-1 text-sm sm:text-base ${texto}`}>
                Anexos de atendimentos, pedidos de orçamento e XMLs fiscais compartilham a franquia do escritório. Consulte o limite e o espaço disponível no painel.
                Se precisar de mais espaço, escolha “{ROTULO_BLOCO_EXTRA}” no painel. A ampliação é opcional e não tem renovação automática.
              </p>
            </div>
          </div>
        </Secao>

        <Secao id="sugestoes" titulo="A tecnologia deve se adaptar à sua rotina"
          descricao="Que tarefa você ainda precisa resolver fora do painel? Compartilhe com o Suporte Vincis um exemplo do seu dia a dia. A equipe avalia as sugestões ao planejar melhorias." alternada>
          <CicloDeMelhorias />
          <Button asChild variant="outline" className="mt-5 min-h-11 rounded-xl">
            <Link href="/contato" prefetch={false}>Enviar uma sugestão <ArrowUpRight aria-hidden="true" /></Link>
          </Button>
        </Secao>

        <Secao id="comecar" titulo="Como começar na Vincis">
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {passos.map(([titulo, descricao], indice) => (
              <li key={titulo} className="border-t border-border pt-4">
                <span className="mb-3 inline-grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{indice + 1}</span>
                <h3 className="font-semibold">{titulo}</h3>
                <p className={`mt-1 text-sm ${texto}`}>{descricao}</p>
              </li>
            ))}
          </ol>
          <div className="mt-7"><BotaoCadastroContador rotulo="Criar meu perfil profissional" /></div>
        </Secao>

        <Secao id="perguntas" titulo="Perguntas frequentes" alternada>
          <div className="max-w-4xl divide-y divide-border rounded-2xl border border-border bg-card px-4 sm:px-7">
            {perguntas.map(([pergunta, resposta]) => (
              <details key={pergunta} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  {pergunta}
                  <CircleHelp className="size-5 shrink-0 text-muted-foreground group-open:hidden" aria-hidden="true" />
                  <ArrowDown className="hidden size-5 shrink-0 text-muted-foreground group-open:block" aria-hidden="true" />
                </summary>
                <p className={`max-w-3xl pb-4 text-sm sm:text-base ${texto}`}>{resposta}</p>
              </details>
            ))}
          </div>
        </Secao>

        <section aria-labelledby="encerramento-titulo" className="py-12 sm:py-20">
          <div className={largura}>
            <div className="rounded-3xl border border-primary/40 bg-primary/10 p-6 sm:p-10">
              <h2 id="encerramento-titulo" className={tituloSecao}>Seu conhecimento merece novas oportunidades.</h2>
              <p className={`mt-3 max-w-2xl ${texto}`}>Comece pelo que seu escritório já faz bem. Apresente suas especialidades em um perfil gratuito e escolha como quer atender.</p>
              <div className="mt-6 flex flex-wrap items-start gap-3">
                <BotaoCadastroContador />
                <CompartilharPagina />
              </div>
            </div>
          </div>
        </section>
      </div>
    </CadastroContador>
  );
}
