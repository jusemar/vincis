import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { ItemCatalogo } from '../lib/schema';
import { IconeCatalogo } from './IconeCatalogo';
import '../styles.css';
export function ServicosContabeisHome({ itens }: {
    itens: ItemCatalogo[];
}) {
    if (!itens.some(i => i.tipo === 'servico' && i.destaque))
        return null;
    return <section aria-labelledby="titulo-servicos-contabeis" className="border-y border-border bg-muted/20 py-10 sm:py-12"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-primary">Serviços contábeis</p><h2 id="titulo-servicos-contabeis" className="mt-2 text-2xl font-bold sm:text-3xl">Sua contabilidade. <span className="text-primary">Do seu jeito.</span></h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Da abertura da empresa às demandas pontuais, encontre orientação de profissionais independentes.</p></div></div>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">{itens.filter(i => i.tipo === 'servico' && i.destaque).slice(0, 8).map(item => <Link key={item.slug} href={`/${item.slug}`} className="catalogo-card group flex items-start gap-3 rounded-xl border border-border bg-card p-3 text-card-foreground sm:p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="hidden rounded-lg bg-primary/10 p-2 text-primary sm:block"><IconeCatalogo nome={item.icone}/></span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold leading-snug">{item.titulo}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.descricao}</p></div><ArrowUpRight aria-hidden className="size-4 shrink-0 text-primary"/></Link>)}</div>
    <div className="mt-5 flex justify-end"><Link href="/servicos-contabeis" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Ver todos os serviços contábeis <ArrowUpRight aria-hidden className="size-4"/></Link></div>
  </div></section>;
}
export function DiferenciaisHome({ itens }: {
    itens: ItemCatalogo[];
}) {
    if (!itens.some(i => i.tipo === 'diferencial' && i.destaque))
        return null;
    return <section aria-labelledby="titulo-diferenciais" className="catalogo-diferenciais bg-background py-10 text-foreground dark:bg-slate-950 dark:text-slate-100 sm:py-12"><div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-3 lg:px-8"><div><p className="text-xs font-semibold uppercase tracking-widest text-primary dark:text-amber-300">Diferenciais da Vincis</p><h2 id="titulo-diferenciais" className="mt-2 text-2xl font-bold">Seu contador pode mudar.<br /><span className="text-primary dark:text-amber-300">Sua liberdade fica.</span></h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground dark:text-slate-300">Compare profissionais independentes e escolha o atendimento adequado à sua necessidade.</p><div className="catalogo-rede mt-4" role="img" aria-label="Sua empresa conectada a diferentes contadores independentes"><svg viewBox="0 0 360 150" aria-hidden="true"><path d="M70 30 L180 75 L290 30 M180 75 L290 125"/><circle className="catalogo-sinal" cx="180" cy="75" r="6"/></svg><span className="catalogo-no catalogo-empresa">Sua empresa</span><span className="catalogo-no catalogo-a">Contador A</span><span className="catalogo-no catalogo-b">Contador B</span><span className="catalogo-no catalogo-c">Contador C</span></div><p className="mt-2 text-xs text-muted-foreground dark:text-slate-400">Conexões ilustrativas. Você escolhe.</p></div><div className="grid grid-cols-2 gap-2 sm:gap-3 lg:col-span-2">{itens.filter(i => i.tipo === 'diferencial' && i.destaque).map(item => <Link key={item.slug} href={`/${item.slug}`} className="catalogo-card rounded-xl border border-border bg-card p-4 text-card-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus-visible:outline-amber-300"><div className="mb-3 flex items-center justify-between text-primary dark:text-amber-300"><IconeCatalogo nome={item.icone}/><ArrowUpRight aria-hidden className="size-4"/></div><h3 className="text-sm font-semibold">{item.titulo}</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground dark:text-slate-300">{item.descricao}</p></Link>)}</div></div></section>;
}
