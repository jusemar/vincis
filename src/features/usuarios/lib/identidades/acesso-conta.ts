import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { eventosAuditoria, googlePendencias, identidadesExternas, tokensUsuario, usuarios } from '@/db/schema'
import { ACOES_AUDITORIA as acoes, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { enviarEmailAvisoAcesso, enviarEmailCodigoSenha } from '@/integracoes/email/enviar-vinculo-google-email'
import { enviarSmsCodigoGoogle } from '@/integracoes/sms/enviar-codigo-google-sms'
import {
  INTERVALO_REENVIO_RECUPERACAO_SEGUNDOS as INTERVALO,
  MAXIMO_TENTATIVAS_CODIGO as MAXIMO,
  VALIDADE_CODIGO_SMS_SEGUNDOS as VALIDADE,
} from '../../constants/recuperacao-senha'
import type { CanalGoogle } from '../../schemas/google'
import { executarAposResposta } from '../apos-resposta'
import { gerarCodigoOtp } from '../gerar-token'
import { avaliarConta, type CanalVerificado, type Transacao } from '../google/conta-vinculavel'
import { mascararCanais, type CanalMascarado } from '../google/pendencias'
import { compararHash, gerarHash } from '../hash-senha'
import { LIMITES_RECUPERACAO } from '../limite-recuperacao'
import { podeRevogarIdentidade } from './metodos-acesso'

/**
 * Métodos de acesso de uma conta já conectada: criar a primeira senha e
 * desvincular o Google. Toda operação trava a linha do usuário, então duas
 * alterações simultâneas nunca deixam a conta sem método válido. A chave
 * estrangeira da migration 0090 garante o mesmo no banco.
 */

const TIPO = 'criacao_senha'
const JANELA_ERROS_MINUTOS = 15

type Falha = { sucesso: false; mensagem: string; bloqueado?: boolean }
const falha = (mensagem: string, bloqueado?: boolean): Falha => ({ sucesso: false, mensagem, ...(bloqueado ? { bloqueado } : {}) })
const INDISPONIVEL = falha('Não é possível alterar o acesso desta conta. Fale com a Vincis.')

async function travarConta(tx: Transacao, usuarioId: string) {
  const [conta] = await tx
    .select({ id: usuarios.id, senhaHash: usuarios.senhaHash })
    .from(usuarios)
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.status, 'ativo')))
    .for('update')
  return conta ?? null
}

async function contarEventos(tx: Transacao, acao: string, usuarioId: string, minutos: number, registro?: string) {
  const [linha] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(eventosAuditoria)
    .where(
      and(
        eq(eventosAuditoria.acao, acao),
        eq(eventosAuditoria.usuarioId, usuarioId),
        gt(eventosAuditoria.createdAt, new Date(Date.now() - minutos * 60_000)),
        registro ? eq(eventosAuditoria.registroAfetado, registro) : undefined,
      ),
    )
  return linha.total
}

function registrar(tx: Transacao, acao: (typeof acoes)[keyof typeof acoes], usuarioId: string, ip: string | null, alvo: { entidade: string; id: string }) {
  return registrarEventoAuditoria(
    { acao, entidade: alvo.entidade, registroAfetado: alvo.id, usuarioId, autorId: usuarioId, origem: 'sistema', ip },
    tx,
  )
}

/** Preso ao pedido, à conta e ao destino: trocar o número ou o e-mail invalida. */
const hashCodigo = (id: string, usuarioId: string, canal: CanalVerificado, codigo: string) =>
  createHash('sha256').update(`otp-senha:${id}:${usuarioId}:${canal.canal}:${canal.destino}:${codigo}`).digest('hex')

/** O dono precisa saber de qualquer mudança que não reconheça. */
export async function avisarMudancaAcesso(usuarioId: string, aviso: 'senha_criada' | 'google_desvinculado') {
  await executarAposResposta(async () => {
    const [conta] = await db
      .select({ nome: usuarios.nome, email: usuarios.email, verificado: usuarios.emailVerificado })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
    if (!conta?.email || !conta.verificado) return
    const envio = await enviarEmailAvisoAcesso({ destinatario: conta.email, nome: conta.nome, aviso })
    if (!envio.sucesso) console.error('[ACESSO_CONTA] Falha no aviso', { motivo: envio.motivo })
  })
}

export type EstadoAcesso = {
  temSenha: boolean
  google: { email: string | null; vinculadoEm: string } | null
  /** Destinos mascarados para o código de criação de senha. */
  canais: CanalMascarado[]
  /** Sem canal verificado não há como confirmar um vínculo. */
  temCanal: boolean
}

/** `null` para contas que não usam o Google, como as da Gestão. */
export async function lerAcessoConta(usuarioId: string): Promise<EstadoAcesso | null> {
  const avaliacao = await avaliarConta(db, usuarioId, true)
  if (!avaliacao || avaliacao.impedimento === 'indisponivel') return null
  const [conta] = await db
    .select({ temSenha: sql<boolean>`${usuarios.senhaHash} is not null` })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
  const [vinculo] = await db
    .select({ email: identidadesExternas.emailProvedor, em: identidadesExternas.vinculadoEm })
    .from(identidadesExternas)
    .where(and(eq(identidadesExternas.usuarioId, usuarioId), isNull(identidadesExternas.revogadoEm)))
  if (!conta) return null
  return {
    temSenha: conta.temSenha,
    google: vinculo ? { email: vinculo.email, vinculadoEm: vinculo.em.toISOString() } : null,
    canais: conta.temSenha ? [] : mascararCanais(avaliacao.canais),
    temCanal: avaliacao.canais.length > 0,
  }
}

export type ResultadoPedidoSenha = { sucesso: true; aguardarSegundos: number; validadeSegundos: number } | Falha

export async function pedirCodigoSenha(usuarioId: string, canal: CanalGoogle, ip: string | null): Promise<ResultadoPedidoSenha> {
  const pedido = await db.transaction(async (tx) => {
    const conta = await travarConta(tx, usuarioId)
    if (!conta) return INDISPONIVEL
    if (conta.senhaHash) return falha('Sua conta já tem uma senha.')
    const avaliacao = await avaliarConta(tx, usuarioId, true)
    const destino = avaliacao?.canais.find((c) => c.canal === canal)
    if (!avaliacao || !destino) return INDISPONIVEL

    const agora = new Date()
    const [recente] = await tx
      .select({ em: tokensUsuario.createdAt })
      .from(tokensUsuario)
      .where(and(eq(tokensUsuario.usuarioId, usuarioId), eq(tokensUsuario.tipo, TIPO)))
      .orderBy(desc(tokensUsuario.createdAt))
      .limit(1)
    if (recente && agora.getTime() - recente.em.getTime() < INTERVALO * 1000)
      return falha('Aguarde 1 minuto antes de pedir outro código.')
    for (const { janelaMinutos, maximo } of LIMITES_RECUPERACAO.porIdentificador)
      if ((await contarEventos(tx, acoes.senhaCriacaoSolicitada, usuarioId, janelaMinutos)) >= maximo)
        return falha('Muitos pedidos de código. Tente novamente mais tarde.')

    const id = randomUUID()
    const codigo = gerarCodigoOtp()
    // Só o código mais recente vale.
    await tx
      .update(tokensUsuario)
      .set({ usadoEm: agora })
      .where(and(eq(tokensUsuario.usuarioId, usuarioId), eq(tokensUsuario.tipo, TIPO), isNull(tokensUsuario.usadoEm)))
    await tx.insert(tokensUsuario).values({
      id,
      usuarioId,
      tipo: TIPO,
      tokenHash: hashCodigo(id, usuarioId, destino, codigo),
      createdAt: agora,
      expiraEm: new Date(agora.getTime() + VALIDADE * 1000),
    })
    await registrar(tx, acoes.senhaCriacaoSolicitada, usuarioId, ip, { entidade: 'tokens_usuario', id })
    return { sucesso: true as const, id, codigo, destino, nome: avaliacao.nome }
  })
  if (!pedido.sucesso) return pedido

  await executarAposResposta(async () => {
    const { destino, codigo, nome, id } = pedido
    const envio =
      destino.canal === 'sms'
        ? await enviarSmsCodigoGoogle({ celularNacional: destino.destino, codigo, uso: 'senha' })
        : await enviarEmailCodigoSenha({ destinatario: destino.destino, nome, codigo })
    if (envio.sucesso) return
    await db.update(tokensUsuario).set({ usadoEm: new Date() }).where(eq(tokensUsuario.id, id))
    console.error('[ACESSO_CONTA] Falha no envio', { canal: destino.canal, motivo: envio.motivo })
  })
  return { sucesso: true, aguardarSegundos: INTERVALO, validadeSegundos: VALIDADE }
}

export async function criarSenhaComCodigo(
  usuarioId: string,
  { codigo, novaSenha }: { codigo: string; novaSenha: string },
  ip: string | null,
): Promise<{ sucesso: true } | Falha> {
  const resultado = await db.transaction(async (tx) => {
    const conta = await travarConta(tx, usuarioId)
    if (!conta) return INDISPONIVEL
    // Trocar uma senha existente é outro fluxo: o da recuperação.
    if (conta.senhaHash) return falha('Sua conta já tem uma senha.')
    const [pedido] = await tx
      .select()
      .from(tokensUsuario)
      .where(
        and(
          eq(tokensUsuario.usuarioId, usuarioId),
          eq(tokensUsuario.tipo, TIPO),
          isNull(tokensUsuario.usadoEm),
          gt(tokensUsuario.expiraEm, new Date()),
        ),
      )
      .orderBy(desc(tokensUsuario.createdAt))
      .limit(1)
      .for('update')
    if (!pedido) return falha('Este código não vale mais. Peça um novo.', true)

    const canais = (await avaliarConta(tx, usuarioId, true))?.canais ?? []
    const esperado = Buffer.from(pedido.tokenHash)
    const confere = canais.some((canal) =>
      timingSafeEqual(Buffer.from(hashCodigo(pedido.id, usuarioId, canal, codigo)), esperado),
    )
    const alvo = { entidade: 'tokens_usuario', id: pedido.id }
    if (!confere) {
      // Contado com a conta travada: pedidos simultâneos não ganham tentativas.
      await registrar(tx, acoes.senhaCriacaoErro, usuarioId, ip, alvo)
      const erros = await contarEventos(tx, acoes.senhaCriacaoErro, usuarioId, 24 * 60, pedido.id)
      if (erros < MAXIMO) return falha('Código incorreto. Confira a mensagem.')
      await tx.update(tokensUsuario).set({ usadoEm: new Date() }).where(eq(tokensUsuario.id, pedido.id))
      return falha('Muitas tentativas incorretas. Peça um novo código.', true)
    }
    const agora = new Date()
    await tx.update(tokensUsuario).set({ usadoEm: agora }).where(eq(tokensUsuario.id, pedido.id))
    await tx.update(usuarios).set({ senhaHash: await gerarHash(novaSenha), updatedAt: agora }).where(eq(usuarios.id, usuarioId))
    await registrar(tx, acoes.senhaCriada, usuarioId, ip, { entidade: 'usuarios', id: usuarioId })
    return { sucesso: true as const }
  })
  if (resultado.sucesso) await avisarMudancaAcesso(usuarioId, 'senha_criada')
  return resultado
}

/** A senha atual prova que o método que vai restar realmente funciona. */
export async function desvincularGoogleComSenha(
  usuarioId: string,
  senha: string,
  ip: string | null,
): Promise<{ sucesso: true } | Falha> {
  const resultado = await db.transaction(async (tx) => {
    const conta = await travarConta(tx, usuarioId)
    if (!conta) return INDISPONIVEL
    const [vinculo] = await tx
      .select({ id: identidadesExternas.id })
      .from(identidadesExternas)
      .where(and(eq(identidadesExternas.usuarioId, usuarioId), isNull(identidadesExternas.revogadoEm)))
    if (!vinculo) return falha('Sua conta não tem um Google vinculado.')
    if (!conta.senhaHash) return falha('Crie uma senha antes de desvincular o Google.')
    if ((await contarEventos(tx, acoes.googleDesvinculoErro, usuarioId, JANELA_ERROS_MINUTOS)) >= MAXIMO)
      return falha('Muitas tentativas incorretas. Aguarde 15 minutos.', true)
    const alvo = { entidade: 'usuarios_identidades_externas', id: vinculo.id }
    if (!(await compararHash(senha, conta.senhaHash))) {
      await registrar(tx, acoes.googleDesvinculoErro, usuarioId, ip, alvo)
      return falha('Senha incorreta.')
    }
    if (!(await podeRevogarIdentidade(tx, usuarioId, vinculo.id))) return INDISPONIVEL
    const agora = new Date()
    await tx.update(identidadesExternas).set({ revogadoEm: agora, updatedAt: agora }).where(eq(identidadesExternas.id, vinculo.id))
    // Um vínculo pela metade não pode religar o Google logo depois.
    await tx
      .update(googlePendencias)
      .set({ concluidaEm: agora, codigoHash: null })
      .where(and(eq(googlePendencias.usuarioId, usuarioId), isNull(googlePendencias.concluidaEm)))
    await registrar(tx, acoes.googleDesvinculado, usuarioId, ip, alvo)
    return { sucesso: true as const }
  })
  if (resultado.sucesso) await avisarMudancaAcesso(usuarioId, 'google_desvinculado')
  return resultado
}
