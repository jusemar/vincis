'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, AtSign, KeyRound, Mail, RotateCcw, ShieldCheck, Smartphone, TimerReset } from 'lucide-react'
import { cn } from '@/lib/utils'
import { confirmarCodigoGoogle, solicitarCodigoGoogle } from '../../actions/google'
import type { CanalMascarado } from '../../lib/google/pendencias'
import type { CanalGoogle } from '../../schemas/google'
import { CampoCodigoOtp, TAMANHO_CODIGO } from '../CampoCodigoOtp'
import { Aviso, CLASSES_BOTAO, CLASSES_BOTAO_SECUNDARIO, CLASSES_CAMPO, CLASSES_LINK } from './partes'

function useContagem(inicial: number) {
  const [segundos, setSegundos] = useState(inicial)
  useEffect(() => {
    if (segundos <= 0) return
    const relogio = setTimeout(() => setSegundos((s) => s - 1), 1000)
    return () => clearTimeout(relogio)
  }, [segundos])
  return [segundos, setSegundos] as const
}

const ROTULOS: Record<CanalGoogle, { titulo: string; Icone: typeof Mail }> = {
  sms: { titulo: 'SMS no celular', Icone: Smartphone },
  email: { titulo: 'E-mail', Icone: Mail },
}

/**
 * Prova de que a conta é da pessoa: escolhe o canal, recebe e digita o código.
 *
 * Com `canais`, a conta foi localizada pelo e-mail do Google. Sem eles, a
 * pessoa informa e-mail ou celular, e a tela nunca afirma que a conta existe.
 */
export function VincularGoogle({
  canais,
  etapaInicial = 'canal',
  rotuloConfirmar = 'Confirmar e entrar',
  onSucesso,
  onVoltar,
  onRecomecar,
}: {
  canais: CanalMascarado[] | null
  /** Só a prévia de desenvolvimento abre direto no código. */
  etapaInicial?: 'canal' | 'codigo'
  rotuloConfirmar?: string
  onSucesso: (destino: string) => void
  onVoltar?: () => void
  onRecomecar: (mensagem: string) => void
}) {
  const [canal, setCanal] = useState<CanalGoogle>(canais?.[0]?.canal ?? 'sms')
  const [identificador, setIdentificador] = useState('')
  const [etapa, setEtapa] = useState(etapaInicial)
  const [codigo, setCodigo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [reenvio, setReenvio] = useContagem(etapaInicial === 'codigo' ? 60 : 0)
  const [validade, setValidade] = useContagem(etapaInicial === 'codigo' ? 600 : 0)

  async function executar<T extends { sucesso: true }>(
    acao: () => Promise<T | { sucesso: false; mensagem: string; recomecar?: boolean; bloqueado?: boolean }>,
    aoConcluir: (r: T) => void,
  ) {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await acao()
      if (r.sucesso) aoConcluir(r)
      else if (r.recomecar) onRecomecar(r.mensagem)
      else {
        setErro(r.mensagem)
        setCodigo('')
        if (r.bloqueado) setValidade(0)
      }
    } catch {
      setErro('Erro de conexão. Tente novamente.')
    }
    setOcupado(false)
  }

  const pedir = () =>
    executar(
      () => solicitarCodigoGoogle({ canal, ...(canais ? {} : { identificador: identificador.trim() }) }),
      (r) => {
        setReenvio(r.aguardarSegundos)
        setValidade(r.validadeSegundos)
        setCodigo('')
        setEtapa('codigo')
      },
    )
  const validar = (valor: string) =>
    executar(
      () => confirmarCodigoGoogle({ codigo: valor }),
      (r) => onSucesso(r.destino),
    )

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (etapa === 'canal') void pedir()
    else if (codigo.length === TAMANHO_CODIGO) void validar(codigo)
  }

  const destino = canais?.find((c) => c.canal === canal)?.destino
  const opcoes: CanalGoogle[] = canais ? canais.map((c) => c.canal) : ['sms', 'email']

  if (etapa === 'codigo')
    return (
      <form onSubmit={enviar} className="space-y-4">
        <Aviso>
          {destino
            ? `Enviamos um código para ${destino}. Pode levar até 1 minuto.`
            : `Se existir uma conta com ${canal === 'sms' ? 'celular' : 'e-mail'} verificado para esse dado, o código chega em até 1 minuto.`}
        </Aviso>
        <CampoCodigoOtp
          valor={codigo}
          onAlterar={setCodigo}
          onCompleto={(c) => void validar(c)}
          desabilitado={ocupado || validade === 0}
          legenda={
            <>
              <KeyRound className="h-4 w-4 text-primary" aria-hidden /> Digite o código de 6 números
            </>
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span
            className={cn(
              'inline-flex items-center gap-1.5',
              validade ? 'text-muted-foreground' : 'font-semibold text-destructive',
            )}
          >
            <TimerReset className="h-3.5 w-3.5" aria-hidden />
            {validade
              ? `Código válido por ${Math.floor(validade / 60)}:${String(validade % 60).padStart(2, '0')}`
              : 'Este código não vale mais. Peça um novo'}
          </span>
          <button
            type="button"
            onClick={() => {
              setEtapa('canal')
              setErro(null)
            }}
            className="min-h-11 font-medium text-primary hover:underline"
          >
            Receber de outra forma
          </button>
        </div>
        {erro ? <Aviso erro>{erro}</Aviso> : null}
        <button type="submit" disabled={ocupado || codigo.length !== TAMANHO_CODIGO || !validade} className={CLASSES_BOTAO}>
          {ocupado ? 'Aguarde...' : <>{rotuloConfirmar} <ShieldCheck className="h-4 w-4" aria-hidden /></>}
        </button>
        <button type="button" onClick={() => void pedir()} disabled={ocupado || reenvio > 0} className={CLASSES_BOTAO_SECUNDARIO}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          {reenvio > 0 ? `Reenviar código em ${reenvio} s` : 'Reenviar código'}
        </button>
      </form>
    )

  return (
    <form onSubmit={enviar} className="space-y-4">
      {!canais ? (
        <div className="space-y-2">
          <label htmlFor="google-identificador" className="flex items-center gap-2 text-sm text-foreground/80">
            <AtSign className="h-4 w-4 text-primary" aria-hidden /> E-mail ou celular da sua conta Vincis
          </label>
          <input
            id="google-identificador"
            required
            autoComplete="username"
            value={identificador}
            onChange={(e) => setIdentificador(e.target.value)}
            placeholder="seu@email.com ou (00) 00000-0000"
            className={CLASSES_CAMPO}
          />
        </div>
      ) : null}
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm text-foreground/80">
          {opcoes.length > 1 ? 'Como quer receber o código?' : 'Vamos enviar um código para:'}
        </legend>
        {opcoes.map((opcao) => {
          const { titulo, Icone } = ROTULOS[opcao]
          const mascarado = canais?.find((c) => c.canal === opcao)?.destino
          return (
            <label
              key={opcao}
              className={cn(
                'flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring/40',
                canal === opcao ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50',
              )}
            >
              <input
                type="radio"
                name="canal"
                value={opcao}
                checked={canal === opcao}
                onChange={() => setCanal(opcao)}
                className="sr-only"
              />
              <Icone className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">{titulo}</span>
                {mascarado ? <span className="block break-all text-sm text-muted-foreground">{mascarado}</span> : null}
              </span>
            </label>
          )
        })}
      </fieldset>
      {!canais ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          O código só é enviado ao celular ou e-mail que já estava verificado na sua conta.
        </p>
      ) : null}
      {erro ? <Aviso erro>{erro}</Aviso> : null}
      <button type="submit" disabled={ocupado || reenvio > 0} className={CLASSES_BOTAO}>
        {ocupado ? 'Enviando...' : reenvio > 0 ? `Aguarde ${reenvio} s para pedir outro código` : <>Enviar código <ArrowRight className="h-4 w-4" aria-hidden /></>}
      </button>
      {onVoltar ? (
        <div className="text-center">
          <button type="button" onClick={onVoltar} className={CLASSES_LINK}>
            Voltar
          </button>
        </div>
      ) : null}
    </form>
  )
}
