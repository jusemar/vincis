import { z } from 'zod'
import { DADOS_INSTITUCIONAIS } from '@/features/institucional/constants/dados'

/**
 * Configuração dos e-mails de aviso, separada da dos e-mails essenciais.
 *
 * O padrão é **desligado**: sem `NOTIFICACOES_EMAIL_MODO`, nada entra na fila e
 * nada sai — confirmação de conta e senha não dependem disto. O modo `resend`
 * só vale num build de produção em vincis.com.br, para que uma máquina de
 * desenvolvimento com a chave real no `.env` nunca escreva a ninguém.
 */
type Base = {
  appUrl: string
  segredo: string
  limiteDiario: number
  limiteMensal: number
  /** Quem acompanha os envios em cópia oculta; `null` com o recurso desligado. */
  copiaOculta: string | null
}

export type ConfiguracaoEmailAvisos =
  | (Base & { modo: 'simulado' })
  | (Base & { modo: 'resend'; apiKey: string; remetente: string })

/**
 * Em mensagens, e não em envios: a cópia oculta conta como outra. É metade da
 * cota gratuita do Resend (100/dia e 3.000/mês): a outra metade fica sempre
 * livre para confirmação de conta, senha e códigos, que usam a mesma conta. Num plano maior, basta subir os limites no ambiente.
 */
const LIMITE_DIARIO_PADRAO = 50
const LIMITE_MENSAL_PADRAO = 1500

/**
 * Endereço que recebe a cópia oculta. Com o endereço preenchido, vale ligada;
 * `NOTIFICACOES_EMAIL_COPIA_ATIVA=false` desliga sem apagar o endereço. Um
 * endereço inválido faria o provedor recusar todos os avisos: fica sem cópia.
 */
function lerCopiaOculta() {
  const endereco = process.env.NOTIFICACOES_EMAIL_COPIA_ENDERECO?.trim() || null
  const desligada = process.env.NOTIFICACOES_EMAIL_COPIA_ATIVA?.trim().toLowerCase() === 'false'
  const valido = z.email().safeParse(endereco).success
  if (endereco && !valido && !desligada)
    console.error('[AVISOS_EMAIL] Endereço da cópia oculta inválido: enviando sem cópia.')
  return { endereco, ativa: Boolean(endereco) && valido && !desligada }
}

/** Cópia e tetos como estão no ambiente, com os envios ligados ou não. */
export function parametrosEmailAvisos() {
  return {
    copiaOculta: lerCopiaOculta(),
    limites: {
      diario: lerLimite(process.env.NOTIFICACOES_EMAIL_LIMITE_DIARIO, LIMITE_DIARIO_PADRAO),
      mensal: lerLimite(process.env.NOTIFICACOES_EMAIL_LIMITE_MENSAL, LIMITE_MENSAL_PADRAO),
    },
  }
}

/**
 * Envio real só sai da produção oficial. Homologação e cópias do banco têm os
 * mesmos profissionais e nunca podem escrever a eles. Com ou sem `www`, os
 * links usam sempre `https://vincis.com.br`.
 */
function origemOficial(appUrl: string) {
  try {
    const { protocol, host } = new URL(appUrl)
    return protocol === 'https:' && host.replace(/^www\./, '') === new URL(DADOS_INSTITUCIONAIS.site).host
  } catch {
    return false
  }
}

function lerLimite(valor: string | undefined, padrao: number) {
  const numero = Number(valor)
  return valor?.trim() && Number.isInteger(numero) && numero >= 0 ? numero : padrao
}

export function configuracaoEmailAvisos(): ConfiguracaoEmailAvisos | null {
  const modo = process.env.NOTIFICACOES_EMAIL_MODO?.trim()
  if (!modo) return null

  const appUrl = process.env.APP_URL?.trim()
  const segredo = process.env.NOTIFICACOES_SEGREDO?.trim()
  if (!appUrl || !segredo || segredo.length < 32) return incompleta()

  const { copiaOculta, limites } = parametrosEmailAvisos()
  const base: Base = {
    appUrl,
    segredo,
    limiteDiario: limites.diario,
    limiteMensal: limites.mensal,
    copiaOculta: copiaOculta.ativa ? copiaOculta.endereco : null,
  }
  if (modo === 'simulado' && process.env.NODE_ENV !== 'production') return { ...base, modo }

  const apiKey = process.env.RESEND_API_KEY
  const remetente = process.env.EMAIL_FROM
  if (
    modo === 'resend' &&
    process.env.NODE_ENV === 'production' &&
    origemOficial(appUrl) &&
    apiKey &&
    remetente
  ) {
    return { ...base, appUrl: DADOS_INSTITUCIONAIS.site, modo, apiKey, remetente }
  }
  return incompleta()
}

function incompleta() {
  console.error('[AVISOS_EMAIL] Configuração incompleta ou inválida: avisos por e-mail desligados.')
  return null
}
