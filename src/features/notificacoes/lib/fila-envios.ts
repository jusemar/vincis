import { and, asc, eq, gte, lt, lte, ne, or, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { notificacaoEnvios } from '@/db/schema'
import type { ExecutorDb } from '@/features/atendimentos/lib/executor'
import type { CanalEnvio, EventoEnvio } from '../constants/envios'

/**
 * A fila dos avisos externos: gravar, reservar um e registrar o desfecho.
 *
 * O ritmo e os tetos são conferidos **no banco**, sob uma trava curta, porque
 * várias funções podem processar a fila ao mesmo tempo e cada uma só conhece os
 * próprios envios.
 */

/** Mais que isto sem desfecho: a função que reservou morreu no caminho. */
const RESERVA_ABANDONADA_MS = 5 * 60_000
/** O provedor guarda a chave de repetição por 24 h; a margem evita a virada. */
const JANELA_IDEMPOTENCIA_MS = 23 * 60 * 60_000
/** Período em que o rodízio compara quem recebeu mais e quem recebeu menos. */
const JANELA_RODIZIO_MS = 30 * 24 * 60 * 60_000
/** Envios por segundo. O limite da conta é 10, dividido com os essenciais. */
export const RITMO_POR_SEGUNDO = 3
/** Espera antes de cada nova tentativa. As duas primeiras cabem na mesma execução. */
const ESPERAS_MS = [5_000, 30_000, 10 * 60_000, 60 * 60_000, 6 * 60 * 60_000]

/** Falhas em que o e-mail **pode** ter saído. */
const MOTIVOS_INCERTOS = ['resultado_incerto', 'provedor_indisponivel']

export type EnvioReservado = {
  id: string
  destinatarioId: string
  evento: EventoEnvio
  recursoId: string
}

/** Grava os envios de um fato, na transação dele. O repetido é ignorado. */
export async function enfileirarEnvios(
  executor: ExecutorDb,
  dados: { destinatarios: string[]; evento: EventoEnvio; canal: CanalEnvio; recursoId: string },
) {
  if (!dados.destinatarios.length) return
  const agora = new Date()
  await executor
    .insert(notificacaoEnvios)
    .values(
      [...new Set(dados.destinatarios)].map((destinatarioId) => ({
        destinatarioId,
        evento: dados.evento,
        canal: dados.canal,
        recursoId: dados.recursoId,
        proximaTentativaEm: agora,
        createdAt: agora,
      })),
    )
    .onConflictDoNothing()
}

type Reserva =
  | { tipo: 'envio'; envio: EnvioReservado }
  | { tipo: 'aguardar' }
  | { tipo: 'cota' }
  | { tipo: 'vazia' }

/**
 * Quanto da cota os avisos já consumiram, em mensagens (a cópia conta).
 *
 * É a conta que decide se um envio sai, e a mesma que a Central mostra. Não
 * inclui os e-mails essenciais, que têm a outra metade da cota.
 */
export async function consultarUsoDaCota(
  executor: Pick<ExecutorDb, 'select'>,
  canal: CanalEnvio,
  agora = new Date(),
) {
  // Dia e mês em UTC, como o provedor conta a cota.
  const dia = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()))
  const mes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1))
  const umSegundoAntes = new Date(agora.getTime() - 1000)
  const t = notificacaoEnvios
  const desde = (data: Date) => sql`${t.ultimaTentativaEm} >= ${data.toISOString()}::timestamp`

  const [uso] = await executor
    .select({
      dia: sql<number>`coalesce(sum(${t.mensagens}) filter (where ${desde(dia)}), 0)::int`,
      mes: sql<number>`coalesce(sum(${t.mensagens}), 0)::int`,
      segundo: sql<number>`count(*) filter (where ${t.ultimaTentativaEm} > ${umSegundoAntes.toISOString()}::timestamp)::int`,
      // O provedor já recusou por cota hoje: só volta a tentar amanhã.
      recusado: sql<boolean>`coalesce(bool_or(${t.motivo} in ('cota_diaria', 'cota_mensal') and ${desde(dia)}), false)`,
    })
    .from(t)
    .where(and(eq(t.canal, canal), ne(t.status, 'cancelado'), desde(mes)))
  return uso
}

export async function reservarProximoEnvio(
  canal: CanalEnvio,
  limites: { diario: number; mensal: number },
  /** Mensagens que cada envio consome da cota: 2 com a cópia oculta. */
  mensagens = 1,
  agora = new Date(),
): Promise<Reserva> {
  const abandonada = new Date(agora.getTime() - RESERVA_ABANDONADA_MS)
  const t = notificacaoEnvios

  return db.transaction(async (tx) => {
    // Trava de transação: funciona também atrás do pooler do Neon.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`notificacao_envios:${canal}`}))`)

    const uso = await consultarUsoDaCota(tx, canal, agora)
    if (
      uso.recusado ||
      uso.dia + mensagens > limites.diario ||
      uso.mes + mensagens > limites.mensal
    )
      return { tipo: 'cota' }
    if (uso.segundo >= RITMO_POR_SEGUNDO) return { tipo: 'aguardar' }

    // Passou da janela em que o provedor reconhece a repetição: tentar de novo
    // poderia entregar o mesmo aviso duas vezes. Fica registrado como falha.
    await tx
      .update(t)
      .set({ status: 'falhou', motivo: 'resultado_incerto' })
      .where(
        and(
          eq(t.canal, canal),
          lt(t.primeiraTentativaEm, new Date(agora.getTime() - JANELA_IDEMPOTENCIA_MS)),
          or(
            and(eq(t.status, 'pendente'), sql`${t.motivo} in ${MOTIVOS_INCERTOS}`),
            and(eq(t.status, 'enviando'), lt(t.ultimaTentativaEm, abandonada)),
          ),
        ),
      )

    // Rodízio: quando o teto não alcança todos, quem recebeu menos avisos nos
    // últimos 30 dias vai primeiro. Conta só o que saiu, para uma tentativa que
    // falhou não custar a vez. No empate, o fato mais antigo e, dentro dele, o
    // id aleatório do envio — nunca a ordem de cadastro.
    const recebidos = tx
      .select({ destinatarioId: t.destinatarioId, total: sql<number>`count(*)`.as('total') })
      .from(t)
      .where(
        and(
          eq(t.canal, canal),
          eq(t.status, 'enviado'),
          gte(t.enviadoEm, new Date(agora.getTime() - JANELA_RODIZIO_MS)),
        ),
      )
      .groupBy(t.destinatarioId)
      .as('recebidos')

    const [linha] = await tx
      .select({
        id: t.id,
        destinatarioId: t.destinatarioId,
        evento: t.evento,
        recursoId: t.recursoId,
      })
      .from(t)
      .leftJoin(recebidos, eq(recebidos.destinatarioId, t.destinatarioId))
      .where(
        and(
          eq(t.canal, canal),
          or(
            and(eq(t.status, 'pendente'), lte(t.proximaTentativaEm, agora)),
            and(
              eq(t.status, 'enviando'),
              lt(t.ultimaTentativaEm, abandonada),
            ),
          ),
        ),
      )
      .orderBy(sql`coalesce(${recebidos.total}, 0)`, asc(t.createdAt), asc(t.id))
      .limit(1)
    if (!linha) return { tipo: 'vazia' }

    await tx
      .update(t)
      .set({
        status: 'enviando',
        mensagens,
        tentativas: sql`${t.tentativas} + 1`,
        ultimaTentativaEm: agora,
        primeiraTentativaEm: sql`coalesce(${t.primeiraTentativaEm}, ${agora.toISOString()}::timestamp)`,
      })
      .where(eq(t.id, linha.id))
    return { tipo: 'envio', envio: { ...linha, evento: linha.evento as EventoEnvio } }
  })
}

/** Quando a próxima tentativa agendada vence; `null` se não há nenhuma. */
export async function proximaTentativa(canal: CanalEnvio) {
  const [linha] = await db
    .select({ em: notificacaoEnvios.proximaTentativaEm })
    .from(notificacaoEnvios)
    .where(and(eq(notificacaoEnvios.canal, canal), eq(notificacaoEnvios.status, 'pendente')))
    .orderBy(asc(notificacaoEnvios.proximaTentativaEm))
    .limit(1)
  return linha?.em ?? null
}

/** Antes de chamar o provedor: se o resultado se perder, o destino é conhecido. */
export async function registrarDestino(id: string, destino: string) {
  await db
    .update(notificacaoEnvios)
    .set({ destino: sql`coalesce(${notificacaoEnvios.destino}, ${destino})` })
    .where(eq(notificacaoEnvios.id, id))
}

export async function registrarEnviado(id: string, provedorId: string | null, destino: string) {
  await db
    .update(notificacaoEnvios)
    .set({
      status: 'enviado',
      enviadoEm: new Date(),
      provedorId,
      motivo: null,
      // Sem identificador, quem saiu foi uma tentativa anterior: vale o destino dela.
      ...(provedorId ? { destino } : {}),
    })
    .where(eq(notificacaoEnvios.id, id))
}

/** Não saiu e não deve sair: a verificação de última hora barrou. */
export async function registrarCancelado(id: string, motivo: string) {
  await db
    .update(notificacaoEnvios)
    .set({ status: 'cancelado', motivo })
    .where(eq(notificacaoEnvios.id, id))
}

export async function registrarFalha(id: string, motivo: string, definitiva: boolean, agora = new Date()) {
  const [linha] = await db
    .select({ tentativas: notificacaoEnvios.tentativas })
    .from(notificacaoEnvios)
    .where(eq(notificacaoEnvios.id, id))
    .limit(1)
  if (!linha) return

  const cota = motivo === 'cota_diaria' || motivo === 'cota_mensal'
  const espera = ESPERAS_MS[linha.tentativas - 1]
  if (!cota && (definitiva || espera === undefined)) {
    await db
      .update(notificacaoEnvios)
      .set({ status: 'falhou', motivo })
      .where(eq(notificacaoEnvios.id, id))
    return
  }
  await db
    .update(notificacaoEnvios)
    .set({
      status: 'pendente',
      motivo,
      // Cota recusada não é defeito deste envio: não gasta tentativa dele.
      ...(cota ? { tentativas: linha.tentativas - 1 } : {}),
      proximaTentativaEm: cota ? agora : new Date(agora.getTime() + espera),
    })
    .where(eq(notificacaoEnvios.id, id))
}
