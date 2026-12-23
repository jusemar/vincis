import { useEffect, useState, useRef, type FormEvent } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, ArrowRight, ArrowLeft } from 'lucide-react'
import { CampoSenha } from '@/components/shared/CampoSenha'
import { ModalResponsivo } from '@/components/shared/ModalResponsivo'
import { oportunidadeDoCaminho } from '@/features/oportunidades/constants/rotas'
import { useAuth } from '../hooks/useAuth'
import { RecuperacaoSenha } from './RecuperacaoSenha'
import { BotaoGoogle, useGoogleDisponivel } from './google/BotaoGoogle'

interface ModalEntrarProps {
  aberto: boolean
  onFechar: () => void
  onAbrirCadastro: () => void
}

type View = 'login' | 'esqueci-senha'

/** Mesmo motivo do cadastro: a ação vive na barra inferior, fora da rolagem. */
const ID_FORM_LOGIN = 'form-login-vincis'

/** `text-base` no celular evita o zoom automático do iOS ao focar o campo. */
const CLASSES_CAMPO =
  'w-full h-11 rounded-xl border border-input bg-background px-3 text-base sm:text-sm text-foreground transition-shadow focus:outline-none focus:border-ring focus:shadow-[0_0_0_3px_hsl(var(--ring)/0.2)]'

/** Motivos fixos com que a entrada pelo Google pode voltar para esta tela. */
const AVISOS_GOOGLE: Record<string, string> = {
  falha: 'Não foi possível entrar com o Google. Tente novamente ou use sua senha.',
  limite: 'Muitas tentativas com o Google. Aguarde um minuto.',
  acesso: 'Esta conta não pode entrar com o Google. Use sua senha ou fale com a Vincis.',
  confirmar: 'Confirme seu e-mail pelo link que enviamos e depois entre com o Google.',
}

export function ModalEntrar({ aberto, onFechar, onAbrirCadastro }: ModalEntrarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { login } = useAuth()
  const [view, setView] = useState<View>('login')
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const senhaRef = useRef<HTMLInputElement>(null)
  const google = useGoogleDisponivel(aberto)
  const oportunidade = oportunidadeDoCaminho(pathname)
  const motivoGoogle = searchParams.get('google')

  const [motivoLido, setMotivoLido] = useState<string | null>(null)
  if (motivoGoogle && motivoGoogle !== motivoLido) {
    setMotivoLido(motivoGoogle)
    if (Object.hasOwn(AVISOS_GOOGLE, motivoGoogle)) setErro(AVISOS_GOOGLE[motivoGoogle])
  }

  // O aviso é lido uma vez e sai do endereço: recarregar não o repete.
  useEffect(() => {
    if (!motivoGoogle) return
    const url = new URL(window.location.href)
    url.searchParams.delete('google')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }, [motivoGoogle])

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setCarregando(true)

    const emailOuWhatsapp = emailRef.current?.value ?? ''
    const senha = senhaRef.current?.value ?? ''

    const resultado = await login({ emailOuWhatsapp, senha })

    if (resultado.sucesso) {
      onFechar()
      const destino = resultado.destino ?? '/'
      // O Cliente que entrou a partir de uma página pública continua onde
      // estava: ele costuma estar no meio de uma busca por profissionais, e
      // arrastá-lo para `/cliente` interromperia justamente o que o trouxe até
      // aqui. A área dele fica a um clique, no menu do cabeçalho. Prestador e
      // Gestor seguem indo direto para os próprios painéis, como sempre.
      // O link de uma oportunidade também continua onde está: a própria página
      // dele percebe a sessão nova e leva o profissional até a solicitação.
      if ((destino === '/cliente' && !pathname.startsWith('/cliente')) || (destino === '/admin' && oportunidade)) {
        // `replace` no próprio caminho tira o `?entrar=1` da barra de endereço
        // (senão um F5 reabriria o login para quem já entrou); o `refresh`
        // recarrega os componentes de servidor com a sessão nova.
        //
        // O resto da query **fica**. Antes só o caminho era preservado, e quem
        // entrava a partir de `/perfil-profissional?prestador=<id>` voltava
        // para um perfil sem dono: o parâmetro que dizia de quem era a página
        // ia embora junto com o `entrar=1`. Preservar a query é o que faz
        // "continuar onde estava" ser verdade também para páginas públicas que
        // dependem dela.
        const restante = new URLSearchParams(searchParams.toString())
        restante.delete('entrar')
        const query = restante.toString()
        router.replace(query ? `${pathname}?${query}` : pathname)
        router.refresh()
      } else {
        router.replace(destino)
      }
    } else {
      setErro(resultado.mensagem)
    }

    setCarregando(false)
  }

  function abrirRecuperacao() {
    setView('esqueci-senha')
  }

  const ehLogin = view === 'login'

  return (
    <ModalResponsivo
      aberto={aberto}
      onFechar={onFechar}
      largura="md"
      titulo={ehLogin ? 'Bem-vindo de volta' : 'Recuperar acesso'}
      descricao={
        ehLogin
          ? 'Acesse sua conta para continuar'
          : 'Escolha como receber: código por SMS ou link por e-mail.'
      }
      acaoCabecalho={
        ehLogin ? undefined : (
          <button
            type="button"
            onClick={() => setView('login')}
            className="-ml-2 inline-flex h-9 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar para login
          </button>
        )
      }
      rodape={
        ehLogin ? (
          <div className="space-y-3">
            <button
              type="submit"
              form={ID_FORM_LOGIN}
              disabled={carregando}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {carregando ? 'Entrando...' : <>Entrar <ArrowRight className="h-4 w-4" /></>}
            </button>
            <p className="text-center text-xs text-muted-foreground">
              Não tem conta?{' '}
              <button type="button" onClick={onAbrirCadastro} className="font-medium text-primary hover:underline">
                Criar conta
              </button>
            </p>
          </div>
        ) : undefined
      }
    >
      {ehLogin ? (
        <form id={ID_FORM_LOGIN} onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="login-identificador" className="flex items-center gap-2 text-sm text-foreground/80">
              <Mail className="h-4 w-4 text-primary" />
              E-mail ou celular
            </label>
            <input
              id="login-identificador"
              ref={emailRef}
              name="emailOuWhatsapp"
              type="text"
              required
              autoComplete="username"
              placeholder="seu@email.com ou (00) 00000-0000"
              className={CLASSES_CAMPO}
            />
          </div>

          <div className="space-y-2">
            {/* `flex-wrap` mantém rótulo e atalho legíveis a partir de 320px. */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <label htmlFor="login-senha" className="flex items-center gap-2 text-sm text-foreground/80">
                <Lock className="h-4 w-4 text-primary" />
                Senha
              </label>
              <button
                type="button"
                onClick={abrirRecuperacao}
                className="text-xs font-medium text-primary hover:underline"
              >
                Esqueci minha senha
              </button>
            </div>
            <CampoSenha
              id="login-senha"
              ref={senhaRef}
              name="senha"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className={CLASSES_CAMPO}
            />
          </div>

          {erro && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
              {erro}
            </p>
          )}

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border/40" /></div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-3 tracking-wider text-muted-foreground">ou</span>
            </div>
          </div>

          <BotaoGoogle
            disponivel={google === true}
            acao={`/api/auth/google/iniciar${oportunidade ? `?oportunidade=${oportunidade}` : ''}`}
          />
        </form>
      ) : (
        <RecuperacaoSenha onVoltarAoLogin={() => setView('login')} />
      )}
    </ModalResponsivo>
  )
}
