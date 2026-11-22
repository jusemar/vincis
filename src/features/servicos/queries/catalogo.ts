import { asc, or, like } from 'drizzle-orm';
import { cache } from 'react';
import { db } from '@/db/connection';
import { cmsPaginas } from '@/db/schema';
import { itemCatalogoSchema, type ItemCatalogo } from '../lib/schema';
/** Páginas do catálogo usam o mesmo ciclo editorial, RBAC e auditoria do CMS. */
export const listarCatalogo = cache(async (): Promise<ItemCatalogo[]> => {
    const linhas = await db.select({ slug: cmsPaginas.slug, status: cmsPaginas.status, conteudo: cmsPaginas.conteudo })
        .from(cmsPaginas).where(or(like(cmsPaginas.slug, 'servico-%'), like(cmsPaginas.slug, 'diferencial-%')))
        .orderBy(asc(cmsPaginas.slug));
    const itens = new Map<string, ItemCatalogo>();
    for (const linha of linhas) {
        itens.delete(linha.slug);
        if (linha.status !== 'publicada')
            continue;
        const documento = linha.conteudo as {
            attrs?: {
                catalogo?: unknown;
            };
        };
        const validacao = itemCatalogoSchema.safeParse(documento.attrs?.catalogo);
        if (validacao.success)
            itens.set(linha.slug, { ...validacao.data, slug: linha.slug });
    }
    return [...itens.values()].sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR'));
});
/** Uma indisponibilidade editorial não pode derrubar a Home inteira. */
export async function listarDestaquesHome(): Promise<ItemCatalogo[]> {
    try {
        return await listarCatalogo();
    }
    catch (erro) {
        console.error('[CATALOGO_HOME_INDISPONIVEL]', { tipo: erro instanceof Error ? erro.name : 'desconhecido' });
        return [];
    }
}

export async function buscarItemCatalogo(slug: string): Promise<ItemCatalogo | undefined> {
  if (!/^(servico|diferencial)-[a-z0-9-]+$/.test(slug)) return undefined
  return (await listarCatalogo()).find(item => item.slug === slug)
}
