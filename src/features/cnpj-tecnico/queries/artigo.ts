import { unstable_cache } from "next/cache";
import { obterArtigoPublicado } from "@/features/conhecimento/queries/publico";
import { TAG_CONHECIMENTO_HOME } from "@/features/conhecimento/lib/revalidacao";
import { caminhoArtigo } from "@/features/conhecimento/constants/rotas";

// O cadastro editorial é independente do deploy. Uma publicação ou retirada
// no CMS invalida a mesma etiqueta já usada nos destaques da Home.
const consultar = unstable_cache(
  async () => {
    const artigo = await obterArtigoPublicado(
      "cnpj-tecnico-2027-quem-precisa-se-cadastrar",
    );
    return artigo
      ? { titulo: artigo.titulo, href: caminhoArtigo(artigo.slug) }
      : null;
  },
  ["cnpj-tecnico-artigo"],
  { tags: [TAG_CONHECIMENTO_HOME], revalidate: 3600 },
);
export async function artigoDaConsulta() {
  try {
    return await consultar();
  } catch {
    console.error("[CNPJ_TECNICO_ARTIGO_INDISPONIVEL]");
    return null;
  }
}
