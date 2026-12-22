'use client'

import { useEffect, useState } from 'react'
import { googleDisponivel } from '../../actions/google'

/**
 * Endereço de teste do modo restrito: `/?entrar=1&testeGoogle=1`. Vale até a aba
 * fechar e só acende o botão. A autorização é decidida no servidor.
 */
function emTeste() {
  try {
    if (new URLSearchParams(window.location.search).has('testeGoogle')) window.sessionStorage.setItem('vincis_teste_google', '1')
    return window.sessionStorage.getItem('vincis_teste_google') === '1'
  } catch {
    return false
  }
}

/** `null` enquanto o servidor não respondeu. */
export function useGoogleDisponivel(ativo: boolean) {
  const [disponivel, setDisponivel] = useState<boolean | null>(null)
  useEffect(() => {
    // Antes de qualquer retorno: abrir o modal limpa a query do endereço.
    const teste = emTeste()
    if (!ativo) return
    let vigente = true
    googleDisponivel(teste)
      .then((valor) => vigente && setDisponivel(valor))
      .catch(() => vigente && setDisponivel(false))
    return () => {
      vigente = false
    }
  }, [ativo])
  return disponivel
}

/** Navegação de página inteira: o provedor não pode ser aberto por `fetch`. */
function iniciar(acao: string) {
  const formulario = document.createElement('form')
  formulario.method = 'post'
  formulario.action = acao
  document.body.append(formulario)
  formulario.submit()
}

export function BotaoGoogle({
  disponivel,
  acao = '/api/auth/google/iniciar',
  rotulo = 'Continuar com Google',
}: {
  disponivel: boolean
  acao?: string
  rotulo?: string
}) {
  const [abrindo, setAbrindo] = useState(false)
  // Voltar do Google pelo navegador pode restaurar esta página já "abrindo".
  useEffect(() => {
    const restaurar = () => setAbrindo(false)
    window.addEventListener('pageshow', restaurar)
    return () => window.removeEventListener('pageshow', restaurar)
  }, [])
  return (
    <button
      type="button"
      disabled={!disponivel || abrindo}
      onClick={() => {
        setAbrindo(true)
        iniciar(acao)
      }}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground transition-colors hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-background"
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
      {abrindo ? 'Abrindo o Google...' : rotulo}
    </button>
  )
}
