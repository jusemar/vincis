import { and, eq, notExists, sql, type SQL } from 'drizzle-orm'
import { db } from '@/db/connection'
import { notificacaoEnvios, notificacaoPreferencias, usuarios } from '@/db/schema'
import { ACOES_AUDITORIA, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import {
  PADRAO_ATIVO,
  type CanalEnvio,
  type EventoEnvio,
  type OrigemPreferencia,
} from '../constants/envios'
import { lerTokenCancelamento } from './token-cancelamento'

/** Lê a escolha da pessoa; sem escolha, o padrão do evento. */
export async function avisoAtivo(usuarioId: string, evento: EventoEnvio, canal: CanalEnvio) {
  const [linha] = await db
    .select({ ativo: notificacaoPreferencias.ativo })
    .from(notificacaoPreferencias)
    .where(
      and(
        eq(notificacaoPreferencias.usuarioId, usuarioId),
        eq(notificacaoPreferencias.evento, evento),
        eq(notificacaoPreferencias.canal, canal),
      ),
    )
    .limit(1)
  return linha?.ativo ?? PADRAO_ATIVO[evento]
}

/** A mesma regra em SQL. Depende de `usuarios` estar no `from` da consulta. */
export function condicaoAvisoAtivo(evento: EventoEnvio, canal: CanalEnvio): SQL {
  // Só a escolha contrária ao padrão muda a resposta.
  const padrao = PADRAO_ATIVO[evento]
  const contraria = db
    .select({ um: sql`1` })
    .from(notificacaoPreferencias)
    .where(
      and(
        eq(notificacaoPreferencias.usuarioId, usuarios.id),
        eq(notificacaoPreferencias.evento, evento),
        eq(notificacaoPreferencias.canal, canal),
        eq(notificacaoPreferencias.ativo, !padrao),
      ),
    )
  return padrao ? notExists(contraria) : sql`exists ${contraria}`
}

/** Grava a escolha e a audita. Repetir a mesma escolha não gera novo registro. */
export async function salvarPreferencia(dados: {
  usuarioId: string
  evento: EventoEnvio
  canal: CanalEnvio
  ativo: boolean
  origem: OrigemPreferencia
  ip?: string | null
}) {
  const { usuarioId, evento, canal, ativo, origem } = dados
  await db.transaction(async (tx) => {
    const alteradas = await tx
      .insert(notificacaoPreferencias)
      .values({ usuarioId, evento, canal, ativo, origem })
      .onConflictDoUpdate({
        target: [
          notificacaoPreferencias.usuarioId,
          notificacaoPreferencias.evento,
          notificacaoPreferencias.canal,
        ],
        set: { ativo, origem, updatedAt: new Date() },
        setWhere: sql`${notificacaoPreferencias.ativo} <> ${ativo}`,
      })
      .returning({ id: notificacaoPreferencias.id })
    if (!alteradas.length) return

    await registrarEventoAuditoria(
      {
        acao: ACOES_AUDITORIA.preferenciaNotificacaoAlterada,
        entidade: 'notificacao_preferencias',
        registroAfetado: alteradas[0].id,
        // Pelo link não há sessão: quem agiu tem o e-mail, não uma conta aberta.
        autorId: origem === 'perfil' ? usuarioId : null,
        usuarioId,
        origem: origem === 'perfil' ? 'admin' : 'sistema',
        ip: dados.ip ?? null,
        metadados: { evento, canal, ativo, por: origem },
      },
      tx,
    )
  })
}

/** Cancela o aviso do e-mail que trouxe este token — só aquele evento e canal. */
export async function cancelarPorToken(
  token: unknown,
  origem: Extract<OrigemPreferencia, 'link_email' | 'provedor_email'>,
  ip: string | null,
): Promise<boolean> {
  const segredo = process.env.NOTIFICACOES_SEGREDO?.trim()
  const envioId = segredo ? lerTokenCancelamento(token, segredo) : null
  if (!envioId) return false

  const [envio] = await db
    .select({
      usuarioId: notificacaoEnvios.destinatarioId,
      evento: notificacaoEnvios.evento,
      canal: notificacaoEnvios.canal,
    })
    .from(notificacaoEnvios)
    .where(eq(notificacaoEnvios.id, envioId))
    .limit(1)
  if (!envio) return false

  await salvarPreferencia({
    usuarioId: envio.usuarioId,
    evento: envio.evento as EventoEnvio,
    canal: envio.canal as CanalEnvio,
    ativo: false,
    origem,
    ip,
  })
  return true
}
