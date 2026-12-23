import { and, desc, eq, gt, isNull, or } from 'drizzle-orm'
import { db } from '@/db/connection'
import { emissorAcessos, emissorEmpresas, emissorMarcas, empresas, eventosAuditoria, usuarios } from '@/db/schema'
import type { AcaoFiscal } from '../constants/permissoes'
import { acoesDoAcesso } from '../lib/permissoes-fiscais'
import { acessosDeTerceirosLigados } from '../lib/publicacao'

/** Na versão de autoatendimento, só o acesso do próprio dono da empresa vale, mesmo que exista outro gravado. */
const vigente = () =>
  and(eq(emissorAcessos.status, 'ativo'), acessosDeTerceirosLigados() ? undefined : eq(emissorAcessos.papel, 'proprietario'), or(isNull(emissorAcessos.validoAte), gt(emissorAcessos.validoAte, new Date())))

export type AcessoFiscal = {
  acessoId: string
  versao: number
  empresaId: string
  cnpj: string | null
  comprovada: boolean
  papel: string
  acoes: AcaoFiscal[]
}

/**
 * Única porta de entrada para dados fiscais. Lida a cada pedido, então uma
 * revogação vale imediatamente. `possuiPermissao` não é usada aqui de propósito:
 * ela aprova o Gestor Vincis em tudo.
 */
export async function resolverAcessoFiscal(usuarioId: string, empresaId: string): Promise<AcessoFiscal | null> {
  const [linha] = await db
    .select({
      acessoId: emissorAcessos.id,
      versao: emissorAcessos.versao,
      papel: emissorAcessos.papel,
      extras: emissorAcessos.extras,
      cnpj: emissorEmpresas.cnpj,
      situacao: emissorEmpresas.situacao,
    })
    .from(emissorAcessos)
    .innerJoin(emissorEmpresas, eq(emissorEmpresas.empresaId, emissorAcessos.empresaId))
    .innerJoin(empresas, and(eq(empresas.id, emissorAcessos.empresaId), eq(empresas.status, 'ativo')))
    .where(and(eq(emissorAcessos.usuarioId, usuarioId), eq(emissorAcessos.empresaId, empresaId), vigente()))
    .limit(1)
  if (!linha) return null
  const { extras, situacao, ...acesso } = linha
  return { ...acesso, empresaId, comprovada: situacao === 'comprovada', acoes: acoesDoAcesso(linha.papel, extras) }
}

export async function listarEmpresasFiscais(usuarioId: string) {
  return db
    .select({
      empresaId: emissorEmpresas.empresaId,
      nome: empresas.nome,
      cnpj: emissorEmpresas.cnpj,
      situacao: emissorEmpresas.situacao,
      papel: emissorAcessos.papel,
    })
    .from(emissorAcessos)
    .innerJoin(emissorEmpresas, eq(emissorEmpresas.empresaId, emissorAcessos.empresaId))
    .innerJoin(empresas, and(eq(empresas.id, emissorAcessos.empresaId), eq(empresas.status, 'ativo')))
    .where(and(eq(emissorAcessos.usuarioId, usuarioId), vigente()))
    .orderBy(desc(emissorEmpresas.situacao), empresas.nome)
    .limit(100)
}

export async function listarConvitesFiscais(usuarioId: string) {
  return db
    .select({ acessoId: emissorAcessos.id, empresa: empresas.nome, papel: emissorAcessos.papel, extras: emissorAcessos.extras, expiraEm: emissorAcessos.expiraEm })
    .from(emissorAcessos)
    .innerJoin(empresas, eq(empresas.id, emissorAcessos.empresaId))
    .where(and(eq(emissorAcessos.usuarioId, usuarioId), eq(emissorAcessos.status, 'pendente'), gt(emissorAcessos.expiraEm, new Date())))
    .limit(50)
}

/** Pessoas com acesso à empresa. Só para quem pode conceder. */
export async function listarPessoasComAcesso(usuarioId: string, empresaId: string) {
  const acesso = await resolverAcessoFiscal(usuarioId, empresaId)
  if (!acesso?.acoes.includes('conceder')) return []
  return db
    .select({
      acessoId: emissorAcessos.id,
      nome: usuarios.nome,
      email: usuarios.email,
      papel: emissorAcessos.papel,
      extras: emissorAcessos.extras,
      status: emissorAcessos.status,
      validoAte: emissorAcessos.validoAte,
      revogadoEm: emissorAcessos.revogadoEm,
    })
    .from(emissorAcessos)
    .innerJoin(usuarios, eq(usuarios.id, emissorAcessos.usuarioId))
    .where(eq(emissorAcessos.empresaId, empresaId))
    .orderBy(desc(emissorAcessos.updatedAt))
    .limit(200)
}

/** Histórico de acessos da empresa. O histórico de cada nota fica no banco fiscal. */
export async function listarHistoricoDeAcessos(usuarioId: string, empresaId: string) {
  const acesso = await resolverAcessoFiscal(usuarioId, empresaId)
  if (!acesso?.acoes.includes('auditoria')) return []
  return db
    .select({ acao: eventosAuditoria.acao, em: eventosAuditoria.createdAt, autorId: eventosAuditoria.autorId, metadados: eventosAuditoria.metadados })
    .from(eventosAuditoria)
    .where(and(eq(eventosAuditoria.empresaId, empresaId), eq(eventosAuditoria.entidade, 'emissor_acessos')))
    .orderBy(desc(eventosAuditoria.createdAt))
    .limit(200)
}

export async function listarMarcas(empresaId: string) {
  return db
    .select({ ambiente: emissorMarcas.ambiente, serie: emissorMarcas.serie, ultimo: emissorMarcas.ultimo })
    .from(emissorMarcas)
    .where(eq(emissorMarcas.empresaId, empresaId))
    .limit(50)
}
