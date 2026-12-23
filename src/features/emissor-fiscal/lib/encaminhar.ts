import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ACOES_AUDITORIA, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { COOKIE_SESSAO } from '@/features/usuarios/constants/sessao'
import { validarSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { listarMarcas, resolverAcessoFiscal } from '../queries/acessos'
import { ResumoFiscalSchema } from '../schemas/acessos'
import { cnpjComprovadoPorOutra, registrarResumoFiscal } from './empresa-fiscal'
import { assinarPedidoFiscal, configuracaoPonte } from './ponte'
import { contaLiberada } from './publicacao'

const ROTAS = new Set([
  'trabalho', 'logo.webp', 'favicon.ico', 'estilo.css', 'inter.woff2', 'painel.js', 'empresa.js', 'icones.js',
  'classificacao-nacional.json', 'catalogo-nbs.json', 'api/empresa', 'api/fichas', 'api/fiscal', 'api/sair',
])
/** Menor que o limite de corpo das funções da Vercel (4,5 MB). Um PFX de 2 MB cabe com folga. */
const LIMITE_FISCAL = 4_000_000
const LIMITE_COMUM = 32_768
const PRAZO_MS = 60_000

const falha = (status: number, erro = status === 403 ? 'Sessão encerrada.' : 'Emissor indisponível.') =>
  Response.json({ erro }, { status, headers: { 'Cache-Control': 'no-store' } })

function lerResumo(cabecalho: string | null) {
  if (!cabecalho) return null
  try {
    return ResumoFiscalSchema.parse(JSON.parse(Buffer.from(cabecalho, 'base64url').toString('utf8')))
  } catch {
    return null
  }
}

/**
 * Leva um pedido do navegador ao serviço fiscal. A empresa vem do endereço, mas
 * só vale depois de conferida com a sessão: papel, ações e CNPJ saem do banco.
 */
export async function encaminharAoEmissor(req: NextRequest, partes: string[]): Promise<Response> {
  const resposta = await encaminhar(req, partes)
  // A página é aberta direto no navegador: sem sessão ou com o serviço parado, a pessoa volta ao site em vez de ver um erro técnico.
  const site = configuracaoPonte()?.site
  if (!site || req.method !== 'GET' || partes[1] !== 'trabalho' || partes.length !== 2 || resposta.status < 400) return resposta
  // A entrada reconhece quem precisa entrar de novo e leva cada conta só à própria empresa.
  const destino = resposta.status === 403 ? '/acesso' : '?acesso=indisponivel'
  return new Response(null, { status: 303, headers: { Location: `${site}/emitir-nota-fiscal${destino}`, 'Cache-Control': 'no-store' } })
}

async function encaminhar(req: NextRequest, partes: string[]): Promise<Response> {
  const ponte = configuracaoPonte()
  if (!ponte) return falha(404)
  const [empresa, ...resto] = partes
  const rota = resto.join('/')
  const post = req.method === 'POST'
  if (!z.uuid().safeParse(empresa).success || !ROTAS.has(rota) || req.nextUrl.search || (post && !rota.startsWith('api/'))) return falha(404)
  if (post && (req.headers.get('origin') !== ponte.site || req.headers.get('sec-fetch-site') !== 'same-origin' || req.headers.get('content-type') !== 'application/json'))
    return falha(403)
  try {
    const token = req.cookies.get(COOKIE_SESSAO)?.value
    if (!token) return falha(403)
    const sessao = await validarSessaoServidor(token)
    if (sessao.status !== 200) return falha(403)
    if (!contaLiberada(sessao.usuario.email)) return falha(403, 'O emissor ainda não está disponível para esta conta.')
    const usuarioId = sessao.usuario.id
    const acesso = await resolverAcessoFiscal(usuarioId, empresa)
    if (!acesso) return falha(403, 'Você não tem acesso a esta empresa.')

    const limite = rota === 'api/fiscal' ? LIMITE_FISCAL : LIMITE_COMUM
    const tamanho = Number(req.headers.get('content-length'))
    if (post && (!Number.isSafeInteger(tamanho) || tamanho < 2 || tamanho > limite)) return falha(413)
    const corpo = post ? await req.text() : ''
    if (Buffer.byteLength(corpo) > limite) return falha(413)
    const ip = (req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null)?.slice(0, 45) ?? null

    // O conflito é decidido antes de o certificado sair daqui.
    if (rota === 'api/fiscal' && !acesso.comprovada && acesso.cnpj && z.object({ acao: z.literal('importar') }).safeParse(JSON.parse(corpo)).success) {
      if (await cnpjComprovadoPorOutra(empresa, acesso.cnpj)) {
        await registrarEventoAuditoria({ acao: ACOES_AUDITORIA.empresaFiscalConflito, entidade: 'emissor_acessos', registroAfetado: empresa, autorId: usuarioId, empresaId: empresa, origem: 'sistema', ip })
        return falha(409, 'Este CNPJ já está vinculado a outra empresa no emissor. Peça acesso ao responsável ou procure o suporte para contestar.')
      }
    }
    const resposta = await fetch(`${ponte.destino}/${rota}`, {
      method: req.method,
      body: post ? corpo : undefined,
      headers: {
        'Content-Type': 'application/json',
        Authorization: assinarPedidoFiscal(ponte.segredo, {
          usuarioId, token, acesso, marcas: rota === 'api/fiscal' ? await listarMarcas(empresa) : [], ip, rota, metodo: req.method, corpo, sessaoExpiraEm: sessao.expiraEm,
        }),
      },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(PRAZO_MS),
    })
    // Uma recusa do serviço aqui é defeito de configuração, não falta de sessão: nunca volta à entrada em círculo.
    if (rota === 'trabalho' && !resposta.ok) return falha(503)
    // A nota já pode ter sido emitida: uma falha ao guardar a marca é registrada, mas não esconde o resultado.
    const resumo = lerResumo(resposta.headers.get('x-fiscal-resumo'))
    if (resumo) await registrarResumoFiscal(empresa, usuarioId, resumo, ip).catch(() => console.error('[emissor-fiscal] resumo não registrado', empresa))
    return new Response(resposta.body, {
      status: resposta.status,
      headers: {
        'Content-Type': resposta.headers.get('content-type') || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      },
    })
  } catch {
    return falha(503)
  }
}
