import { VALIDADE_CODIGO_SMS_MINUTOS } from '@/features/usuarios/constants/recuperacao-senha'
import { celularInternacional } from '@/features/usuarios/lib/telefone'
import { enviarSmsComtele, TAMANHO_MAXIMO_SMS, type ResultadoEnvioSms } from './comtele'

export type UsoCodigoConta = 'google' | 'senha'

/** O texto diz para que serve o código: quem não pediu percebe o golpe. */
export function montarMensagemCodigoGoogle(codigo: string, uso: UsoCodigoConta = 'google'): string {
  const fim = uso === 'senha' ? 'criar uma senha na sua conta' : 'entrar com uma conta Google na sua conta'
  return `Vincis: ${codigo} e o codigo para ${fim}. Vale ${VALIDADE_CODIGO_SMS_MINUTOS} min. Nao informe a ninguem. Nao foi voce? Ignore.`
}

export async function enviarSmsCodigoGoogle(dados: {
  celularNacional: string
  codigo: string
  uso?: UsoCodigoConta
}): Promise<ResultadoEnvioSms> {
  const mensagem = montarMensagemCodigoGoogle(dados.codigo, dados.uso)
  if (mensagem.length > TAMANHO_MAXIMO_SMS) return { sucesso: false, motivo: 'mensagem_longa' }
  return enviarSmsComtele(celularInternacional(dados.celularNacional), mensagem)
}
