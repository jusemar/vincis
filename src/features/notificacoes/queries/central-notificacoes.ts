import { and, desc, eq, gte, ilike, or, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { notificacaoEnvios, oportunidades, perfisProfissionais, usuarios } from '@/db/schema'
import { nomearServico } from '@/features/oportunidades/lib/resumo-para-email'
import {
  NOTIFICACOES_POR_PAGINA,
  PERIODOS,
  ROTULO_ENTREGA,
  ROTULO_MOTIVO,
  SITUACOES_NOTIFICACAO,
  type SituacaoNotificacao,
} from '../constants/central'
import { CANAIS_ENVIO, type CanalEnvio } from '../constants/envios'
import { configuracaoEmailAvisos, parametrosEmailAvisos } from '../lib/configuracao-email'
import { consultarUsoDaCota } from '../lib/fila-envios'
import type { FiltrosNotificacoes } from '../schemas/central'

const t = notificacaoEnvios

/**
 * A situação de um envio, em SQL.
 *
 * "Entregue" só existe quando o provedor confirmou a entrega ao profissional
 * (`entrega`); o aceite sozinho é "enviado". Reclamação de spam fica em falha,
 * com o motivo próprio no detalhe.
 */
const situacaoSql = sql<SituacaoNotificacao>`case
  when ${t.status} in ('pendente', 'enviando') then 'pendente'
  when ${t.status} = 'cancelado' then 'cancelado'
  when ${t.status} = 'falhou' or ${t.entrega} in ('devolvida', 'falhou', 'reclamada') then 'falha'
  when ${t.entrega} = 'entregue' then 'entregue'
  when ${t.entrega} = 'atrasada' then 'atrasado'
  else 'enviado' end`

/**
 * Para onde foi. Antes da primeira tentativa ainda não há destino gravado, e
 * mostra-se o e-mail do cadastro — sinalizado, porque nada saiu para ele.
 */
const destinoSql = sql<string | null>`coalesce(${t.destino}, case when ${t.canal} = ${CANAIS_ENVIO.email} then ${usuarios.email} end)`

/** Meia-noite de Brasília do primeiro dia do período. */
function inicioDoPeriodo(periodo: FiltrosNotificacoes['periodo'], agora: Date) {
  const { dias } = PERIODOS[periodo]
  if (dias === null) return null
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)
  return new Date(new Date(`${hoje}T00:00:00-03:00`).getTime() - (dias - 1) * 24 * 3600_000)
}

export type NotificacaoDaCentral = {
  id: string
  profissional: string
  /** O ID público (`PRO-XXXXXX`), o mesmo do perfil. */
  profissionalId: string | null
  servico: string
  canal: CanalEnvio
  destino: string | null
  /** `false`: é o contato do cadastro, ainda não usado neste envio. */
  destinoUsado: boolean
  criadaEm: string
  situacao: SituacaoNotificacao
  detalhe: string | null
}

export type ResumoNotificacoes = Record<SituacaoNotificacao, number>

/** Cota de um canal: consumo, tetos e quantos avisos ainda cabem. */
export async function obterCotaEmail(agora = new Date()) {
  const { copiaOculta, limites } = parametrosEmailAvisos()
  const uso = await consultarUsoDaCota(db, CANAIS_ENVIO.email, agora)
  const porEnvio = copiaOculta.ativa ? 2 : 1
  const livres = Math.min(limites.diario - uso.dia, limites.mensal - uso.mes)
  return {
    copiaOculta,
    porEnvio,
    dia: { usado: uso.dia, limite: limites.diario },
    mes: { usado: uso.mes, limite: limites.mensal },
    enviosDisponiveis: uso.recusado ? 0 : Math.max(0, Math.floor(livres / porEnvio)),
    /** Como os envios estão neste ambiente. */
    modo: configuracaoEmailAvisos()?.modo ?? ('desligado' as const),
  }
}

export type CotaEmail = Awaited<ReturnType<typeof obterCotaEmail>>

/**
 * Notificações da página, resumo do recorte e cota.
 *
 * O resumo segue período, canal e busca, mas não o status: os indicadores são
 * o próprio filtro de status. Do pedido do Cliente sai só o nome do serviço.
 */
export async function listarNotificacoesDaCentral(filtros: FiltrosNotificacoes, agora = new Date()) {
  const inicio = inicioDoPeriodo(filtros.periodo, agora)
  const recorte = and(
    inicio ? gte(t.createdAt, inicio) : undefined,
    filtros.canal ? eq(t.canal, filtros.canal) : undefined,
    ...(filtros.busca
      ? [
          or(
            ...[usuarios.nome, perfisProfissionais.codigoPublico, destinoSql].map((campo) =>
              ilike(campo, `%${filtros.busca.replace(/[\\%_]/g, '\\$&')}%`),
            ),
          ),
        ]
      : []),
  )

  const [totais, cota] = await Promise.all([
    db
      .select({ situacao: situacaoSql, quantidade: sql<number>`count(*)::int` })
      .from(t)
      .innerJoin(usuarios, eq(usuarios.id, t.destinatarioId))
      .leftJoin(perfisProfissionais, eq(perfisProfissionais.usuarioId, usuarios.id))
      .where(recorte)
      .groupBy(situacaoSql),
    obterCotaEmail(agora),
  ])
  const resumo = Object.fromEntries(SITUACOES_NOTIFICACAO.map((s) => [s, 0])) as ResumoNotificacoes
  for (const { situacao, quantidade } of totais) resumo[situacao] = quantidade

  const totalGeral = SITUACOES_NOTIFICACAO.reduce((soma, s) => soma + resumo[s], 0)
  const total = filtros.status ? resumo[filtros.status] : totalGeral
  const ultimaPagina = Math.max(1, Math.ceil(total / NOTIFICACOES_POR_PAGINA))
  const pagina = Math.min(filtros.pagina, ultimaPagina)

  const linhas = await db
    .select({
      id: t.id,
      profissional: usuarios.nome,
      profissionalId: perfisProfissionais.codigoPublico,
      destino: destinoSql,
      destinoUsado: sql<boolean>`${t.destino} is not null`,
      canal: t.canal,
      criadaEm: t.createdAt,
      status: t.status,
      motivo: t.motivo,
      entrega: t.entrega,
      situacao: situacaoSql,
      categoria: oportunidades.categoria,
      especialidades: oportunidades.especialidades,
    })
    .from(t)
    .innerJoin(usuarios, eq(usuarios.id, t.destinatarioId))
    .leftJoin(perfisProfissionais, eq(perfisProfissionais.usuarioId, usuarios.id))
    .leftJoin(oportunidades, eq(oportunidades.id, t.recursoId))
    .where(and(recorte, filtros.status ? sql`${situacaoSql} = ${filtros.status}` : undefined))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(NOTIFICACOES_POR_PAGINA)
    .offset((pagina - 1) * NOTIFICACOES_POR_PAGINA)

  const notificacoes = linhas.map(
    (linha): NotificacaoDaCentral => ({
      id: linha.id,
      profissional: linha.profissional,
      profissionalId: linha.profissionalId,
      destino: linha.destino,
      destinoUsado: linha.destinoUsado,
      servico: linha.categoria
        ? nomearServico({ categoria: linha.categoria, especialidades: linha.especialidades ?? [] })
        : 'Solicitação removida',
      canal: linha.canal as CanalEnvio,
      criadaEm: linha.criadaEm.toISOString(),
      situacao: linha.situacao,
      detalhe: detalhar(linha, cota.enviosDisponiveis === 0),
    }),
  )
  return { notificacoes, resumo, totalGeral, total, pagina, ultimaPagina, cota }
}

export type ResultadoCentral = Awaited<ReturnType<typeof listarNotificacoesDaCentral>>

function detalhar(
  linha: { status: string; motivo: string | null; entrega: string | null },
  semCota: boolean,
) {
  if (linha.entrega && ROTULO_ENTREGA[linha.entrega]) return ROTULO_ENTREGA[linha.entrega]
  if (linha.motivo) return ROTULO_MOTIVO[linha.motivo] ?? 'Motivo não identificado'
  return linha.status === 'pendente' && semCota ? 'Aguardando disponibilidade de cota' : null
}
