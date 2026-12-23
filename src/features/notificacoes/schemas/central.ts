import { z } from 'zod'
import { PERIODOS, SITUACOES_NOTIFICACAO, type PeriodoNotificacoes } from '../constants/central'
import { CANAIS_ENVIO } from '../constants/envios'

/** Filtros da URL. O que não for reconhecido volta ao padrão, sem erro. */
export const FiltrosNotificacoesSchema = z.object({
  periodo: z.enum(Object.keys(PERIODOS) as [PeriodoNotificacoes, ...PeriodoNotificacoes[]]).catch('30d'),
  canal: z.enum(CANAIS_ENVIO).nullable().catch(null),
  status: z.enum(SITUACOES_NOTIFICACAO).nullable().catch(null),
  busca: z.string().trim().max(80).catch(''),
  pagina: z.coerce.number().int().min(1).max(10_000).catch(1),
})

export type FiltrosNotificacoes = z.infer<typeof FiltrosNotificacoesSchema>
