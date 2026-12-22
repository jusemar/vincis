'use client'

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { KeyRound, LogIn } from 'lucide-react'
import { CampoSenha } from '@/components/shared/CampoSenha'
import {
  criarSenhaDaConta,
  desvincularGoogle,
  obterAcessoConta,
  solicitarCodigoCriarSenha,
} from '../../actions/acesso-conta'
import type { CanalGoogle } from '../../schemas/google'
import { BotaoGoogle } from './BotaoGoogle'
import { Aviso, CLASSES_BOTAO, CLASSES_BOTAO_SECUNDARIO, CLASSES_CAMPO, CLASSES_LINK } from './partes'

type Estado = NonNullable<Awaited<ReturnType<typeof obterAcessoConta>>>
type Mensagem = { texto: string; erro?: boolean } | null
type Resposta = { sucesso: true } | { sucesso: false; mensagem: string }

const AVISOS: Record<string, string> = {
  falha: 'Não foi possível vincular o Google. Tente novamente.',
  limite: 'Muitas tentativas com o Google. Aguarde um minuto.',
  acesso: 'Este Google não pode ser vinculado à sua conta. Fale com a Vincis.',
  em_uso: 'Este Google já está vinculado a uma conta Vincis.',
}

function Linha({ icone, titulo, detalhe, children }: { icone: ReactNode; titulo: string; detalhe: string; children?: ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-primary">{icone}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{titulo}</p>
          <p className="break-words text-sm text-muted-foreground">{detalhe}</p>
        </div>
      </div>
      {children}
    </div>
  )
}

/**
 * "Formas de entrar": vincular ou desvincular o Google e criar a primeira
 * senha. Não aparece quando a conta só tem senha e o Google está desligado.
 */
export function AcessoConta() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [aberto, setAberto] = useState<'senha' | 'desvincular' | null>(null)
  const [codigoPedido, setCodigoPedido] = useState(false)
  const [mensagem, setMensagem] = useState<Mensagem>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(() => obterAcessoConta().then(setEstado, () => undefined), [])
  useEffect(() => {
    // O aviso do retorno é lido uma vez e sai do endereço.
    const url = new URL(window.location.href)
    const motivo = url.searchParams.get('google')
    if (motivo) {
      url.searchParams.delete('google')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
    void carregar().then(() => {
      if (motivo && Object.hasOwn(AVISOS, motivo)) setMensagem({ texto: AVISOS[motivo], erro: true })
    })
  }, [carregar])

  async function executar(acao: () => Promise<Resposta>, aoConcluir: () => void | Promise<unknown>) {
    if (ocupado) return
    setOcupado(true)
    setMensagem(null)
    try {
      const r = await acao()
      if (r.sucesso) await aoConcluir()
      else setMensagem({ texto: r.mensagem, erro: true })
    } catch {
      setMensagem({ texto: 'Erro de conexão. Tente novamente.', erro: true })
    }
    setOcupado(false)
  }

  async function concluir(texto: string) {
    setAberto(null)
    setCodigoPedido(false)
    await carregar()
    setMensagem({ texto })
  }

  const pedirCodigo = (canal: CanalGoogle) =>
    executar(
      () => solicitarCodigoCriarSenha({ canal }),
      () => {
        setCodigoPedido(true)
        setMensagem({ texto: 'Enviamos um código. Pode levar até 1 minuto.' })
      },
    )

  function criarSenha(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const novaSenha = String(dados.get('novaSenha') ?? '')
    if (novaSenha !== dados.get('confirmacao')) return setMensagem({ texto: 'As senhas não são iguais.', erro: true })
    void executar(
      () => criarSenhaDaConta({ codigo: String(dados.get('codigo') ?? '').trim(), novaSenha }),
      () => concluir('Senha criada. Você já pode entrar com ela.'),
    )
  }

  function desvincular(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const senha = String(new FormData(e.currentTarget).get('senha') ?? '')
    void executar(
      () => desvincularGoogle({ senha }),
      () => concluir('Google desvinculado. Continue entrando com sua senha.'),
    )
  }

  if (!estado) return null
  const { google, temSenha, canais, podeVincular } = estado
  const cancelar = (
    <button
      type="button"
      onClick={() => {
        setAberto(null)
        setCodigoPedido(false)
        setMensagem(null)
      }}
      className={CLASSES_LINK}
    >
      Cancelar
    </button>
  )

  return (
    <section aria-labelledby="titulo-acesso-conta" className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-acesso-conta" className="text-sm font-semibold">Formas de entrar</h2>
        <p className="mt-1 text-sm text-muted-foreground">Escolha como você entra na sua conta.</p>
      </div>
      {mensagem ? <Aviso erro={mensagem.erro}>{mensagem.texto}</Aviso> : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Linha
          icone={<LogIn className="size-5" aria-hidden />}
          titulo="Google"
          detalhe={google ? `Vinculado${google.email ? ` a ${google.email}` : ''}` : 'Não vinculado'}
        >
          {!google && podeVincular ? (
            <BotaoGoogle disponivel acao="/api/auth/google/vincular" rotulo="Vincular Google" />
          ) : null}
          {google && !temSenha ? (
            <p className="text-xs leading-relaxed text-muted-foreground">Para desvincular, crie uma senha antes.</p>
          ) : null}
          {google && temSenha && aberto !== 'desvincular' ? (
            <button type="button" onClick={() => { setAberto('desvincular'); setMensagem(null) }} className={CLASSES_BOTAO_SECUNDARIO}>
              Desvincular Google
            </button>
          ) : null}
          {google && temSenha && aberto === 'desvincular' ? (
            <form onSubmit={desvincular} className="space-y-3">
              <label htmlFor="desvincular-senha" className="block text-sm text-foreground/80">
                Digite sua senha para confirmar
              </label>
              <CampoSenha id="desvincular-senha" name="senha" required autoComplete="current-password" className={CLASSES_CAMPO} />
              <button type="submit" disabled={ocupado} className={CLASSES_BOTAO}>
                {ocupado ? 'Aguarde...' : 'Desvincular'}
              </button>
              <div className="text-center">{cancelar}</div>
            </form>
          ) : null}
        </Linha>

        <Linha
          icone={<KeyRound className="size-5" aria-hidden />}
          titulo="Senha"
          detalhe={temSenha ? 'Senha cadastrada' : 'Você ainda não tem uma senha'}
        >
          {!temSenha && aberto !== 'senha' ? (
            <button type="button" onClick={() => { setAberto('senha'); setMensagem(null) }} className={CLASSES_BOTAO_SECUNDARIO}>
              Criar senha
            </button>
          ) : null}
          {!temSenha && aberto === 'senha' && !codigoPedido ? (
            <div className="space-y-3">
              <p className="text-sm text-foreground/80">Antes, confirme que é você. Onde quer receber o código?</p>
              {canais.map(({ canal, destino }) => (
                <button key={canal} type="button" disabled={ocupado} onClick={() => void pedirCodigo(canal)} className={CLASSES_BOTAO_SECUNDARIO}>
                  <span className="truncate px-2">{canal === 'sms' ? 'SMS' : 'E-mail'}: {destino}</span>
                </button>
              ))}
              <div className="text-center">{cancelar}</div>
            </div>
          ) : null}
          {!temSenha && aberto === 'senha' && codigoPedido ? (
            <form onSubmit={criarSenha} className="space-y-3">
              <label htmlFor="criar-senha-codigo" className="block text-sm text-foreground/80">Código de 6 números</label>
              <input
                id="criar-senha-codigo"
                name="codigo"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                title="Digite os 6 números"
                className={CLASSES_CAMPO}
              />
              <label htmlFor="criar-senha-nova" className="block text-sm text-foreground/80">Nova senha (mínimo de 6 caracteres)</label>
              <CampoSenha id="criar-senha-nova" name="novaSenha" required minLength={6} autoComplete="new-password" className={CLASSES_CAMPO} />
              <label htmlFor="criar-senha-confirmacao" className="block text-sm text-foreground/80">Repita a senha</label>
              <CampoSenha id="criar-senha-confirmacao" name="confirmacao" required minLength={6} autoComplete="new-password" className={CLASSES_CAMPO} />
              <button type="submit" disabled={ocupado} className={CLASSES_BOTAO}>
                {ocupado ? 'Aguarde...' : 'Criar senha'}
              </button>
              <div className="flex flex-wrap justify-center gap-4">
                <button type="button" onClick={() => { setCodigoPedido(false); setMensagem(null) }} className={CLASSES_LINK}>
                  Pedir outro código
                </button>
                {cancelar}
              </div>
            </form>
          ) : null}
        </Linha>
      </div>
    </section>
  )
}
