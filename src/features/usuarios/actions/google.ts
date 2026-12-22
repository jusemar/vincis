'use server'

import { cookies } from 'next/headers'
import { COOKIE_INDICACAO } from '@/features/parceiros/constants/indicacao'
import { associarIndicacaoAoCadastro } from '@/features/parceiros/lib/associar-cadastro'
import { configuracaoGoogle } from '@/integracoes/google/configuracao'
import { COOKIE_SESSAO } from '../constants/sessao'
import { destinoMinhaConta } from '../lib/destino-minha-conta'
import { cadastrarPorGoogle } from '../lib/google/cadastro'
import { nomeCookiePendencia, opcoesCookiePendencia, opcoesCookieSessao } from '../lib/google/cookies'
import { descartarPendencia } from '../lib/google/pendencias'
import {
  confirmarCodigoVinculo,
  pedirCodigoVinculo,
  type FalhaGoogle,
  type ResultadoPedidoGoogle,
  type SessaoEmitida,
} from '../lib/google/vinculacao'
import { ipDaRequisicao } from '../lib/limite-recuperacao'
import { obterSessaoServidor } from '../lib/sessao-servidor'
import { obterDestinoAposLogin } from '../queries/obter-destino-apos-login'
import { CadastroGoogleSchema, CodigoGoogleSchema, PedidoCodigoGoogleSchema } from '../schemas/google'

/**
 * Conclusão da entrada com Google. A identidade vem sempre da pendência ligada
 * ao cookie HttpOnly; a tela só informa os dados do cadastro ou o código.
 */

const INDISPONIVEL: FalhaGoogle = { sucesso: false, mensagem: 'A entrada com Google não está disponível.', recomecar: true }
const ERRO: FalhaGoogle = { sucesso: false, mensagem: 'Não foi possível continuar. Tente novamente.' }
const dadosInvalidos = (mensagem?: string): FalhaGoogle => ({ sucesso: false, mensagem: mensagem ?? 'Revise os dados.' })

/** A tela consulta antes de habilitar o botão. Não revela qual item falta. */
export async function googleDisponivel(teste?: boolean): Promise<boolean> {
  const c = configuracaoGoogle()
  // No modo restrito o botão só acende no endereço de teste. Isso é apenas
  // visual: quem decide é a conferência da identidade no retorno do Google.
  return c !== null && (!c.contas || teste === true)
}

async function contexto() {
  const c = configuracaoGoogle()
  if (!c) return null
  const sessao = await obterSessaoServidor()
  const loja = await cookies()
  return { c, loja, usuarioId: sessao?.id ?? null, token: loja.get(nomeCookiePendencia(c))?.value }
}
type Contexto = NonNullable<Awaited<ReturnType<typeof contexto>>>

async function entrar({ c, loja }: Contexto, usuarioId: string, sessao: SessaoEmitida) {
  loja.set(COOKIE_SESSAO, sessao.token, opcoesCookieSessao(c, sessao.expiraEm))
  loja.set(nomeCookiePendencia(c), '', opcoesCookiePendencia(c, false))
  return obterDestinoAposLogin(usuarioId)
}

function registrar(erro: unknown) {
  // Só o tipo: a mensagem do banco pode conter dados pessoais.
  console.error('[GOOGLE]', { tipo: erro instanceof Error ? erro.name : 'desconhecido' })
  return ERRO
}

export async function solicitarCodigoGoogle(entrada: unknown): Promise<ResultadoPedidoGoogle> {
  const dados = PedidoCodigoGoogleSchema.safeParse(entrada)
  if (!dados.success) return dadosInvalidos('Informe um e-mail ou celular válido.')
  try {
    const ctx = await contexto()
    if (!ctx) return INDISPONIVEL
    return await pedirCodigoVinculo(ctx.token, dados.data, await ipDaRequisicao(), ctx.usuarioId)
  } catch (erro) {
    return registrar(erro)
  }
}

export async function confirmarCodigoGoogle(entrada: unknown): Promise<{ sucesso: true; destino: string } | FalhaGoogle> {
  const dados = CodigoGoogleSchema.safeParse(entrada)
  if (!dados.success) return dadosInvalidos('Digite os 6 números do código.')
  try {
    const ctx = await contexto()
    if (!ctx) return INDISPONIVEL
    const r = await confirmarCodigoVinculo(ctx.token, dados.data.codigo, await ipDaRequisicao(), ctx.usuarioId)
    if (!r.sucesso) return r
    if (r.sessao) return { sucesso: true, destino: await entrar(ctx, r.usuarioId, r.sessao) }
    ctx.loja.set(nomeCookiePendencia(ctx.c), '', opcoesCookiePendencia(ctx.c, false))
    return { sucesso: true, destino: destinoMinhaConta(await obterDestinoAposLogin(r.usuarioId)) }
  } catch (erro) {
    return registrar(erro)
  }
}

export type ResultadoContaGoogle =
  | { sucesso: true; destino: string }
  | { sucesso: true; destino: null; email: string; emailEnviado: boolean }
  | (FalhaGoogle & { contaExistente?: boolean })

export async function criarContaGoogle(entrada: unknown): Promise<ResultadoContaGoogle> {
  const dados = CadastroGoogleSchema.safeParse(entrada)
  if (!dados.success) return dadosInvalidos(dados.error.issues[0]?.message)
  try {
    const ctx = await contexto()
    // Com alguém já conectado, concluir trocaria a conta em uso sem aviso.
    if (!ctx || ctx.usuarioId) return INDISPONIVEL
    const r = await cadastrarPorGoogle(ctx.token, dados.data, await ipDaRequisicao())
    if (!r.sucesso) return r
    // Mesma captação de parceiros dos outros cadastros; nunca derruba a conta.
    await associarIndicacaoAoCadastro({
      usuarioId: r.usuarioId,
      visitanteToken: ctx.loja.get(COOKIE_INDICACAO)?.value,
    })
    if (r.sessao) return { sucesso: true, destino: await entrar(ctx, r.usuarioId, r.sessao) }
    ctx.loja.set(nomeCookiePendencia(ctx.c), '', opcoesCookiePendencia(ctx.c, false))
    return { sucesso: true, destino: null, email: r.email, emailEnviado: r.emailEnviado }
  } catch (erro) {
    return registrar(erro)
  }
}

export async function cancelarEntradaGoogle(): Promise<void> {
  const ctx = await contexto()
  if (!ctx) return
  await descartarPendencia(ctx.token)
  ctx.loja.set(nomeCookiePendencia(ctx.c), '', opcoesCookiePendencia(ctx.c, false))
}
