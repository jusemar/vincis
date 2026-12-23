'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { BellOff, CheckCircle2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { confirmarCancelamentoDeAvisos } from '../actions/avisos-externos'

/**
 * Cancelamento pelo link do e-mail.
 *
 * Abrir a página não cancela nada: verificadores de links dos provedores abrem
 * todo endereço que chega por e-mail. Só o clique no botão envia o pedido.
 */
export function CancelarAvisosPage({ token }: { token?: string }) {
  const [estado, setEstado] = useState<'pergunta' | 'cancelado' | 'invalido' | 'erro'>(
    token ? 'pergunta' : 'invalido',
  )
  const [enviando, iniciar] = useTransition()

  const cancelar = () =>
    iniciar(async () => {
      try {
        const resposta = await confirmarCancelamentoDeAvisos(token)
        setEstado(resposta.sucesso ? 'cancelado' : 'tentarNovamente' in resposta ? 'erro' : 'invalido')
      } catch {
        setEstado('erro')
      }
    })

  const Icone = estado === 'cancelado' ? CheckCircle2 : estado === 'invalido' ? TriangleAlert : BellOff

  return (
    <section className="mx-auto flex min-h-[70dvh] w-full max-w-lg items-center px-4 py-28">
      <Card className="w-full border-border/70 py-0 shadow-card">
        <CardContent className="space-y-5 p-6 text-center sm:p-9" aria-live="polite">
          <span
            className={`mx-auto flex size-14 items-center justify-center rounded-full ${
              estado === 'cancelado' ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary'
            }`}
          >
            <Icone className="size-7" aria-hidden />
          </span>

          {estado === 'cancelado' ? (
            <>
              <h1 className="font-serif text-2xl font-bold sm:text-3xl">Recebimento cancelado</h1>
              <p className="leading-relaxed text-muted-foreground">
                Você não receberá mais avisos de novas oportunidades por e-mail. As oportunidades continuam
                disponíveis no seu painel, e os e-mails da sua conta não mudam.
              </p>
              <p className="text-sm text-muted-foreground">
                Para voltar a receber, ative a opção em Meu Perfil quando quiser.
              </p>
              <Button asChild variant="outline" className="h-11 w-full">
                <Link href="/">Ir para a Vincis</Link>
              </Button>
            </>
          ) : estado === 'invalido' ? (
            <>
              <h1 className="font-serif text-2xl font-bold sm:text-3xl">Este link não é válido</h1>
              <p className="leading-relaxed text-muted-foreground">
                Abra o link direto do e-mail mais recente ou desative os avisos em Meu Perfil.
              </p>
              <Button asChild className="h-11 w-full">
                <Link href="/?entrar=1">Entrar na Vincis</Link>
              </Button>
            </>
          ) : (
            <>
              <h1 className="font-serif text-2xl font-bold sm:text-3xl">
                Cancelar avisos de novas oportunidades?
              </h1>
              <p className="leading-relaxed text-muted-foreground">
                Você deixará de receber por e-mail as novas oportunidades da sua área. E-mails sobre sua conta,
                segurança, contratações e pagamentos continuam chegando.
              </p>
              {estado === 'erro' ? (
                <p role="alert" className="text-sm font-medium text-destructive">
                  Não foi possível cancelar agora. Tente novamente.
                </p>
              ) : null}
              <Button className="h-12 w-full text-base" disabled={enviando} onClick={cancelar}>
                {enviando ? 'Cancelando...' : 'Cancelar recebimento'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
