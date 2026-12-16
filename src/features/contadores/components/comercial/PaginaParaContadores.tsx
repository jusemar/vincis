import type { ReactNode } from "react";
import Image from "next/image";
import { obterAtendimentoPublico } from "@/features/suporte/queries/atendimento-publico";
import { ATENDIMENTO_VINCIS_JAAA } from "@/features/suporte/lib/canal-suporte";
import Link from "next/link";
import {
  ArrowDown, ArrowUpRight, CalendarDays, Check, CircleHelp, ClipboardList,
  FileText, MessageCircle, UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROTULO_MODELO_CONTRATACAO } from "@/features/profissionais/constants/modelo-contratacao";
import { BotaoCadastroContador, CadastroContador } from "./CadastroContador";
import { CompartilharPagina } from "./CompartilharPagina";
import { PainelOportunidades } from "./PainelOportunidades";
import { JornadaEscritorio } from "./JornadaEscritorio";
import { SimuladorCrescimento } from "./SimuladorCrescimento";
import {
  CicloDeMelhorias, DemonstracaoFerramentas, DemonstracaoJornada,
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
  ["Preciso pagar para utilizar a Vincis?", "Não. Na modalidade independente, você usa a plataforma sem mensalidade. A ampliação da franquia de armazenamento é opcional e paga."],
  ["Existe limite de tempo para utilizar gratuitamente?", "Não. A gratuidade é por tempo indeterminado, sem período experimental ou obrigação de contratar um plano pago."],
  ["A Vincis cobra comissão sobre meus próprios clientes?", "Não há comissão nos atendimentos negociados e pagos diretamente a você. A comissão se aplica aos serviços intermediados pela Vincis, inclusive avulsos pagos pela plataforma."],
  ["Posso receber diretamente dos meus clientes?", "Sim. No atendimento direto, você negocia o valor e recebe 100% dos honorários do cliente, mesmo que ele tenha encontrado seu perfil na Vincis."],
  ["Sou obrigado a me vincular à Vincis?", "Não. Você pode permanecer independente. Se tiver interesse na modalidade vinculada, converse com a equipe da Vincis sobre a habilitação."],
  ["Como posso receber novas oportunidades?", "Após a aprovação do cadastro, publique sua vitrine com serviços e especialidades. Compartilhe seu perfil e acompanhe as solicitações diretas e da sua categoria em Oportunidades."],
  ["Como funciona o atendimento vinculado à Vincis?", `A Vincis intermedeia a contratação e o pagamento. Do preço total, ${condicoes.comissaoIntermediada}% correspondem à comissão e ${condicoes.repasseIntermediado}% ao repasse ao contador, conforme as condições do serviço.`],
  ["Posso utilizar a plataforma para administrar meus clientes atuais?", "Sim. Cadastre seus clientes no painel, organize a agenda e acompanhe documentos e atendimentos do escritório."],
  ["A Vincis garante novos clientes?", "A vitrine dá visibilidade ao seu trabalho. Nos planos intermediados, a alocação depende da procura, da sua habilitação e da disponibilidade para atender."],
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
    <section id={id} aria-labelledby={`${id}-titulo`} className={`scroll-mt-24 border-b border-border/70 py-10 sm:py-14 ${alternada ? "bg-muted/40" : ""}`}>
      <div className={largura}>
        <div className="mb-5 max-w-2xl sm:mb-7">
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
      <div className="grid overflow-hidden rounded-3xl border bg-card md:grid-cols-2">
        {[
          { titulo: "Use a Vincis gratuitamente", selo: ROTULO_MODELO_CONTRATACAO.autonomo.selo,
            itens: ["Uso por tempo indeterminado, sem mensalidade.", "Sem comissão sobre atendimentos diretos.", "Negocie diretamente com seus clientes.", "Receba 100% dos honorários diretamente.", "Administre seu escritório com autonomia."] },
          { titulo: "Seja um contador vinculado à Vincis", selo: ROTULO_MODELO_CONTRATACAO.vincis.selo,
            itens: ["Possibilidade adicional e opcional de atender clientes da Vincis.", "Oportunidades de serviços avulsos e recorrentes.", "A Vincis intermedeia a contratação e gerencia os pagamentos.", "Receba o repasse conforme as condições comerciais.", "Você responde pela execução técnica e pelas entregas."] },
        ].map(({ titulo, selo, itens }, i) => (
          <article key={titulo} className={`p-6 sm:p-9 ${i ? "bg-muted/50" : "bg-primary/10"}`}>
            <p className="mb-2 text-sm font-medium">{selo}</p>
            <h3 className="text-2xl font-bold">{titulo}</h3>
            <ul className="my-5 space-y-3">
              {itens.map(item => <li key={item} className="flex gap-3"><Check className="mt-1 size-4 shrink-0" aria-hidden />{item}</li>)}
            </ul>
            <strong>{i ? "Consulte a equipe sobre habilitação e disponibilidade." : "Seus clientes. Seus honorários. Sua autonomia."}</strong>
          </article>
        ))}
      </div>
      <div className="mt-4 px-2 text-sm leading-relaxed text-foreground/80">
        <strong>Nos serviços intermediados.</strong>{" "}
        Nos avulsos pagos pela plataforma e nos planos intermediados, o preço total já inclui {condicoes.comissaoIntermediada}% de comissão. O contador recebe {condicoes.repasseIntermediado}% antes de seus tributos e custos.
        O repasse depende da confirmação do pagamento e da conclusão do serviço. Em planos, considera cada mês prestado.

      </div>
    </>
  );
}

export async function PaginaParaContadores() {
  const { contato } = await obterAtendimentoPublico();
  return (
    <CadastroContador>
      <div className="bg-background text-foreground">
        <section aria-labelledby="para-contadores-titulo" className="border-b border-border bg-gradient-to-b from-primary/10 to-background pt-24 sm:pt-24">
          <div className={`${largura} pb-10 sm:pb-14`}>
            <div className="mb-7 text-center">
              <p className="mb-3 text-sm font-semibold">Vincis para contadores</p>
              <h1 id="para-contadores-titulo" className="text-balance text-2xl font-bold tracking-tight sm:text-3xl xl:text-4xl">
                Você cuida da contabilidade.<br />A Vincis busca novos clientes para você.
              </h1>
              <p className={`mx-auto mt-3 max-w-3xl text-balance ${texto}`}>
                Divulgue seus serviços, conquiste novas oportunidades e administre seu escritório em uma plataforma que você pode utilizar gratuitamente.
              </p>
              <ul className="mx-auto mt-4 flex w-fit flex-col gap-2 text-sm font-semibold sm:flex-row sm:gap-3 sm:text-xs lg:gap-5 lg:text-sm">
                {["Sem mensalidade", "Sem comissão no atendimento direto", "Sem prazo de gratuidade"].map(item =>
                  <li key={item} className="flex items-center gap-2"><Check className="size-5 rounded-full bg-primary p-0.5 text-primary-foreground" />{item}</li>)}
              </ul>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <BotaoCadastroContador rotulo="Quero usar gratuitamente" />
                <Button asChild variant="outline" size="lg" className="min-h-11 rounded-xl">
                  <a href="#como-funciona">Veja como funciona <ArrowDown aria-hidden="true" /></a>
                </Button>
              </div>
            </div>
            <div id="em-paralelo" className="scroll-mt-24"><PainelOportunidades /></div>
          </div>
        </section>

        <Secao id="simulador" titulo="Quanto sua carteira de clientes pode crescer?"
          descricao="Compare duas formas de atender a mesma carteira. Os valores são ilustrativos, sem garantia de faturamento ou de novos clientes." alternada>
          <SimuladorCrescimento />
        </Secao>

        <Secao id="rotina" titulo="Como a Vincis ajuda você a encontrar novos clientes"
          descricao="Publique seus serviços na busca de profissionais. Quem encontra seu perfil pode solicitar um orçamento. Você escolhe quais pedidos atender.">
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {rotina.map(({ Icone, titulo, descricao }) => (
              <li key={titulo} className="flex gap-3 border-t border-border pt-4">
                <Icone className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div><h3 className="font-semibold">{titulo}</h3><p className={`mt-1 text-sm ${texto}`}>{descricao}</p></div>
              </li>
            ))}
          </ul>
        </Secao>

        <Secao id="como-funciona" titulo="Veja como funciona na prática"
          descricao="Uma lojista precisa regularizar a empresa. Acompanhe o caminho do primeiro orçamento até a entrega do serviço avulso.">
          <DemonstracaoJornada />
        </Secao>

        <Secao id="modalidades" titulo="Duas formas de atuar"
          descricao="Use a plataforma de forma independente por tempo indeterminado. A vinculação é opcional.">
          <Modalidades />
        </Secao>

        <Secao id="ferramentas" titulo="Conheça seu escritório digital"
          descricao="Você pode administrar seus próprios clientes gratuitamente. Explore a vitrine, a carteira e os documentos de um escritório fictício. Abra cada aba para acompanhar uma tarefa." alternada>
          <DemonstracaoFerramentas />
        </Secao>

        <Secao id="apoio" titulo="Mais demanda? Encontre quem pode ajudar."
          descricao="Encontre profissionais de apoio para demandas temporárias e amplie a capacidade de atendimento do seu escritório.">
          <JornadaEscritorio apoio />
        </Secao>

        <Secao id="sugestoes" titulo="A tecnologia deve se adaptar à sua rotina"
          descricao="Que tarefa você ainda precisa resolver fora do painel? Compartilhe com o Suporte Vincis um exemplo do seu dia a dia. A equipe avalia as sugestões ao planejar melhorias." alternada>
          <CicloDeMelhorias />
          <Button asChild variant="outline" className="mt-5 min-h-11 rounded-xl">
            <Link href="/contato" prefetch={false}>Enviar uma sugestão <ArrowUpRight aria-hidden="true" /></Link>
          </Button>
        </Secao>

        <Secao id="comecar" titulo="Como utilizar a Vincis">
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
          <div className="w-full divide-y divide-border rounded-2xl border border-border bg-card px-4 sm:px-7">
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

        <section aria-labelledby="encerramento-titulo" className="py-9 sm:py-12">
          <div className={`${largura} grid gap-4 ${contato ? "lg:grid-cols-[7fr_3fr]" : ""}`}>
            <div className="min-w-0 rounded-3xl border border-primary/40 bg-primary/10 p-6 sm:p-8">
              <h2 id="encerramento-titulo" className={tituloSecao}>Seu próximo cliente pode estar procurando por você agora.</h2>
              <p className={`mt-3 max-w-2xl ${texto}`}>Cadastre seu perfil, apresente seus serviços e amplie suas oportunidades com a Vincis.</p>
              <p className="mt-3 font-semibold">Sem mensalidade e sem comissão sobre atendimentos diretos.</p>
              <div className="mt-6 flex flex-wrap items-start gap-3">
                <BotaoCadastroContador rotulo="Quero usar gratuitamente" />
                <CompartilharPagina />
              </div>
            </div>
            {contato && (
              <aside aria-labelledby="duvidas-contadores" className="relative isolate flex min-h-44 flex-col items-start justify-center overflow-hidden rounded-3xl border bg-card p-5 lg:justify-end lg:p-6">
                {contato.imagem && (
                  <div className="absolute -right-6 top-0 -z-10 h-52 w-[312px] lg:h-[270px] lg:w-[405px]">
                    <Image src={contato.imagem} alt="" fill sizes="405px" className="object-contain" />
                    <div className="absolute inset-0 bg-gradient-to-r from-card via-card/80 to-transparent to-[72%]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
                  </div>
                )}
                <MessageCircle className="mb-2 size-6 text-emerald-800 dark:text-emerald-400" aria-hidden />
                <h3 id="duvidas-contadores" className="max-w-36 text-xl font-semibold leading-tight">{contato.titulo}</h3>
                <Button asChild variant="outline" className="mt-4 min-h-11 rounded-xl bg-card">
                  <a href={ATENDIMENTO_VINCIS_JAAA.href} target="_blank" rel="noopener noreferrer" aria-label={`${contato.botao} (abre em outra aba)`}>
                    {contato.botao} <ArrowUpRight aria-hidden />
                  </a>
                </Button>
              </aside>
            )}
          </div>
        </section>
      </div>
    </CadastroContador>
  );
}
