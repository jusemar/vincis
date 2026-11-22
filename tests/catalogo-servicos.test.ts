import { describe, expect, it } from 'vitest';
import { CONTEUDOS_INICIAIS } from '../src/features/servicos/constants/conteudos-iniciais';
import { itemCatalogoSchema } from '../src/features/servicos/lib/schema';
import { conteudoPaginaSchema } from '../src/features/cms/nucleo/conteudo/schema';
import { filtrarCatalogo } from '../src/features/servicos/lib/filtrar-catalogo';
describe('Catálogo editorial', () => {
    it('aceita os modelos no documento validado do CMS e recusa conteúdo inválido', () => {
        for (const item of CONTEUDOS_INICIAIS)
            expect(conteudoPaginaSchema.safeParse({ type: 'doc', attrs: { catalogo: item }, content: [] }).success).toBe(true);
        expect(itemCatalogoSchema.safeParse({ ...CONTEUDOS_INICIAIS[0], ordem: -1 }).success).toBe(false);
        expect(conteudoPaginaSchema.safeParse({ type: 'doc', attrs: { catalogo: { ...CONTEUDOS_INICIAIS[0], introducao: '' } }, content: [] }).success).toBe(false);
    });
    it('busca sem acentos, separa os diferenciais e limita paginação', () => {
        expect(filtrarCatalogo(CONTEUDOS_INICIAIS, 'regularizacao', '', 1).filtrados.map(i => i.slug)).toEqual(['servico-mei']);
        expect(filtrarCatalogo(CONTEUDOS_INICIAIS, '', 'MEI', 999).atual).toBe(1);
        expect(filtrarCatalogo(CONTEUDOS_INICIAIS, '', '', 1).filtrados).toHaveLength(8);
    });
});
