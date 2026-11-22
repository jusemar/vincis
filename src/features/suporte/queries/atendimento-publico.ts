import { unstable_cache } from 'next/cache'
import { and, eq, or, like } from 'drizzle-orm'
import { db } from '@/db/connection'
import { cmsPaginas } from '@/db/schema'
import { atendimentoPublicoSchema, SLUG_BLOCO_CONTATO, type PerguntaPublica, type BlocoContato } from '../schemas/conteudo-publico'
export const TAG_ATENDIMENTO_PUBLICO = 'cms-atendimento-publico'
const lerAtendimento = unstable_cache(async () => {
  const linhas = await db.select({ id: cmsPaginas.id, slug: cmsPaginas.slug, conteudo: cmsPaginas.conteudo }).from(cmsPaginas)
    .where(and(eq(cmsPaginas.status, 'publicada'), or(like(cmsPaginas.slug, 'faq-%'), eq(cmsPaginas.slug, SLUG_BLOCO_CONTATO))))
  const perguntas: PerguntaPublica[] = []
  let contato: BlocoContato | null = null
  for (const linha of linhas) {
    const documento = linha.conteudo as { attrs?: { atendimento?: unknown } }
    const validacao = atendimentoPublicoSchema.safeParse(documento.attrs?.atendimento)
    if (!validacao.success) continue
    if (validacao.data.tipo === 'faq' && validacao.data.naHome) perguntas.push({ ...validacao.data, id: linha.id })
    if (linha.slug === SLUG_BLOCO_CONTATO && validacao.data.tipo === 'contato' && validacao.data.visivel) contato = validacao.data
  }
  perguntas.sort((a,b) => a.ordem-b.ordem || a.id.localeCompare(b.id))
  return { perguntas, contato }
}, ['cms-atendimento-publico'], { tags: [TAG_ATENDIMENTO_PUBLICO], revalidate: 3600 })
export async function obterAtendimentoPublico() {
  try { return await lerAtendimento() }
  catch (erro) {
    console.error('[ATENDIMENTO_PUBLICO_INDISPONIVEL]', { tipo: erro instanceof Error ? erro.name : 'desconhecido' })
    return { perguntas: [] as PerguntaPublica[], contato: null as BlocoContato | null }
  }
}
