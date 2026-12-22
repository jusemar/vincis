'use client'

import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Phone, User } from 'lucide-react'
import { criarContaGoogle, type ResultadoContaGoogle } from '../../actions/google'
import { formatarCelularDigitado } from '../../lib/telefone'
import { NOMES_PAPEL, OPCOES_PAPEL, type Papel } from '../ModalCadastro'
import { Aviso, CLASSES_BOTAO, CLASSES_CAMPO, CLASSES_LINK } from './partes'

/** Conta nova: tipo de conta e só o que o Google não informa. Sem senha. */
export function CadastroGoogle({
  nomeInicial,
  tipoInicial = null,
  onSucesso,
  onJaTenhoConta,
  onRecomecar,
}: {
  nomeInicial: string
  /** Já escolhido no cadastro: pula a seleção, mas ainda pode ser trocado. */
  tipoInicial?: Papel | null
  onSucesso: (resultado: Extract<ResultadoContaGoogle, { sucesso: true }>) => void
  onJaTenhoConta: () => void
  onRecomecar: (mensagem: string) => void
}) {
  const [papel, setPapel] = useState<Papel | null>(tipoInicial)
  const [nome, setNome] = useState(nomeInicial)
  const [whatsapp, setWhatsapp] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<{ mensagem: string } | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!papel || ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await criarContaGoogle({ nome, whatsapp, perfilTipo: papel })
      if (r.sucesso) return onSucesso(r)
      if (r.recomecar) return onRecomecar(r.mensagem)
      setErro(r)
    } catch {
      setErro({ mensagem: 'Erro de conexão. Tente novamente.' })
    }
    setOcupado(false)
  }

  const jaTenhoConta = (
    <button type="button" onClick={onJaTenhoConta} className={CLASSES_LINK}>
      Já tenho conta na Vincis
    </button>
  )

  if (!papel)
    return (
      <div className="grid gap-3">
        {OPCOES_PAPEL.map(({ papel: opcao, titulo, descricao, Icone, classesIcone }) => (
          <button
            key={opcao}
            type="button"
            onClick={() => setPapel(opcao)}
            className="glass group flex items-center gap-4 rounded-2xl border border-border/40 p-4 text-left transition-all hover:border-primary/50"
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors ${classesIcone}`}>
              <Icone className="h-6 w-6" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="mb-0.5 block text-base font-semibold text-foreground">{titulo}</span>
              <span className="block text-sm leading-relaxed text-muted-foreground">{descricao}</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
          </button>
        ))}
        <div className="text-center">{jaTenhoConta}</div>
      </div>
    )

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-sm text-muted-foreground">
          Tipo de conta: <strong className="font-semibold text-foreground">{NOMES_PAPEL[papel]}</strong>
        </p>
        <button
          type="button"
          onClick={() => {
            setPapel(null)
            setErro(null)
          }}
          className="inline-flex h-11 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Trocar tipo de conta
        </button>
      </div>
      <div className="space-y-2">
        <label htmlFor="google-nome" className="flex items-center gap-2 text-sm text-foreground/80">
          <User className="h-4 w-4 text-primary" aria-hidden /> Nome completo
        </label>
        <input
          id="google-nome"
          required
          minLength={3}
          maxLength={255}
          autoComplete="name"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Seu nome completo"
          className={CLASSES_CAMPO}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="google-whatsapp" className="flex items-center gap-2 text-sm text-foreground/80">
          <Phone className="h-4 w-4 text-primary" aria-hidden /> WhatsApp
        </label>
        <input
          id="google-whatsapp"
          type="tel"
          required
          autoComplete="tel-national"
          inputMode="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(formatarCelularDigitado(e.target.value))}
          placeholder="(00) 00000-0000"
          className={CLASSES_CAMPO}
        />
      </div>
      {erro ? <Aviso erro>{erro.mensagem}</Aviso> : null}
      <button type="submit" disabled={ocupado} className={CLASSES_BOTAO}>
        {ocupado ? 'Criando conta...' : 'Criar minha conta'}
      </button>
      <div className="text-center">{jaTenhoConta}</div>
    </form>
  )
}
