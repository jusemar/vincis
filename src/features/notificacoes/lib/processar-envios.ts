import { prepararEmailNovaOportunidade } from '@/features/oportunidades/lib/envio-nova-oportunidade'
import { enviarAvisoPorEmail } from '@/integracoes/email/enviar-aviso-email'
import { CANAIS_ENVIO, EVENTOS_ENVIO, ROTA_CANCELAR_UM_CLIQUE, type EventoEnvio } from '../constants/envios'
import { configuracaoEmailAvisos } from './configuracao-email'
import {
  proximaTentativa,
  registrarCancelado,
  registrarDestino,
  registrarEnviado,
  registrarFalha,
  reservarProximoEnvio,
  type EnvioReservado,
} from './fila-envios'
import { criarTokenCancelamento } from './token-cancelamento'

/** Quem monta a mensagem de cada evento. O domínio do evento é o dono do conteúdo. */
const PREPARADORES: Record<EventoEnvio, typeof prepararEmailNovaOportunidade> = {
  [EVENTOS_ENVIO.novaOportunidade]: prepararEmailNovaOportunidade,
}

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms))

export type ResumoEnvios = { enviados: number; cancelados: number; falhas: number }

/**
 * Esvazia a fila de e-mails de aviso, até o prazo da execução.
 *
 * Roda logo depois da publicação (fora da resposta ao Cliente), quando um
 * profissional abre as Oportunidades e no agendador diário. Qualquer uma das
 * três recupera o que outra deixou para trás; reservar é atômico, então
 * execuções simultâneas nunca pegam o mesmo envio.
 */
export async function processarEnviosPendentes({ prazoMs = 45_000 } = {}): Promise<ResumoEnvios> {
  const resumo: ResumoEnvios = { enviados: 0, cancelados: 0, falhas: 0 }
  const config = configuracaoEmailAvisos()
  if (!config) return resumo

  const canal = CANAIS_ENVIO.email
  const fim = Date.now() + prazoMs

  while (Date.now() < fim) {
    const reserva = await reservarProximoEnvio(
      canal,
      { diario: config.limiteDiario, mensal: config.limiteMensal },
      config.copiaOculta ? 2 : 1,
    )
    if (reserva.tipo === 'cota') break
    if (reserva.tipo === 'aguardar') {
      await esperar(350)
      continue
    }
    if (reserva.tipo === 'vazia') {
      // Uma falha passageira costuma se resolver em segundos: espera por ela.
      const proxima = await proximaTentativa(canal)
      if (!proxima || proxima.getTime() >= fim) break
      await esperar(Math.max(200, proxima.getTime() - Date.now()))
      continue
    }

    const { envio } = reserva
    try {
      const parar = await enviarUm(envio, config, resumo)
      if (parar) break
    } catch (erro) {
      // Pode ter falhado antes ou depois de sair (ao registrar): trata como
      // incerto, e a chave de repetição do provedor evita a duplicata.
      resumo.falhas += 1
      console.error('[AVISOS_EMAIL] Erro ao processar', {
        envio: envio.id,
        nome: erro instanceof Error ? erro.name : 'desconhecido',
      })
      await registrarFalha(envio.id, 'resultado_incerto', false)
    }
  }
  return resumo
}

/** Devolve `true` quando não adianta seguir com a fila agora. */
async function enviarUm(
  envio: EnvioReservado,
  config: NonNullable<ReturnType<typeof configuracaoEmailAvisos>>,
  resumo: ResumoEnvios,
) {
  const token = criarTokenCancelamento(envio.id, config.segredo)
  const mensagem = await PREPARADORES[envio.evento](envio, config, token)
  if ('cancelar' in mensagem) {
    resumo.cancelados += 1
    await registrarCancelado(envio.id, mensagem.cancelar ?? 'cancelado')
    return false
  }

  const urlCancelar = new URL(ROTA_CANCELAR_UM_CLIQUE, config.appUrl)
  urlCancelar.searchParams.set('token', token)
  await registrarDestino(envio.id, mensagem.destinatario)
  const resultado = await enviarAvisoPorEmail(config, {
    id: envio.id,
    ...mensagem,
    urlCancelarUmClique: urlCancelar.toString(),
  })
  if (resultado.sucesso) {
    resumo.enviados += 1
    await registrarEnviado(envio.id, resultado.id, mensagem.destinatario)
    return false
  }

  resumo.falhas += 1
  await registrarFalha(envio.id, resultado.motivo, resultado.motivo === 'recusado')
  return ['cota_diaria', 'cota_mensal', 'configuracao'].includes(resultado.motivo)
}

/** Para gatilhos de passagem: nunca derruba quem chamou. */
export async function processarEnviosSemFalhar() {
  try {
    await processarEnviosPendentes()
  } catch (erro) {
    console.error('[AVISOS_EMAIL] Fila não processada', {
      nome: erro instanceof Error ? erro.name : 'desconhecido',
    })
  }
}
