import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { BadgeHelp, Check, Building2, FileText, ShieldCheck, UserRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { AjudaHome } from "@/features/suporte/components/AjudaHome";
import { ATENDIMENTO_INICIAL } from "@/features/suporte/constants/atendimento-inicial";
import type { PerguntaPublica } from "@/features/suporte/schemas/conteudo-publico";
import { emissorAnunciado, emissorInstalado } from "@/features/emissor-fiscal/lib/publicacao";
import { AcessoEmissor } from "./AcessoEmissor";

export const generateMetadata = (): Metadata => ({
  title: "Emitir nota fiscal de serviço | Vincis",
  description: "Conheça a NFS-e, veja como funciona o emissor e saiba como solicitar ajuda para uma nota avulsa.",
  // Só entra nos buscadores depois da abertura ao público.
  robots: emissorAnunciado() && process.env.NODE_ENV === "production" ? undefined : { index: false, follow: false },
});

const requisitos = [
  { Icone: UserRound, titulo: "Conta Vincis", descricao: "Use a sua conta pessoal para abrir o emissor." },
  { Icone: Building2, titulo: "Empresa emitente", descricao: "Tenha à mão os dados da empresa, do cliente e do serviço prestado." },
  { Icone: ShieldCheck, titulo: "Certificado digital", descricao: "Para emitir NFS-e, é necessário ter um certificado digital válido e estar habilitado para emissão." },
];

const perguntasFiscais: PerguntaPublica[] = [
  { id: "nfse-tipo", tipo: "faq", ordem: 0, naHome: false, pergunta: "Que tipo de nota fiscal posso emitir?", resposta: "O emissor é exclusivo para NFS-e, a nota fiscal de serviço. Notas de comércio e outros documentos fiscais ficam fora do emissor." },
  { id: "nfse-acesso", tipo: "faq", ordem: 1, naHome: false, pergunta: "Preciso estar conectado à Vincis?", resposta: "Sim. Entre na sua conta Vincis pelo menu do site para abrir o emissor." },
  { id: "nfse-certificado", tipo: "faq", ordem: 2, naHome: false, pergunta: "Preciso de certificado digital?", resposta: "Para emitir NFS-e, é necessário ter um certificado digital válido e estar habilitado para emissão." },
  { id: "nfse-valor", tipo: "faq", ordem: 3, naHome: false, pergunta: "Quanto custa emitir uma NFS-e?", resposta: "Emitir por conta própria é grátis. Se precisar de ajuda com uma nota avulsa, solicite um orçamento e confira o valor antes de contratar." },
  { id: "nfse-ajuda", tipo: "faq", ordem: 4, naHome: false, pergunta: "Onde peço ajuda com uma nota avulsa?", resposta: "Na busca de profissionais, selecione Contabilidade e descreva a sua necessidade no pedido de orçamento.", link: "/profissionais" },
];

const contatoVincis = ATENDIMENTO_INICIAL
  .map(({ atendimento }) => atendimento)
  .find((atendimento) => atendimento.tipo === "contato") ?? null;

export default async function EmitirNotaFiscalPage({ searchParams }: {
  searchParams: Promise<{ acesso?: string }>;
}) {
  if (!emissorInstalado()) notFound();

  const { acesso } = await searchParams;

  return (
    <>
    <div className="mx-auto max-w-7xl space-y-12 px-4 pb-16 pt-28 sm:px-6 lg:px-8 lg:pt-36">
      <section aria-labelledby="titulo-nfse" className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-5">
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <FileText className="size-4" aria-hidden="true" /> Nota fiscal de serviço
          </p>
          <h1 id="titulo-nfse" className="text-4xl font-bold tracking-tight sm:text-5xl">Emitir NFS-e</h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Emita somente notas fiscais de serviço (NFS-e). O emissor não emite notas de comércio nem outros documentos fiscais.
          </p>
          <div className="flex w-fit max-w-full items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p><strong className="text-foreground">Emissão gratuita</strong><br />
              <span className="text-muted-foreground">Emita suas NFS-e por conta própria, sem mensalidade ou cobrança por nota.</span>
            </p>
          </div>
          <AcessoEmissor />
          {acesso === "indisponivel" && <p role="status" className="text-sm text-muted-foreground">O emissor está indisponível no momento.</p>}
          {acesso === "entrar" && <p role="status" className="text-sm text-muted-foreground">Entre novamente para abrir o emissor.</p>}
        </div>
        <figure className="glass-card overflow-hidden rounded-2xl">
          <Image
            src="/images/nota-fiscal/painel-simulado.jpg"
            width={1400}
            height={962}
            sizes="(max-width: 1023px) 100vw, 50vw"
            alt="Painel do emissor de NFS-e com o botão Nova nota e a lista de notas de serviço"
            className="aspect-[1400/880] w-full object-cover object-bottom"
            loading="eager"
            unoptimized
          />
          <figcaption className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
            Painel do emissor de NFS-e.
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="requisitos-nfse" className="space-y-4">
        <h2 id="requisitos-nfse" className="text-2xl font-semibold tracking-tight">O que você precisa para começar</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {requisitos.map(({ Icone, titulo, descricao }) => (
            <li key={titulo} className="glass-card space-y-2 rounded-2xl p-5">
              <Icone className="size-5 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">{titulo}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{descricao}</p>
              {titulo === "Certificado digital" && (
                <a href="/certificado-digital" className="inline-flex min-h-9 items-center text-sm font-medium text-primary underline underline-offset-4">
                  Conhecer o e-CNPJ A1
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ajuda-nfse" className="glass-card space-y-4 rounded-2xl p-6 sm:p-8">
        <BadgeHelp className="size-6 text-primary" aria-hidden="true" />
        <h2 id="ajuda-nfse" className="text-2xl font-semibold tracking-tight">Precisa de ajuda com uma nota avulsa?</h2>
        <p className="text-muted-foreground">Emitir por conta própria é grátis. Se precisar de ajuda, solicite um orçamento aos profissionais de contabilidade da Vincis.</p>
        <dl className="space-y-1">
          <dt className="font-medium">Preço da ajuda avulsa</dt>
          <dd className="text-sm text-muted-foreground">Sob orçamento. Consulte o valor antes de contratar.</dd>
        </dl>
        <a href="/profissionais?area=contabilidade&orcamento=1" className={buttonVariants({ variant: "outline" })}>
          Solicitar orçamento a profissionais
        </a>
      </section>
    </div>
    <AjudaHome perguntas={perguntasFiscais} contato={contatoVincis} />
    </>
  );
}
