import { NextResponse } from 'next/server'

// Inclusive falhas e respostas que emitem ou removem cookies são privadas.
export function respostaAuth<T>(dados: T, opcoes?: { status: number }) {
  return NextResponse.json(dados, {
    ...opcoes,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

// SameSite não distingue subdomínios. Exigimos a mesma origem nas mutações
// autenticadas, além da verificação nativa de Origin/Host das Server Actions.
export function mesmaOrigem(headers: Headers) {
  const site = headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  const host = headers.get('host')
  const origem = headers.get('origin')
  if (!host || !origem) return false
  return origem === 'https://' + host ||
    (origem === 'http://' + host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))
}
