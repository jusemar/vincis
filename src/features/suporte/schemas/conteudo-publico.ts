import { z } from 'zod'

export const SLUG_BLOCO_CONTATO = 'bloco-contato-vincis'
export const LINKS_FAQ = ['/profissionais', '/servicos-contabeis', '/como-funciona', '/suporte'] as const
export const perguntaPublicaSchema = z.object({
  tipo: z.literal('faq'), pergunta: z.string().trim().min(1).max(180),
  resposta: z.string().trim().min(1).max(6000), ordem: z.number().int().min(0).max(100000),
  naHome: z.boolean(), link: z.enum(LINKS_FAQ).optional(),
}).strict()
export const blocoContatoSchema = z.object({
  tipo: z.literal('contato'), titulo: z.string().trim().min(1).max(180),
  texto: z.string().trim().min(1).max(1000), botao: z.string().trim().min(1).max(80),
  // Somente imagens locais: o gestor não altera o destino do atendimento nem introduz hosts externos.
  imagem: z.string().max(500).refine(v => v === '' || /^\/images\/(?!.*\.\.)(?:[a-zA-Z0-9_ /áéíóúãõâêôç().-])+\.(?:webp|png|jpe?g|avif)$/i.test(v), 'Use uma imagem existente em /images/ ou deixe em branco.'),
  visivel: z.boolean(),
}).strict()
export const atendimentoPublicoSchema = z.discriminatedUnion('tipo', [perguntaPublicaSchema, blocoContatoSchema])
export type ConteudoAtendimento = z.infer<typeof atendimentoPublicoSchema>
export type PerguntaPublica = z.infer<typeof perguntaPublicaSchema> & { id: string }
export type BlocoContato = z.infer<typeof blocoContatoSchema>
export function ehBlocoAtendimento(slug: string) { return slug.startsWith('faq-') || slug === SLUG_BLOCO_CONTATO }
export function novoConteudoAtendimento(tipo: ConteudoAtendimento['tipo']): ConteudoAtendimento {
  return tipo === 'faq' ? { tipo, pergunta: '', resposta: '', ordem: 0, naHome: true } :
    { tipo, titulo: '', texto: '', botao: 'Falar com a Vincis', imagem: '/images/contato/atendimento-headset-ilustrativo.webp', visivel: true }
}
