import type { Metadata } from "next";
import { RedeVincis } from "@/features/home/components/rede/RedeVincis";
import { HomeAntiga } from "@/features/home/components/HomeAntiga";
import { DemonstracaoBuscaLazy } from "@/features/home/components/busca-demo/DemonstracaoBuscaLazy";
import { listarCardsHomePublicos } from "@/features/cms/queries/cards-home";
import { aplicarArtigosAosCards } from "@/features/conhecimento/queries/destaques-home";
import { metadadosDaPaginaInstitucional } from "@/features/seo";

import { listarDestaquesHome } from "@/features/servicos/queries/catalogo";
import { ServicosContabeisHome, DiferenciaisHome } from "@/features/servicos/components/BlocosHome";

import { obterAtendimentoPublico } from "@/features/suporte/queries/atendimento-publico";
import { AjudaHome } from "@/features/suporte/components/AjudaHome";

export const metadata: Metadata = metadadosDaPaginaInstitucional("/");

export default async function HomePage() {
  // Cards de serviço administrados no CMS (cache etiquetado, invalidado a cada
  // alteração do Gestor). A leitura nunca lança: na falha, a seção não aparece.
  // Artigos da Central escolhidos pela Gestão entram no lugar do conteúdo de
  // um card (mesmo desenho); artigo fora do ar devolve o card original.
  const [catalogo, atendimento] = await Promise.all([listarDestaquesHome(), obterAtendimentoPublico()]);
  const cardsServicos = await aplicarArtigosAosCards(await listarCardsHomePublicos());

  // A demonstração atual ocupa uma única posição, imediatamente antes do Hero antigo.
  // A busca por profissionais, passo a passo, vem logo depois dela.
  return <div className="min-h-dvh">
    <RedeVincis />
    <DemonstracaoBuscaLazy />
    <HomeAntiga cardsServicos={cardsServicos} servicos={<ServicosContabeisHome itens={catalogo} />} diferenciais={<DiferenciaisHome itens={catalogo} />} />
    <AjudaHome perguntas={atendimento.perguntas} contato={atendimento.contato} />
  </div>;
}
