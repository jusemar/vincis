import type { ConfiguracaoGoogle } from '@/integracoes/google/configuracao'

export const VALIDADE_PENDENCIA_MINUTOS = 30

// O prefixo __Host- exige HTTPS, por isso só existe fora de localhost.
export const nomeCookiePendencia = (c: ConfiguracaoGoogle) =>
  c.seguro ? '__Host-vincis_google_pendencia' : 'vincis_google_pendencia'

export const opcoesCookiePendencia = (c: ConfiguracaoGoogle, ativo = true) => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  path: '/',
  secure: c.seguro,
  maxAge: ativo ? VALIDADE_PENDENCIA_MINUTOS * 60 : 0,
})

export const opcoesCookieSessao = (c: ConfiguracaoGoogle, expira: Date) => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: c.seguro || process.env.NODE_ENV === 'production',
  path: '/',
  expires: expira,
})
