import { z } from 'zod';
export const itemCatalogoSchema = z.object({
    slug: z.string().regex(/^(servico|diferencial)-[a-z0-9-]+$/).max(150),
    titulo: z.string().trim().min(1).max(160),
    descricao: z.string().trim().min(1).max(300),
    categoria: z.string().trim().min(1).max(80),
    tipo: z.enum(['servico', 'diferencial']),
    icone: z.string().max(30),
    ordem: z.number().int().min(0).max(100000),
    destaque: z.boolean(),
    publico: z.string().trim().max(10000).optional(),
    introducao: z.string().trim().min(1).max(10000),
    etapas: z.array(z.string().trim().min(1).max(2000)).min(1).max(12),
    perguntas: z.array(z.object({ pergunta: z.string().min(1).max(500), resposta: z.string().min(1).max(4000) })).max(20),
});
export type ItemCatalogo = z.infer<typeof itemCatalogoSchema>;
