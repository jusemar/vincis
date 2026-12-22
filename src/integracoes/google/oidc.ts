import { createHmac } from 'node:crypto'
import * as oidc from 'openid-client'
import { z } from 'zod'
import type { ConfiguracaoGoogle } from './configuracao'

const servidor = {
  issuer: 'https://accounts.google.com',
  authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  token_endpoint: 'https://oauth2.googleapis.com/token',
  jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
  code_challenge_methods_supported: ['S256'],
}

// O estado e o segredo HttpOnly são independentes e aleatórios. Separar os
// domínios do HMAC permite reconstruir as provas só no servidor e sem gravá-las.
type Prova = { estado: string; navegador: string }
function provas(c: ConfiguracaoGoogle, p: Prova) {
  const derivar = (uso: string) =>
    createHmac('sha256', c.chave)
      .update(JSON.stringify([uso, c.id, c.retorno, p.estado, p.navegador]))
      .digest('base64url')
  return { verifier: derivar('pkce'), nonce: derivar('nonce') }
}

function cliente(c: ConfiguracaoGoogle) {
  const config = new oidc.Configuration(
    servidor,
    c.id,
    {
      client_secret: c.segredo,
      id_token_signed_response_alg: 'RS256',
      [oidc.clockTolerance]: 0,
    },
    oidc.ClientSecretPost(c.segredo),
  )
  config.timeout = 6
  // Exigir a assinatura com as chaves do Google também no canal direto TLS.
  oidc.enableNonRepudiationChecks(config)
  return config
}

export async function autorizacaoGoogle(c: ConfiguracaoGoogle, p: Prova, escolherConta = false) {
  const { verifier, nonce } = provas(c, p)
  return oidc.buildAuthorizationUrl(cliente(c), {
    redirect_uri: c.retorno,
    scope: 'openid email profile',
    response_type: 'code',
    state: p.estado,
    nonce,
    ...(escolherConta ? { prompt: 'select_account' } : {}),
    code_challenge_method: 'S256',
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
  })
}

export type IdentidadeGoogle = {
  emissor: string
  sub: string
  email: string | null
  /** O Google afirma que a pessoa já provou controlar o endereço. */
  emailVerificado: boolean
  /** Além disso, o Google administra o endereço: Gmail ou Google Workspace (`hd`). */
  emailAutoritativo: boolean
  nome: string | null
}

// Um endereço de terceiros pode ter mudado de dono desde a verificação feita
// no Google. Por isso só Gmail e Workspace dispensam a confirmação da Vincis.
export function perfilGoogle(dados: Record<string, unknown>) {
  const lido = z.string().trim().toLowerCase().email().max(255).safeParse(dados.email)
  const email = lido.success ? lido.data : null
  const emailVerificado = email !== null && dados.email_verified === true
  const workspace = typeof dados.hd === 'string' && dados.hd.trim() !== ''
  const nome = typeof dados.name === 'string' ? dados.name.trim().slice(0, 255) : ''
  return {
    email,
    emailVerificado,
    emailAutoritativo: emailVerificado && (email.endsWith('@gmail.com') || workspace),
    nome: nome || null,
  }
}

export async function identificarGoogle(c: ConfiguracaoGoogle, p: Prova, codigo: string): Promise<IdentidadeGoogle> {
  const { verifier, nonce } = provas(c, p)
  const url = new URL(c.retorno)
  url.searchParams.set('code', codigo)
  url.searchParams.set('state', p.estado)
  // Um código não pode ser reenviado após falha de rede. Reiniciar com outro estado.
  const tokens = await oidc.authorizationCodeGrant(cliente(c), url, {
    expectedState: p.estado,
    expectedNonce: nonce,
    pkceCodeVerifier: verifier,
    idTokenExpected: true,
  })
  const dados = tokens.claims()
  if (
    !dados ||
    (dados.azp !== undefined && dados.azp !== c.id) ||
    !Number.isSafeInteger(dados.iat) ||
    dados.iat > Date.now() / 1000 + 30 ||
    dados.iat < Date.now() / 1000 - 630 ||
    dados.exp <= dados.iat
  )
    throw new Error('Identidade inválida')
  // Não devolver tokens nem atributos de autorização do provedor.
  return { emissor: dados.iss, sub: dados.sub, ...perfilGoogle(dados) }
}
