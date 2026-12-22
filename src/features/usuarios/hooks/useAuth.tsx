import { createContext, useContext, useState, useRef, useCallback, useEffect, type ReactNode } from 'react'
import type { AuthContextType, DadosUsuarioAutenticado, ResultadoLogin, ResultadoPadrao } from '../types'
import type { LoginDTO } from '../schemas/login'
import { removerSessaoLegada } from '../lib/sessao-storage'
import { useHidratado } from '@/hooks/useHidratado'

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Falhas de rede são recuperáveis. Só 401/403 confirmam sessão indisponível
// por falta de acesso, sem depender de estado persistido no navegador.
type ConferenciaDaSessao =
  | { situacao: 'valida'; usuario: DadosUsuarioAutenticado }
  | { situacao: 'invalida' }
  | { situacao: 'indisponivel' }

async function conferirSessao(): Promise<ConferenciaDaSessao> {
  try {
    const res = await fetch('/api/auth/sessao', { cache: 'no-store' })
    if (res.status === 401 || res.status === 403) return { situacao: 'invalida' }
    if (!res.ok) return { situacao: 'indisponivel' }

    const data = await res.json()
    return data?.sucesso && data?.dados?.usuario
      ? { situacao: 'valida', usuario: data.dados.usuario }
      : { situacao: 'invalida' }
  } catch {
    return { situacao: 'indisponivel' }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<DadosUsuarioAutenticado | null>(null)
  const consultaAtual = useRef<symbol | null>(null)
  const canal = useRef<BroadcastChannel | null>(null)
  const [estaCarregando, setEstaCarregando] = useState(true)
  const [erroSessao, setErroSessao] = useState(false)

  const aplicarConferencia = useCallback((resultado: ConferenciaDaSessao) => {
    if (resultado.situacao === 'valida') {
      setUsuario(resultado.usuario)
      setErroSessao(false)
      return
    }
    if (resultado.situacao === 'invalida') {
      setUsuario(null)
      setErroSessao(false)
      return
    }
    setUsuario(null)
    setErroSessao(true)
  }, [])

  const refreshSession = useCallback(async () => {
    // Uma conferência lenta não pode desfazer um login ou logout posterior.
    const consulta = Symbol()
    consultaAtual.current = consulta
    const resultado = await conferirSessao()
    if (consulta !== consultaAtual.current) return
    aplicarConferencia(resultado)
    setEstaCarregando(false)
  }, [aplicarConferencia])

  useEffect(() => {
    removerSessaoLegada()
    void refreshSession()

    // A troca de identidade também invalida dados de empresa e componentes
    // renderizados no servidor nas outras abas. Nenhum segredo trafega aqui.
    const recarregar = () => window.location.reload()
    try {
      canal.current = new BroadcastChannel('vincis-auth')
      canal.current.onmessage = recarregar
    } catch {
      // Em contexto restrito o navegador pode bloquear canais entre abas.
      window.addEventListener('focus', refreshSession)
    }
    const aoVoltar = (evento: PageTransitionEvent) => {
      if (evento.persisted) recarregar()
    }
    window.addEventListener('pageshow', aoVoltar)
    return () => {
      consultaAtual.current = null
      canal.current?.close()
      canal.current = null
      window.removeEventListener('pageshow', aoVoltar)
      window.removeEventListener('focus', refreshSession)
    }
  }, [refreshSession])

  const login = useCallback(async (dados: LoginDTO): Promise<ResultadoLogin> => {
    let res: Response
    try {
      res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados),
      })
    } catch {
      // Só falha de rede de verdade chega aqui.
      return { sucesso: false, mensagem: 'Erro de conexão. Tente novamente.' }
    }
    try {
      // Resposta que não é JSON (ex.: página 404/500 do servidor) não é
      // "erro de conexão": mostra o código para o problema não ficar escondido.
      const data = await res.json().catch(() => {
        throw new Error(`HTTP ${res.status}`)
      })
      if (data.sucesso && data.dados) {
        setUsuario(data.dados.usuario)
        consultaAtual.current = null
        setEstaCarregando(false)
        setErroSessao(false)
        removerSessaoLegada()
        canal.current?.postMessage('login')
        return {
          sucesso: true,
          mensagem: data.mensagem,
          usuario: data.dados.usuario,
          destino: data.dados.destino,
        }
      }
      return {
        sucesso: false,
        mensagem: data.mensagem || 'Credenciais inválidas',
      }
    } catch {
      return {
        sucesso: false,
        mensagem: `O servidor não respondeu como esperado (HTTP ${res.status}). Recarregue a página e tente de novo.`,
      }
    }
  }, [])

  const logout = useCallback(async (): Promise<ResultadoPadrao> => {
    try {
      const resposta = await fetch('/api/auth/logout', { method: 'POST' })
      if (!resposta.ok) throw new Error('Falha ao encerrar sessão')
    } catch {
      // O cookie é HttpOnly. Sem confirmação do servidor não houve logout seguro.
      return { sucesso: false, mensagem: 'Não foi possível sair. Tente novamente.' }
    }
    consultaAtual.current = null
    removerSessaoLegada()
    setUsuario(null)
    setEstaCarregando(false)
    setErroSessao(false)
    canal.current?.postMessage('logout')
    return { sucesso: true, mensagem: 'Sessão encerrada' }
  }, [])

  const estaAutenticado = usuario !== null

  return (
    <AuthContext.Provider
      value={{
        usuario,
        estaCarregando,
        estaAutenticado,
        erroSessao,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// A primeira renderização é neutra até o navegador consultar o servidor.
const ESTADO_DO_SERVIDOR = {
  usuario: null,
  estaCarregando: true,
  estaAutenticado: false,
  erroSessao: false,
} as const satisfies Partial<AuthContextType>

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  // Corrige o "Hydration failed" do cabeçalho público. A sessão é conferida num
  // efeito do `AuthProvider`, e partes da página hidratam DEPOIS dele — o
  // `NavigationNext` fica num `<Suspense>` (usa `useSearchParams`). Quando a
  // conferência terminava antes, esse trecho hidratava já com o usuário
  // (menu da conta) sobre o HTML de visitante (Entrar/Criar conta) que o
  // servidor mandou. Enquanto o componente hidrata, ele recebe o mesmo estado
  // do servidor; logo em seguida o React o redesenha com a sessão real.
  // Ações (login, logout, refreshSession) e a lógica de sessão não mudam.
  const hidratado = useHidratado()
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return hidratado ? context : { ...context, ...ESTADO_DO_SERVIDOR }
}
