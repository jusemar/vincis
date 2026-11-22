'use server'
import { db } from '@/db/connection'
import { cmsPaginas } from '@/db/schema'
import { ATENDIMENTO_INICIAL } from '@/features/suporte/constants/atendimento-inicial'
import { exigirAdministradorCms } from '../integracao/autorizacao'
import { ACOES_CMS, registrarEventoCms } from '../integracao/auditoria'
import { conteudoPaginaSchema } from '../nucleo/conteudo/schema'
import { CMS_SEM_AUTORIZACAO } from '../lib/respostas'
import { revalidarCms } from '../lib/revalidacao'
/** Inicialização explícita; nunca sobrescreve conteúdo editado, despublicado ou arquivado. */
export async function cadastrarAtendimentoInicialCms() {
  const gestor = await exigirAdministradorCms()
  if (!gestor) return CMS_SEM_AUTORIZACAO
  const quantidade = await db.transaction(async tx => {
    let quantidade = 0
    for (const item of ATENDIMENTO_INICIAL) {
      const conteudo = conteudoPaginaSchema.parse({ type: 'doc', content: [], attrs: { atendimento: item.atendimento } })
      const [pagina] = await tx.insert(cmsPaginas).values({ titulo: item.titulo, slug: item.slug, conteudo, status: 'publicada',
        publicadaEm: new Date(), autorId: gestor.id, atualizadoPorId: gestor.id,
      }).onConflictDoNothing({ target: cmsPaginas.slug }).returning({ id: cmsPaginas.id })
      if (!pagina) continue
      for (const acao of [ACOES_CMS.paginaCriada, ACOES_CMS.paginaPublicada]) {
        await registrarEventoCms({ acao, entidade: 'cms_pagina', registroAfetado: pagina.id, autorId: gestor.id,
          metadados: { slug: item.slug, origem: 'atendimento_inicial' } }, tx)
      }
      quantidade++
    }
    return quantidade
  })
  revalidarCms({ slugs: ATENDIMENTO_INICIAL.map(i=>i.slug), publicadas: true })
  return { sucesso: true as const, mensagem: quantidade ? `${quantidade} conteúdos de FAQ e contato cadastrados.` : 'Os conteúdos de FAQ e contato já estão cadastrados.' }
}
