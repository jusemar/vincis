'use server'

import { db } from '@/db/connection'
import { cmsPaginas } from '@/db/schema'
import { CONTEUDOS_INICIAIS } from '@/features/servicos/constants/conteudos-iniciais'
import { PUBLICOS_INICIAIS } from '@/features/servicos/constants/publicos'
import { conteudoPaginaSchema } from '../nucleo/conteudo/schema'
import { exigirAdministradorCms } from '../integracao/autorizacao'
import { ACOES_CMS, registrarEventoCms } from '../integracao/auditoria'
import { CMS_SEM_AUTORIZACAO } from '../lib/respostas'
import { revalidarCms } from '../lib/revalidacao'

/** Inicialização explícita e idempotente: nunca sobrescreve edição, rascunho ou arquivo. */
export async function cadastrarConteudosIniciaisCms() {
  const gestor = await exigirAdministradorCms()
  if (!gestor) return CMS_SEM_AUTORIZACAO
  const quantidade = await db.transaction(async tx => {
    let criadas = 0
    for (const item of CONTEUDOS_INICIAIS) {
      const conteudo = conteudoPaginaSchema.parse({
        type: 'doc', content: [], attrs: { catalogo: { ...item, publico: PUBLICOS_INICIAIS[item.slug] } },
      })
      const [pagina] = await tx.insert(cmsPaginas).values({
        titulo: item.titulo, slug: item.slug, conteudo, status: 'publicada',
        descricaoSeo: item.descricao, publicadaEm: new Date(), autorId: gestor.id, atualizadoPorId: gestor.id,
      }).onConflictDoNothing({ target: cmsPaginas.slug }).returning({ id: cmsPaginas.id })
      if (!pagina) continue
      for (const acao of [ACOES_CMS.paginaCriada, ACOES_CMS.paginaPublicada]) {
        await registrarEventoCms({ acao, entidade: 'cms_pagina', registroAfetado: pagina.id, autorId: gestor.id,
          metadados: { slug: item.slug, origem: 'conteudos_iniciais_catalogo' } }, tx)
      }
      criadas++
    }
    return criadas
  })
  revalidarCms({ slugs: CONTEUDOS_INICIAIS.map(item => item.slug), publicadas: true })
  return { sucesso: true as const, mensagem: quantidade ? `${quantidade} conteúdos iniciais cadastrados no CMS.` : 'Os conteúdos iniciais já estão cadastrados.' }
}
