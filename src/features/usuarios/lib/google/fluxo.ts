import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@/db/connection'
import { identidadesExternas } from '@/db/schema'
import {
  configuracaoGoogle,
  contaAutorizada,
  identidadeAutorizada,
  type ConfiguracaoGoogle,
} from '@/integracoes/google/configuracao'
import { COOKIE_SESSAO } from '../../constants/sessao'
import { lerIdDaOportunidade, rotaDaOportunidade } from '@/features/oportunidades/constants/rotas'
import { lerTipoConta } from '../../schemas/google'
import { mesmaOrigem, respostaAuth } from '../auth-http'
import { criarTransacaoOauth, finalizarTransacaoOauth } from '../identidades/transacoes-oauth'
import { validarSessaoServidor } from '../sessao-servidor'
import { destinoMinhaConta } from '../destino-minha-conta'
import { avaliarConta } from './conta-vinculavel'
import { nomeCookiePendencia, opcoesCookiePendencia, opcoesCookieSessao } from './cookies'
import { criarPendenciaGoogle } from './pendencias'
import { acessarPorGoogle, ipGoogle, permitirGoogle } from './acesso'

const login = { finalidade: 'login' } as const
const privado = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
const recusar = (status = 404) =>
  respostaAuth({ sucesso: false, mensagem: 'Acesso Google indisponível.' }, { status })
const nomeCookie = (c: ConfiguracaoGoogle) => (c.seguro ? '__Host-vincis_google' : 'vincis_google')
function temporario(res: NextResponse, c: ConfiguracaoGoogle, valor = '') {
  res.cookies.set(nomeCookie(c), valor, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: c.seguro,
    maxAge: valor ? 600 : 0,
  })
  return res
}
function voltar(c: ConfiguracaoGoogle, caminho = '/?entrar=1') {
  return temporario(NextResponse.redirect(new URL(caminho, c.origem), { status: 303, headers: privado }), c)
}
function local(req: NextRequest, c: ConfiguracaoGoogle) {
  return mesmaOrigem(req.headers) && req.headers.get('origin') === c.origem
}
async function sessaoAtual(req: NextRequest) {
  const token = req.cookies.get(COOKIE_SESSAO)?.value
  const sessao = token ? await validarSessaoServidor(token) : null
  return sessao?.status === 200 ? sessao : null
}

// O botão faz uma navegação de página inteira: quem abre em um navegador volta
// para a tela com um aviso, em vez de ver JSON. Só um motivo fixo vai na URL.
type Aviso = 'falha' | 'limite' | 'acesso' | 'confirmar'
// Quem veio do link de uma oportunidade volta para ele, com ou sem sucesso.
const entrada = (aviso: Aviso, oportunidade: string | null = null) =>
  (oportunidade ? rotaDaOportunidade(oportunidade) : '/') + '?entrar=1&google=' + aviso
const avisarNaConta = (conta: string, aviso: 'falha' | 'limite' | 'acesso' | 'em_uso') =>
  conta + (conta.includes('?') ? '&' : '?') + 'google=' + aviso
function recusarNavegacao(req: NextRequest, c: ConfiguracaoGoogle, status: number, caminho: string) {
  if (!req.headers.get('accept')?.includes('text/html')) return recusar(status)
  return NextResponse.redirect(new URL(caminho, c.origem), { status: 303, headers: privado })
}

export async function iniciarGoogle(req: NextRequest) {
  const c = configuracaoGoogle()
  if (!c) return recusar()
  if (!local(req, c)) return recusar(403)
  const oportunidade = lerIdDaOportunidade(req.nextUrl.searchParams.get('oportunidade'))
  try {
    if (!(await permitirGoogle(ipGoogle(req.headers), 'inicio')))
      return recusarNavegacao(req, c, 429, entrada('limite', oportunidade))
    if (await sessaoAtual(req)) return recusarNavegacao(req, c, 409, '/')
    const { autorizacaoGoogle } = await import('@/integracoes/google/oidc')
    const prova = await criarTransacaoOauth(login)
    const url = await autorizacaoGoogle(c, prova)
    // O tipo escolhido no cadastro acompanha a prova no mesmo cookie HttpOnly:
    // não passa pelo Google nem altera a transação.
    const tipo = lerTipoConta(req.nextUrl.searchParams.get('tipo'))
    const valor = [prova.navegador, tipo ?? '', oportunidade ?? ''].join('.').replace(/\.+$/, '')
    return temporario(NextResponse.redirect(url, { status: 303, headers: privado }), c, valor)
  } catch {
    return recusarNavegacao(req, c, 503, entrada('falha', oportunidade))
  }
}

/** Vincular a partir de "Minha conta": a transação fica presa à conta da sessão. */
export async function iniciarVinculoGoogle(req: NextRequest) {
  const c = configuracaoGoogle()
  if (!c) return recusar()
  if (!local(req, c)) return recusar(403)
  let conta = '/?entrar=1'
  try {
    const sessao = await sessaoAtual(req)
    if (!sessao) return recusarNavegacao(req, c, 401, conta)
    conta = destinoMinhaConta(sessao.destino)
    if (!(await permitirGoogle(ipGoogle(req.headers), 'inicio')))
      return recusarNavegacao(req, c, 429, avisarNaConta(conta, 'limite'))
    const avaliacao = await avaliarConta(db, sessao.usuario.id)
    if (!contaAutorizada(c, sessao.usuario.email) || !avaliacao || avaliacao.impedimento)
      return recusarNavegacao(req, c, 409, avisarNaConta(conta, 'acesso'))
    const { autorizacaoGoogle } = await import('@/integracoes/google/oidc')
    const prova = await criarTransacaoOauth({ finalidade: 'vinculacao', usuarioId: sessao.usuario.id })
    const url = await autorizacaoGoogle(c, prova, true)
    return temporario(NextResponse.redirect(url, { status: 303, headers: privado }), c, prova.navegador)
  } catch {
    return recusarNavegacao(req, c, 503, avisarNaConta(conta, 'falha'))
  }
}

function lerProva(req: NextRequest, c: ConfiguracaoGoogle) {
  const params = req.nextUrl.searchParams
  const estado = params.get('state')
  const [navegador, tipo, oportunidade] = req.cookies.get(nomeCookie(c))?.value.split('.') ?? []
  if (
    !estado ||
    !navegador ||
    params.getAll('state').length !== 1 ||
    ![estado, navegador].every((s) => /^[a-f0-9]{64}$/.test(s))
  )
    return null
  return { estado, navegador, tipo: lerTipoConta(tipo), oportunidade: lerIdDaOportunidade(oportunidade) }
}

// A navegação externa pode omitir a sessão Strict. Somente o POST do próprio
// documento pode finalizar a entrada. Nenhum parâmetro é interpolado no HTML.
export function receberGoogle(req: NextRequest) {
  const c = configuracaoGoogle()
  if (!c) return recusar()
  if (!lerProva(req, c))
    return NextResponse.redirect(new URL('/?entrar=1', c.origem), { status: 303, headers: privado })
  const nonce = randomBytes(18).toString('base64')
  return new NextResponse(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Vincis</title>
  <form method="post"><noscript><button>Continuar</button></noscript></form>
  <script nonce="${nonce}">document.forms[0].submit()</script></html>`,
    {
      headers: {
        ...privado,
        'Content-Type': 'text/html; charset=utf-8',
        'Referrer-Policy': 'origin',
        'Content-Security-Policy': `default-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'nonce-${nonce}'`,
      },
    },
  )
}

export async function concluirGoogle(req: NextRequest) {
  const c = configuracaoGoogle()
  if (!c) return recusar()
  if (!local(req, c)) return recusar(403)
  const prova = lerProva(req, c)
  if (!prova) return recusar(400)
  const params = req.nextUrl.searchParams
  const codigo = params.get('code')
  const ip = ipGoogle(req.headers)
  // Para onde uma falha volta. Muda quando o pedido saiu de "Minha conta".
  const { oportunidade } = prova
  let aoFalhar = entrada('falha', oportunidade)
  try {
    if (!(await permitirGoogle(ip, 'retorno'))) return recusarNavegacao(req, c, 429, entrada('limite', oportunidade))
    const sessao = await sessaoAtual(req)
    const respostaInvalida =
      params.has('error') ||
      !codigo ||
      codigo.length > 2048 ||
      params.getAll('code').length !== 1 ||
      params.getAll('iss').some((iss) => iss !== 'https://accounts.google.com')

    if (sessao) {
      const vinculacao = { finalidade: 'vinculacao', usuarioId: sessao.usuario.id } as const
      if (await finalizarTransacaoOauth(vinculacao, prova, respostaInvalida ? 'cancelar' : 'consumir')) {
        const conta = destinoMinhaConta(sessao.destino)
        aoFalhar = avisarNaConta(conta, 'falha')
        if (respostaInvalida || !codigo) return voltar(c, conta)
        const { identificarGoogle } = await import('@/integracoes/google/oidc')
        const identidade = await identificarGoogle(c, prova, codigo)
        if (configuracaoGoogle()?.chave !== c.chave) return voltar(c, conta)
        if (!identidadeAutorizada(c, identidade)) return voltar(c, avisarNaConta(conta, 'acesso'))
        const { email, sub } = identidade
        if (!email) return voltar(c, aoFalhar)
        const emUso = await db.$count(
          identidadesExternas,
          and(eq(identidadesExternas.sub, sub), isNull(identidadesExternas.revogadoEm)),
        )
        if (emUso) return voltar(c, avisarNaConta(conta, 'em_uso'))
        const segredo = await criarPendenciaGoogle({ ...identidade, email }, sessao.usuario.id)
        const res = voltar(c, '/entrar-google')
        res.cookies.set(nomeCookiePendencia(c), segredo, opcoesCookiePendencia(c))
        return res
      }
    }

    // Entrar com outra conta já conectada trocaria a sessão sem aviso.
    const cancelar = respostaInvalida || sessao !== null
    const valido = await finalizarTransacaoOauth(login, prova, cancelar ? 'cancelar' : 'consumir')
    if (!valido)
      return NextResponse.redirect(new URL('/?entrar=1', c.origem), { status: 303, headers: privado })
    if (cancelar || !codigo) return voltar(c)
    const { identificarGoogle } = await import('@/integracoes/google/oidc')
    const identidade = await identificarGoogle(c, prova, codigo)
    if (configuracaoGoogle()?.chave !== c.chave) return voltar(c)
    if (!identidadeAutorizada(c, identidade)) return voltar(c, entrada('acesso', oportunidade))
    const resultado = await acessarPorGoogle(identidade, ip)
    if (!resultado) return voltar(c, entrada('acesso', oportunidade))
    if (resultado.tipo === 'confirmar') return voltar(c, entrada('confirmar', oportunidade))
    if (resultado.tipo === 'nova') {
      const { email } = identidade
      if (!email) return voltar(c, entrada('falha'))
      const segredo = await criarPendenciaGoogle({ ...identidade, email })
      const res = voltar(c, prova.tipo ? `/entrar-google?tipo=${prova.tipo}` : '/entrar-google')
      res.cookies.set(nomeCookiePendencia(c), segredo, opcoesCookiePendencia(c))
      return res
    }
    const res = voltar(
      c,
      oportunidade && resultado.destino === '/admin' ? rotaDaOportunidade(oportunidade) : resultado.destino,
    )
    res.cookies.set(COOKIE_SESSAO, resultado.sessao.token, opcoesCookieSessao(c, resultado.sessao.expiraEm))
    return res
  } catch {
    // Exceções do cliente OIDC podem incluir a resposta do provedor.
    return voltar(c, aoFalhar)
  }
}
