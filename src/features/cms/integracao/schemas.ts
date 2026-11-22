import { z } from 'zod'
import { atendimentoPublicoSchema, ehBlocoAtendimento, SLUG_BLOCO_CONTATO } from '@/features/suporte/schemas/conteudo-publico'
import { criarSchemasCms } from '../nucleo/schemas'
import type { NoConteudo } from '../nucleo/conteudo/schema'
import { itemCatalogoSchema } from '@/features/servicos/lib/schema'
import { slugReservadoVincis } from './rotas-reservadas'

const base = criarSchemasCms({ slugReservado: slugReservadoVincis })
type DadosPagina = { slug: string; titulo: string; conteudo: NoConteudo }
function conferirCatalogo(dados: DadosPagina, contexto: z.RefinementCtx) {
  const item = itemCatalogoSchema.safeParse(dados.conteudo.attrs?.catalogo)
  const enderecoCatalogo = /^(servico|diferencial)-/.test(dados.slug)
  if (enderecoCatalogo && !item.success) {
    contexto.addIssue({ code: 'custom', path: ['conteudo'], message: 'Preencha os campos do serviço ou diferencial.' })
  }
  if (item.success && !itemCatalogoSchema.shape.titulo.safeParse(dados.titulo).success) {
    contexto.addIssue({ code: 'custom', path: ['titulo'], message: 'Use no máximo 160 caracteres no título do catálogo.' })
  }
  if (item.success && !dados.slug.startsWith(`${item.data.tipo}-`)) {
    contexto.addIssue({ code: 'custom', path: ['slug'], message: `O endereço deste conteúdo deve começar por ${item.data.tipo}-.` })
  }
}
function conferirAtendimento(dados: DadosPagina, contexto: z.RefinementCtx) {
  const item = atendimentoPublicoSchema.safeParse(dados.conteudo.attrs?.atendimento)
  if (ehBlocoAtendimento(dados.slug) && !item.success) contexto.addIssue({ code: 'custom', path: ['conteudo'], message: 'Preencha os campos da FAQ ou do contato.' })
  if (!item.success) return
  if (item.data.tipo === 'faq' && !dados.slug.startsWith('faq-')) contexto.addIssue({ code: 'custom', path: ['slug'], message: 'O endereço da pergunta deve começar por faq-.' })
  if (item.data.tipo === 'contato' && dados.slug !== SLUG_BLOCO_CONTATO) contexto.addIssue({ code: 'custom', path: ['slug'], message: 'Use o endereço reservado do bloco de contato.' })
}
function normalizarAtendimento<T extends DadosPagina>(dados: T): T {
  const item = atendimentoPublicoSchema.safeParse(dados.conteudo.attrs?.atendimento)
  if (!item.success) return dados
  const atendimento = item.data.tipo === 'faq' ? { ...item.data, pergunta: dados.titulo } : { ...item.data, titulo: dados.titulo }
  return { ...dados, conteudo: { ...dados.conteudo, attrs: { atendimento } } }
}
/** Título e endereço possuem uma única fonte, inclusive para chamadas diretas às actions. */
function normalizarCatalogo<T extends DadosPagina>(dados: T): T {
  const item = itemCatalogoSchema.safeParse(dados.conteudo.attrs?.catalogo)
  if (!item.success) return dados
  return { ...dados, conteudo: { ...dados.conteudo, attrs: { catalogo: { ...item.data, titulo: dados.titulo, slug: dados.slug } } } }
}
export const schemasCms = {
  ...base,
  criarPagina: base.criarPagina.superRefine(conferirCatalogo).superRefine(conferirAtendimento).transform(normalizarCatalogo).transform(normalizarAtendimento),
  editarPagina: base.editarPagina.superRefine(conferirCatalogo).superRefine(conferirAtendimento).transform(normalizarCatalogo).transform(normalizarAtendimento),
}
