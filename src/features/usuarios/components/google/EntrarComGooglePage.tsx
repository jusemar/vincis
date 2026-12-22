'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MailCheck, ShieldCheck, TriangleAlert, UserPlus } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cancelarEntradaGoogle } from '../../actions/google'
import { reenviarConfirmacaoEmail } from '../../actions/reenviar-confirmacao-email'
import type { EstadoPendencia } from '../../lib/google/pendencias'
import { CascaAutenticacao } from '../CascaAutenticacao'
import type { Papel } from '../ModalCadastro'
import { CadastroGoogle } from './CadastroGoogle'
import { Aviso, CLASSES_BOTAO, CLASSES_BOTAO_SECUNDARIO, CLASSES_LINK } from './partes'
import { VincularGoogle } from './VincularGoogle'

export type TelaGoogle = EstadoPendencia['situacao'] | 'manual' | 'confirmar_email' | 'expirada'

const TEXTOS: Record<TelaGoogle, { titulo: string; descricao: string; Icone: typeof UserPlus }> = {
  nova: { titulo: 'Criar sua conta', descricao: 'Falta pouco: confira o tipo de conta e complete seus dados.', Icone: UserPlus },
  vincular: { titulo: 'Esta conta é sua?', descricao: 'Já existe uma conta Vincis com este e-mail. Confirme com um código para entrar com o Google.', Icone: ShieldCheck },
  manual: { titulo: 'Usar sua conta Vincis', descricao: 'Informe os dados da sua conta e confirme com um código. Não é preciso digitar a senha.', Icone: ShieldCheck },
  sem_canal: { titulo: 'Confirme sua conta primeiro', descricao: 'Já existe uma conta Vincis com este e-mail, mas ela ainda não tem celular nem e-mail confirmado.', Icone: MailCheck },
  indisponivel: { titulo: 'Entre com sua senha', descricao: 'Esta conta Vincis não pode ser vinculada a este Google por aqui.', Icone: TriangleAlert },
  confirmar_email: { titulo: 'Confirme seu e-mail', descricao: 'Sua conta foi criada. Abra o link enviado ao seu e-mail e depois entre com o Google.', Icone: MailCheck },
  expirada: { titulo: 'Vamos começar de novo', descricao: 'Sua confirmação com o Google expirou ou já foi usada.', Icone: TriangleAlert },
}

export function EntrarComGooglePage({
  pendencia,
  telaInicial,
  etapaInicial,
  tipoInicial,
  minhaConta,
}: {
  pendencia: EstadoPendencia | null
  telaInicial?: TelaGoogle
  etapaInicial?: 'canal' | 'codigo'
  /** Tipo de conta já escolhido no cadastro, antes de ir ao Google. */
  tipoInicial?: Papel | null
  /** Presente quando o pedido saiu de "Minha conta", com a pessoa já conectada. */
  minhaConta?: string
}) {
  const [tela, setTela] = useState<TelaGoogle>(telaInicial ?? pendencia?.situacao ?? 'expirada')
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const { titulo, descricao, Icone } =
    minhaConta && tela === 'vincular'
      ? { titulo: 'Vincular este Google', descricao: 'Confirme com um código para entrar na sua conta Vincis com este Google.', Icone: ShieldCheck }
      : TEXTOS[tela]

  // Página inteira: menus e áreas protegidas leem a sessão nova do servidor.
  const entrar = (destino: string) => window.location.assign(destino)
  function recomecar(texto: string) {
    setMensagem({ texto, erro: true })
    setTela('expirada')
  }

  async function reenviar() {
    if (!pendencia) return
    setOcupado(true)
    try {
      const r = await reenviarConfirmacaoEmail({ email: pendencia.email })
      setMensagem({ texto: r.mensagem, erro: !r.sucesso })
    } catch {
      setMensagem({ texto: 'Erro de conexão. Tente novamente.', erro: true })
    }
    setOcupado(false)
  }

  async function sair() {
    setOcupado(true)
    await cancelarEntradaGoogle().catch(() => undefined)
    entrar(minhaConta ?? '/?entrar=1')
  }

  const abrirManual = () => {
    setMensagem(null)
    setTela('manual')
  }
  const comLink = tela === 'sem_canal' || tela === 'confirmar_email'

  return (
    <CascaAutenticacao>
      <div className="relative mx-auto w-full max-w-xl">
        <header className="mb-7 text-center">
          <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-[var(--shadow-glow)]">
            <Icone className="size-7" aria-hidden />
          </div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-primary">Entrar com Google</p>
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">{titulo}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{descricao}</p>
          {pendencia && tela !== 'expirada' ? (
            <p className="mt-3 break-all text-sm font-medium text-foreground">{pendencia.email}</p>
          ) : null}
        </header>

        <Card className="border-border/70 bg-card/95 py-0 shadow-[var(--shadow-card)] backdrop-blur-xl">
          <CardContent className="space-y-4 p-5 sm:p-8">
            {mensagem ? <Aviso erro={mensagem.erro}>{mensagem.texto}</Aviso> : null}

            {tela === 'nova' && pendencia ? (
              <CadastroGoogle
                nomeInicial={pendencia.nome}
                tipoInicial={tipoInicial}
                onJaTenhoConta={abrirManual}
                onRecomecar={recomecar}
                onSucesso={(r) => {
                  if (r.destino !== null) return entrar(r.destino)
                  setMensagem(r.emailEnviado ? null : { texto: 'Não conseguimos enviar o link agora. Tente reenviar.', erro: true })
                  setTela('confirmar_email')
                }}
              />
            ) : null}

            {tela === 'vincular' && pendencia ? (
              <VincularGoogle canais={pendencia.canais} etapaInicial={etapaInicial} rotuloConfirmar={minhaConta ? 'Confirmar e vincular' : undefined} onSucesso={entrar} onRecomecar={recomecar} />
            ) : null}

            {tela === 'manual' && pendencia ? (
              <VincularGoogle
                key="manual"
                canais={null}
                onSucesso={entrar}
                onVoltar={() => setTela(pendencia.situacao)}
                onRecomecar={recomecar}
              />
            ) : null}

            {comLink ? (
              <button type="button" onClick={reenviar} disabled={ocupado} className={CLASSES_BOTAO}>
                {ocupado ? 'Enviando...' : 'Reenviar link de confirmação'}
              </button>
            ) : null}

            {tela === 'indisponivel' ? (
              <button type="button" onClick={sair} disabled={ocupado} className={CLASSES_BOTAO}>
                Entrar com senha
              </button>
            ) : null}

            {tela === 'sem_canal' || tela === 'indisponivel' ? (
              <Link href="/contato" className={CLASSES_BOTAO_SECUNDARIO}>
                Falar com a Vincis
              </Link>
            ) : null}

            {tela === 'expirada' ? (
              <Link href={minhaConta ?? '/?entrar=1'} className={CLASSES_BOTAO}>
                {minhaConta ? 'Voltar para Minha conta' : 'Voltar para o login'}
              </Link>
            ) : null}
          </CardContent>
        </Card>

        {pendencia && tela !== 'expirada' && tela !== 'indisponivel' ? (
          <div className="mt-4 text-center">
            <button type="button" onClick={sair} disabled={ocupado} className={CLASSES_LINK}>
              {tela === 'confirmar_email' ? 'Voltar para o login' : minhaConta ? 'Cancelar' : 'Cancelar e voltar para o login'}
            </button>
          </div>
        ) : null}
      </div>
    </CascaAutenticacao>
  )
}
