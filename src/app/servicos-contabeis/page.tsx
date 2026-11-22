import type { Metadata } from 'next';
import { listarCatalogo } from '@/features/servicos/queries/catalogo';
import { PaginaCatalogo } from '@/features/servicos/components/PaginaCatalogo';
export const metadata: Metadata = { title: 'Serviços contábeis online | Vincis', description: 'Explore serviços contábeis para empresas, MEIs e pessoas físicas e encontre profissionais independentes na Vincis.', alternates: { canonical: 'https://vincis.com.br/servicos-contabeis' }, openGraph: { type: 'website', title: 'Serviços contábeis online | Vincis', description: 'Explore serviços contábeis para empresas, MEIs e pessoas físicas.', url: 'https://vincis.com.br/servicos-contabeis', siteName: 'Vincis', locale: 'pt_BR' }, twitter: { card: 'summary', title: 'Serviços contábeis online | Vincis', description: 'Explore serviços contábeis e encontre profissionais independentes.' } };
export default async function CatalogoRoute({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const p = await searchParams;
    const texto = (v: string | string[] | undefined) => typeof v === 'string' ? v.slice(0, 160) : '';
    return <PaginaCatalogo itens={await listarCatalogo()} busca={texto(p.busca)} categoria={texto(p.categoria)} pagina={Math.max(1, Math.min(100000, Number(texto(p.pagina)) || 1))}/>;
}
