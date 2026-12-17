import { artigoDaConsulta } from "../queries/artigo";
import {
  Check,
  ArrowDownRight,
  Fingerprint,
  FileCheck,
  Wallet,
  UserRound,
  FolderOpen,
  Search,
  MessagesSquare,
  IdCard,
  CheckCircle,
  Landmark,
} from "lucide-react";
import { Consulta } from "./Consulta";
import { Historia } from "./educacao/Historia";
import { Exemplos } from "./educacao/Exemplos";
import { duvidas, categorias, comparacao } from "../constants/conteudo";
import { fontes, inscricao, revisao, contador } from "../constants/fontes";
const titulo = "mb-5 text-3xl font-bold tracking-tight sm:text-4xl";
export async function Guia() {
  const artigo = await artigoDaConsulta();
  return (
    <article className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Consulta de CNPJ técnico 2027",
            url: "https://vincis.com.br/cnpj-tecnico",
            inLanguage: "pt-BR",
            applicationCategory: "FinanceApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
          }),
        }}
      />
      <div className="border-b bg-linear-to-br from-primary/10 via-background to-sky-500/10">
        <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 pt-20 sm:pt-28 pb-12 sm:px-8 lg:grid-cols-2 lg:gap-14 lg:pt-32 print:block">
          <div className="lg:sticky lg:top-24 lg:py-4 print:hidden">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-bold">
              <Fingerprint size={18} /> Reforma Tributária • Consulta gratuita
            </span>
            <h1 className="mt-5 text-4xl leading-[1.06] font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl">
              Você precisa de um{" "}
              <span className="text-amber-700 dark:text-amber-400">
                CNPJ técnico?
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed">
              Descubra se as novas regras de 2027 se aplicam a você. Responda
              algumas perguntas simples e saiba o que fazer.
            </p>
            <ul className="my-6 grid max-w-sm grid-cols-2 gap-3 text-sm">
              {[
                "100% gratuito",
                "Sem cadastro",
                "Sem informar CPF",
                "Resultado imediato",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  {t}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href="#consulta"
                className="inline-flex items-center gap-3 rounded-xl bg-primary px-4 py-4 text-sm font-bold text-slate-950"
              >
                Fazer minha consulta gratuita <ArrowDownRight size={19} />
              </a>
              <a
                className="text-sm font-semibold underline underline-offset-4"
                href="#entender"
              >
                Entender o que é CNPJ técnico
              </a>
            </div>
            <div className="mt-8 hidden rounded-3xl bg-[#112341] p-6 text-white lg:block">
              <div className="mb-4 flex items-center gap-4">
                <span className="flex items-center gap-2 rounded-xl bg-white p-3 font-bold text-slate-900">
                  <IdCard /> CPF
                </span>
                <span className="text-2xl">+</span>
                <span className="flex items-center gap-2 rounded-xl bg-primary p-3 font-bold text-slate-950">
                  <FileCheck /> CNPJ técnico
                </span>
              </div>
              <h2 className="text-xl font-bold">Seu CPF continua com você.</h2>
              <p className="mt-2 text-slate-200">
                O cadastro adicional identifica algumas atividades para a
                Receita. Você continua sendo pessoa física.
              </p>
            </div>
          </div>
          <Consulta />
        </div>
      </div>
      <div className="mx-auto max-w-5xl space-y-14 px-5 py-14 leading-relaxed print:hidden">
        <Historia />
        {artigo && (
          <p className="text-center">
            Na Central de Conhecimento ·{" "}
            <a
              className="font-semibold underline underline-offset-4"
              href={artigo.href}
            >
              {artigo.titulo}
            </a>
          </p>
        )}
        <Exemplos />
        <section id="comparacao" className="scroll-mt-28">
          <h2 className={titulo}>CNPJ técnico, MEI ou empresa?</h2>
          <p className="mb-5">
            Abra uma pergunta para comparar os três caminhos.
          </p>
          {comparacao.map(([q, ...itens], i) => (
            <details
              key={q}
              open={i === 0}
              className="group border-b border-foreground/20"
            >
              <summary className="flex cursor-pointer items-center justify-between gap-3 py-4 font-semibold">
                {q}
                <span className="text-xl group-open:rotate-45">+</span>
              </summary>
              <div className="grid gap-4 pb-5 sm:grid-cols-3">
                {itens.map((item, j) => {
                  const Icone = [IdCard, UserRound, Landmark][j];
                  return (
                    <div key={j} className="rounded-xl bg-muted/40 p-4">
                      <h3 className="mb-2 flex items-center gap-2 font-bold">
                        <Icone size={19} />
                        {["CNPJ técnico", "MEI", "Outras empresas"][j]}
                      </h3>
                      {item}
                    </div>
                  );
                })}
              </div>
            </details>
          ))}
        </section>
        <section className="rounded-3xl bg-[#101f39] p-6 text-white sm:p-10">
          <h2 className={titulo}>Preciso pagar mais impostos?</h2>
          <p className="max-w-2xl text-xl text-amber-300">
            Ter um CNPJ técnico não significa, por si só, que você terá imposto
            a pagar.
          </p>
          <div className="mt-7 grid gap-6 sm:grid-cols-3">
            {[
              {
                Icone: IdCard,
                nome: "Cadastro",
                texto:
                  "Identifica a atividade, como o trabalho de um entregador.",
              },
              {
                Icone: FileCheck,
                nome: "Contribuinte",
                texto:
                  "É quem se enquadra nas regras do imposto. Pode depender de quanto você recebe.",
              },
              {
                Icone: Wallet,
                nome: "Valor a pagar",
                texto:
                  "É o que se calcula depois de conferir as operações, reduções e créditos permitidos.",
              },
            ].map(({ Icone, nome, texto }) => (
              <div key={nome}>
                <Icone className="mb-3 text-amber-300" />
                <h3 className="text-lg font-bold">{nome}</h3>
                <p className="text-slate-200">{texto}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="inscricao" className="scroll-mt-28">
          <h2 className={titulo}>Como conseguir o CNPJ técnico?</h2>
          <p>
            O pedido na Receita é gratuito. Use sua senha Gov.br somente no
            ambiente oficial.
          </p>
          <ol className="my-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                Icone: Search,
                t: "Confira a obrigação",
                p: "Veja se precisa e se já tem o cadastro certo.",
                a: "Fazer a consulta",
                url: "#consulta",
              },
              {
                Icone: FolderOpen,
                t: "Separe os dados",
                p: "Confira ocupação, forma de trabalho, contatos e endereço da atividade.",
                a: "Conferir o guia",
                url: fontes["Perguntas e respostas (PDF)"],
              },
              {
                Icone: Landmark,
                t: "Acesse a Receita",
                p: "Para atividade econômica, clique em Iniciar e entre com Gov.br Prata ou Ouro.",
                a: "Acessar serviço oficial",
                url: inscricao,
              },
              {
                Icone: CheckCircle,
                t: "Conclua o pedido",
                p: "Confira os dados, assine ou use procurador e acompanhe a solicitação no portal.",
                a: "Ver orientações",
                url: fontes["Receita Federal"],
              },
            ].map(({ Icone, t, p, a, url }, i) => (
              <li
                key={t}
                className="border-l-2 border-primary pl-4 sm:border-t-2 sm:border-l-0 sm:pt-4 sm:pl-0"
              >
                <span className="flex items-center gap-3 font-bold text-amber-700 dark:text-amber-400">
                  <Icone />0{i + 1}
                </span>
                <h3 className="my-2 font-bold">{t}</h3>
                {p}
                <a className="mt-2 block font-semibold underline" href={url}>
                  {a}
                </a>
              </li>
            ))}
          </ol>
          <details className="rounded-xl bg-muted/40 p-4">
            <summary className="cursor-pointer font-semibold">
              Produção rural e fretes têm caminhos específicos
            </summary>
            <p className="mt-3">
              Para a produção rural, use o Coletor Nacional no Portal de
              Serviços da Receita. Para transportadores autônomos de carga, a
              categoria específica está prevista para o primeiro trimestre de
              2027. Confira o{" "}
              <a className="underline" href={fontes["Receita Federal"]}>
                cronograma oficial
              </a>
              .
            </p>
          </details>
        </section>
        <aside className="flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-primary/40 bg-primary/10 p-6">
          <div className="max-w-xl">
            <MessagesSquare />
            <h2 className="my-2 text-2xl font-bold">Ainda está em dúvida?</h2>Um
            contador pode conferir seus documentos e orientar o cadastro. A
            escolha é sua e suas respostas ficam privadas.
          </div>
          <a
            href={contador}
            className="rounded-xl bg-primary px-4 py-3 font-bold text-slate-950"
          >
            Encontrar um contador
          </a>
        </aside>
        <section id="duvidas">
          <h2 className={titulo}>Perguntas frequentes</h2>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {categorias.map(([grupo, ids]) => (
              <details
                key={grupo}
                className="rounded-2xl border border-foreground/20 p-5"
              >
                <summary className="cursor-pointer text-lg font-bold">
                  {grupo} · {ids.length}
                </summary>
                {ids.map((id) => (
                  <details key={id} className="mt-3 border-t pt-3">
                    <summary className="cursor-pointer font-medium">
                      {duvidas[id][0]}
                    </summary>
                    <p className="mt-2">{duvidas[id][1]}</p>
                  </details>
                ))}
              </details>
            ))}
          </div>
        </section>
        <section id="fontes" className="scroll-mt-28">
          <h2 className="text-xl font-bold">Fontes oficiais • {revisao}</h2>
          <p className="my-3">
            Triagem para 2027. Para imóveis e produção rural, analisamos a
            entrada no ano com base em 2026. Mudanças durante o exercício pedem
            nova avaliação.
          </p>
          <div className="flex flex-wrap gap-4 text-sm">
            {Object.entries(fontes).map(([nome, url]) => (
              <a className="underline" key={nome} href={url}>
                {nome}
              </a>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}
