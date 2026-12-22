'use server'

import { configuracaoGoogle, contaAutorizada } from '@/integracoes/google/configuracao'
import {
  criarSenhaComCodigo,
  desvincularGoogleComSenha,
  lerAcessoConta,
  pedirCodigoSenha,
  type EstadoAcesso,
  type ResultadoPedidoSenha,
} from '../lib/identidades/acesso-conta'
import { ipDaRequisicao } from '../lib/limite-recuperacao'
import { obterSessaoServidor } from '../lib/sessao-servidor'
import { CriarSenhaSchema, DesvincularGoogleSchema, PedidoCodigoSenhaSchema } from '../schemas/acesso-conta'

/**
 * "Formas de entrar" em Minha conta. A conta é sempre a da sessão. Criar senha
 * e desvincular funcionam mesmo com o Google desligado.
 */

type Resultado = { sucesso: true } | { sucesso: false; mensagem: string; bloqueado?: boolean }
const SEM_SESSAO = { sucesso: false as const, mensagem: 'Sessão expirada. Entre novamente.' }

function registrar(erro: unknown) {
  console.error('[ACESSO_CONTA]', { tipo: erro instanceof Error ? erro.name : 'desconhecido' })
  return { sucesso: false as const, mensagem: 'Não foi possível continuar. Tente novamente.' }
}

/** `null` quando não há nada a mostrar: Google desligado e conta só com senha. */
export async function obterAcessoConta(): Promise<(EstadoAcesso & { podeVincular: boolean }) | null> {
  const sessao = await obterSessaoServidor()
  if (!sessao) return null
  const estado = await lerAcessoConta(sessao.id)
  if (!estado) return null
  const c = configuracaoGoogle()
  const podeVincular = c !== null && !estado.google && estado.temCanal && contaAutorizada(c, sessao.email)
  return estado.google || !estado.temSenha || podeVincular ? { ...estado, podeVincular } : null
}

export async function solicitarCodigoCriarSenha(entrada: unknown): Promise<ResultadoPedidoSenha> {
  const dados = PedidoCodigoSenhaSchema.safeParse(entrada)
  if (!dados.success) return { sucesso: false, mensagem: 'Escolha como receber o código.' }
  try {
    const sessao = await obterSessaoServidor()
    if (!sessao) return SEM_SESSAO
    return await pedirCodigoSenha(sessao.id, dados.data.canal, await ipDaRequisicao())
  } catch (erro) {
    return registrar(erro)
  }
}

export async function criarSenhaDaConta(entrada: unknown): Promise<Resultado> {
  const dados = CriarSenhaSchema.safeParse(entrada)
  if (!dados.success) return { sucesso: false, mensagem: dados.error.issues[0]?.message ?? 'Revise os dados.' }
  try {
    const sessao = await obterSessaoServidor()
    if (!sessao) return SEM_SESSAO
    return await criarSenhaComCodigo(sessao.id, dados.data, await ipDaRequisicao())
  } catch (erro) {
    return registrar(erro)
  }
}

export async function desvincularGoogle(entrada: unknown): Promise<Resultado> {
  const dados = DesvincularGoogleSchema.safeParse(entrada)
  if (!dados.success) return { sucesso: false, mensagem: 'Informe sua senha.' }
  try {
    const sessao = await obterSessaoServidor()
    if (!sessao) return SEM_SESSAO
    return await desvincularGoogleComSenha(sessao.id, dados.data.senha, await ipDaRequisicao())
  } catch (erro) {
    return registrar(erro)
  }
}
