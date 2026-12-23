import { Vitrine } from "./Vitrine";
import type { Metadata } from "next";
import { ListChecks, UserCheck, BadgeCheck, FileSignature } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { AjudaHome } from "@/features/suporte/components/AjudaHome";
import { ATENDIMENTO_INICIAL } from "@/features/suporte/constants/atendimento-inicial";
import { emissorAnunciado } from "@/features/emissor-fiscal/lib/publicacao";
import type { PerguntaPublica } from "@/features/suporte/schemas/conteudo-publico";

export const metadata: Metadata = {
  title: "Certificado digital e-CPF e e-CNPJ | Vincis",
  description: "Compare modelos, prazos e preços de certificados digitais para pessoas físicas e jurídicas.",
  robots: { index: false, follow: false },
};

const perguntas: PerguntaPublica[] = [
  { id: "certificado-a1", tipo: "faq", ordem: 0, naHome: false, pergunta: "O que é um e-CNPJ A1?", resposta: "É um certificado digital em arquivo vinculado ao CNPJ da empresa. Ele identifica a empresa e permite assinar documentos eletrônicos." },
  { id: "certificado-existente", tipo: "faq", ordem: 1, naHome: false, pergunta: "Já tenho certificado. Preciso adquirir outro?", resposta: "Se o seu certificado estiver válido e for compatível com a operação, você pode usar o que já tem." },
  { id: "certificado-preco", tipo: "faq", ordem: 2, naHome: false, pergunta: "A emissão gratuita inclui o certificado digital?", resposta: "Não. A compra ou a renovação do certificado tem valor próprio, informado antes da contratação." },
  { id: "certificado-validacao", tipo: "faq", ordem: 3, naHome: false, pergunta: "Como é feita a validação da identidade?", resposta: "A Autoridade de Registro confere os documentos e confirma a identidade. Depois, a certificadora emite o certificado." },
];

const contato = ATENDIMENTO_INICIAL
  .map(({ atendimento }) => atendimento)
  .find(atendimento => atendimento.tipo === "contato") ?? null;

export default function CertificadoDigitalPage() {
  const emissorDisponivel = emissorAnunciado();

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-12 px-4 pb-16 pt-28 sm:px-6 lg:px-8 lg:pt-36">
        <Vitrine />
        <section className="glass-card flex flex-wrap items-center justify-between gap-5 rounded-2xl p-6">
          <div className="max-w-2xl space-y-2">
              <h2 className="text-lg font-semibold">Já possuo certificado digital</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {emissorDisponivel ? "Confira os requisitos do emissor." : "Consulte o atendimento para verificar a compatibilidade."} Se o seu certificado estiver válido e for compatível, não será preciso adquirir outro.
              </p>
          </div>
          <a href={emissorDisponivel ? "/emitir-nota-fiscal" : "/contato"} className={buttonVariants({ variant: "outline" })}>
            {emissorDisponivel ? "Conhecer o emissor gratuito" : "Consultar compatibilidade"}
          </a>
        </section>
        <section>
          <h2 className="text-2xl font-semibold tracking-tight">Da aquisição ao primeiro uso</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {([
              [ListChecks, "Aquisição", "Consulte a disponibilidade e confirme o modelo e o prazo antes de contratar."],
              [UserCheck, "Validação", "Apresente os documentos para que a Autoridade de Registro confirme sua identidade."],
              [BadgeCheck, "Emissão", "Após a validação, a certificadora emite o certificado. Siga as instruções para ativá-lo."],
              [FileSignature, "Utilização", "Selecione o certificado no sistema compatível para assinar documentos ou emitir notas."],
            ] as const).map(([Icon, title, description], index) => (
              <li key={title} className="border-t border-primary/60 pt-4">
                <div className="flex items-center gap-3 font-semibold">
                  <Icon size={21} /> 0{index + 1} · {title}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <AjudaHome perguntas={perguntas} contato={contato} />
    </>
  );
}
