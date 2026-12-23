'use server'

import { and, eq, gt, inArray, ne } from 'drizzle-orm'
import { db } from '@/db/connection'
import { emissorAcessos, emissorEmpresas, usuarios } from '@/db/schema'
import { ACOES_AUDITORIA, registrarEventoAuditoria, type AcaoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { ipDaRequisicao } from '@/features/usuarios/lib/limite-recuperacao'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { DIAS_CONVITE_FISCAL } from '../constants/permissoes'
import { ehPapelFiscal, podeConcederPapel } from '../lib/permissoes-fiscais'
import { acessosDeTerceirosLigados } from '../lib/publicacao'
import { resolverAcessoFiscal } from '../queries/acessos'
import {
  AlterarAcessoFiscalSchema,
  ConvidarAcessoFiscalSchema,
  ResponderConviteFiscalSchema,
  RevogarAcessoFiscalSchema,
} from '../schemas/acessos'

type Resultado = { ok: true } | { ok: false; erro: string }
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
class Recusa extends Error {}
const SEM_PERMISSAO = 'Você não tem permissão para gerenciar os acessos desta empresa.'

async function executar(tarefa: (usuarioId: string, ip: string | null) => Promise<void>): Promise<Resultado> {
  // As quatro ações passam por aqui: desligadas, nenhuma altera acesso algum.
  if (!acessosDeTerceirosLigados()) return { ok: false, erro: 'Esta função ainda não está disponível.' }
  const sessao = await obterSessaoServidor()
  if (!sessao) return { ok: false, erro: 'Entre na sua conta para continuar.' }
  try {
    await tarefa(sessao.id, await ipDaRequisicao())
    return { ok: true }
  } catch (erro) {
    return { ok: false, erro: erro instanceof Recusa ? erro.message : 'Não foi possível concluir. Tente novamente.' }
  }
}

async function auditar(tx: Tx, acao: AcaoAuditoria, autorId: string, ip: string | null, a: typeof emissorAcessos.$inferSelect) {
  await registrarEventoAuditoria(
    {
      acao, entidade: 'emissor_acessos', registroAfetado: a.id, autorId, usuarioId: a.usuarioId, empresaId: a.empresaId, origem: 'sistema', ip,
      metadados: { papel: a.papel, extras: a.extras, versao: a.versao, validoAte: a.validoAte?.toISOString() ?? null },
    },
    tx,
  )
}

/** Trava a empresa: duas pessoas alterando acessos ao mesmo tempo nunca deixam a empresa sem proprietário. */
async function travarEmpresa(tx: Tx, empresaId: string) {
  await tx.select({ id: emissorEmpresas.empresaId }).from(emissorEmpresas).where(eq(emissorEmpresas.empresaId, empresaId)).for('update')
}

async function exigirOutroProprietario(tx: Tx, a: typeof emissorAcessos.$inferSelect) {
  const [outro] = await tx
    .select({ id: emissorAcessos.id })
    .from(emissorAcessos)
    .where(and(eq(emissorAcessos.empresaId, a.empresaId), eq(emissorAcessos.papel, 'proprietario'), eq(emissorAcessos.status, 'ativo'), ne(emissorAcessos.id, a.id)))
    .limit(1)
  if (!outro) throw new Recusa('A empresa precisa ter pelo menos um proprietário.')
}

/** O acesso alvo, com a empresa travada e a autorização de quem pede já conferida. */
async function acessoGerenciavel(tx: Tx, acessoId: string, usuarioId: string) {
  const [previo] = await tx.select({ empresaId: emissorAcessos.empresaId }).from(emissorAcessos).where(eq(emissorAcessos.id, acessoId))
  if (!previo) throw new Recusa(SEM_PERMISSAO)
  await travarEmpresa(tx, previo.empresaId)
  const [alvo] = await tx
    .select()
    .from(emissorAcessos)
    .where(and(eq(emissorAcessos.id, acessoId), inArray(emissorAcessos.status, ['pendente', 'ativo'])))
  const meu = await resolverAcessoFiscal(usuarioId, previo.empresaId)
  // Mesma resposta para acesso inexistente, encerrado ou de outra empresa.
  if (!alvo || (alvo.usuarioId !== usuarioId && !meu?.acoes.includes('conceder'))) throw new Recusa(SEM_PERMISSAO)
  return { alvo, meu }
}

export async function convidarAcessoFiscal(entrada: unknown): Promise<Resultado> {
  const lido = ConvidarAcessoFiscalSchema.safeParse(entrada)
  if (!lido.success) return { ok: false, erro: lido.error.issues[0].message }
  const { empresaId, email, papel, extras, validoAte } = lido.data
  return executar(async (usuarioId, ip) => {
    await db.transaction(async (tx) => {
      await travarEmpresa(tx, empresaId)
      const meu = await resolverAcessoFiscal(usuarioId, empresaId)
      if (!meu?.acoes.includes('conceder') || !podeConcederPapel(meu.papel, papel)) throw new Recusa(SEM_PERMISSAO)
      if (!meu.comprovada) throw new Recusa('Importe o certificado digital da empresa antes de convidar outras pessoas.')
      const [pessoa] = await tx.select({ id: usuarios.id }).from(usuarios).where(and(eq(usuarios.email, email), eq(usuarios.status, 'ativo')))
      if (!pessoa) throw new Recusa('Não encontramos uma conta Vincis ativa com este e-mail.')
      const [vivo] = await tx
        .select()
        .from(emissorAcessos)
        .where(and(eq(emissorAcessos.empresaId, empresaId), eq(emissorAcessos.usuarioId, pessoa.id), inArray(emissorAcessos.status, ['pendente', 'ativo'])))
      const vencido = vivo && (vivo.status === 'pendente' ? vivo.expiraEm : vivo.validoAte)
      if (vivo && !(vencido && vencido <= new Date())) throw new Recusa('Esta pessoa já tem acesso ou um convite em aberto.')
      if (vivo) await tx.update(emissorAcessos).set({ status: 'revogado', revogadoEm: new Date(), revogadoPorId: usuarioId, updatedAt: new Date() }).where(eq(emissorAcessos.id, vivo.id))
      const [novo] = await tx
        .insert(emissorAcessos)
        .values({ empresaId, usuarioId: pessoa.id, papel, extras, validoAte, concedidoPorId: usuarioId, expiraEm: new Date(Date.now() + DIAS_CONVITE_FISCAL * 86400000) })
        .returning()
      await auditar(tx, ACOES_AUDITORIA.acessoFiscalConvidado, usuarioId, ip, novo)
    })
  })
}

export async function responderConviteFiscal(entrada: unknown): Promise<Resultado> {
  const lido = ResponderConviteFiscalSchema.safeParse(entrada)
  if (!lido.success) return { ok: false, erro: 'Convite inválido.' }
  return executar(async (usuarioId, ip) => {
    await db.transaction(async (tx) => {
      const [a] = await tx
        .update(emissorAcessos)
        .set({ status: lido.data.aceitar ? 'ativo' : 'recusado', respondidoEm: new Date(), updatedAt: new Date() })
        .where(and(eq(emissorAcessos.id, lido.data.acessoId), eq(emissorAcessos.usuarioId, usuarioId), eq(emissorAcessos.status, 'pendente'), gt(emissorAcessos.expiraEm, new Date())))
        .returning()
      if (!a) throw new Recusa('Este convite não está mais disponível.')
      await auditar(tx, lido.data.aceitar ? ACOES_AUDITORIA.acessoFiscalAceito : ACOES_AUDITORIA.acessoFiscalRecusado, usuarioId, ip, a)
    })
  })
}

export async function alterarAcessoFiscal(entrada: unknown): Promise<Resultado> {
  const lido = AlterarAcessoFiscalSchema.safeParse(entrada)
  if (!lido.success) return { ok: false, erro: lido.error.issues[0].message }
  const { acessoId, papel, extras, validoAte } = lido.data
  return executar(async (usuarioId, ip) => {
    await db.transaction(async (tx) => {
      const { alvo, meu } = await acessoGerenciavel(tx, acessoId, usuarioId)
      if (!meu?.acoes.includes('conceder') || !ehPapelFiscal(alvo.papel) || !podeConcederPapel(meu.papel, alvo.papel) || !podeConcederPapel(meu.papel, papel))
        throw new Recusa(SEM_PERMISSAO)
      if (alvo.papel === 'proprietario' && papel !== 'proprietario') await exigirOutroProprietario(tx, alvo)
      const [a] = await tx.update(emissorAcessos).set({ papel, extras, validoAte, versao: alvo.versao + 1, updatedAt: new Date() }).where(eq(emissorAcessos.id, alvo.id)).returning()
      await auditar(tx, ACOES_AUDITORIA.acessoFiscalAlterado, usuarioId, ip, a)
    })
  })
}

/** Quem administra retira o acesso de outra pessoa. Qualquer pessoa pode sair por conta própria. */
export async function revogarAcessoFiscal(entrada: unknown): Promise<Resultado> {
  const lido = RevogarAcessoFiscalSchema.safeParse(entrada)
  if (!lido.success) return { ok: false, erro: 'Acesso inválido.' }
  return executar(async (usuarioId, ip) => {
    await db.transaction(async (tx) => {
      const { alvo, meu } = await acessoGerenciavel(tx, lido.data.acessoId, usuarioId)
      if (alvo.usuarioId !== usuarioId && !(meu && ehPapelFiscal(alvo.papel) && podeConcederPapel(meu.papel, alvo.papel))) throw new Recusa(SEM_PERMISSAO)
      if (alvo.papel === 'proprietario' && alvo.status === 'ativo') await exigirOutroProprietario(tx, alvo)
      const [a] = await tx
        .update(emissorAcessos)
        .set({ status: 'revogado', versao: alvo.versao + 1, revogadoEm: new Date(), revogadoPorId: usuarioId, updatedAt: new Date() })
        .where(eq(emissorAcessos.id, alvo.id))
        .returning()
      await auditar(tx, ACOES_AUDITORIA.acessoFiscalRevogado, usuarioId, ip, a)
    })
  })
}
