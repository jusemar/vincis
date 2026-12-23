'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LoaderCircle, LogIn, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/features/usuarios'
import { situacaoAoAbrirOportunidade, type SituacaoAoAbrir } from '../../actions/abrir-oportunidade'
import { rotaDaOportunidade, rotaDoPainelDaOportunidade } from '../../constants/rotas'

/**
 * Porta de entrada do link do e-mail: confere a sessão a partir da própria
 * Vincis e leva ao painel, ou pede o login sem perder o destino.
 */
export function AbrirOportunidadePage({ oportunidadeId }: { oportunidadeId: string }) {
  const router = useRouter()
  const { usuario, estaCarregando } = useAuth()
  const [situacao, setSituacao] = useState<SituacaoAoAbrir | 'conferindo' | 'erro'>('conferindo')

  const conferir = useCallback(async () => {
    try {
      const resposta = await situacaoAoAbrirOportunidade(oportunidadeId)
      if (resposta === 'disponivel') {
        router.replace(rotaDoPainelDaOportunidade(oportunidadeId))
        return
      }
      setSituacao(resposta)
    } catch {
      setSituacao('erro')
    }
  }, [oportunidadeId, router])

  // Confere de novo quando a pessoa entra: é a volta do login para este link.
  const usuarioId = usuario?.id ?? null
  useEffect(() => {
    if (!estaCarregando) void Promise.resolve().then(conferir)
  }, [conferir, estaCarregando, usuarioId])

  if (situacao === 'conferindo') {
    return (
      <div className="flex min-h-[70dvh] items-center justify-center" role="status">
        <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden />
        <span className="sr-only">Abrindo a oportunidade...</span>
      </div>
    )
  }

  const precisaEntrar = situacao === 'precisa_entrar'
  const { titulo, texto } = {
    precisa_entrar: {
      titulo: 'Entre para ver a oportunidade',
      texto: 'Depois de entrar, você vai direto para a solicitação do cliente.',
    },
    encerrada: {
      titulo: 'Esta oportunidade já foi encerrada',
      texto: 'O prazo terminou ou o cliente já escolheu um profissional. Veja as que continuam abertas.',
    },
    sem_acesso: {
      titulo: 'Oportunidade não disponível',
      texto: 'Ela não existe mais ou não está disponível para a conta em que você entrou.',
    },
    erro: {
      titulo: 'Não foi possível abrir agora',
      texto: 'Verifique sua conexão e tente novamente.',
    },
  }[situacao as Exclude<typeof situacao, 'disponivel'>]

  return (
    <section className="mx-auto flex min-h-[70dvh] w-full max-w-lg items-center px-4 py-28">
      <Card className="w-full border-border/70 py-0 shadow-card">
        <CardContent className="space-y-5 p-6 text-center sm:p-9">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            {precisaEntrar ? <LogIn className="size-7" aria-hidden /> : <Target className="size-7" aria-hidden />}
          </span>
          <h1 className="font-serif text-2xl font-bold sm:text-3xl">{titulo}</h1>
          <p className="leading-relaxed text-muted-foreground">{texto}</p>
          {situacao === 'erro' ? (
            <Button className="h-12 w-full text-base" onClick={() => void conferir()}>
              Tentar novamente
            </Button>
          ) : (
            <Button asChild className="h-12 w-full text-base">
              <Link
                href={precisaEntrar ? `${rotaDaOportunidade(oportunidadeId)}?entrar=1` : '/admin?pagina=oportunidades'}
                scroll={false}
              >
                {precisaEntrar ? 'Entrar na Vincis' : 'Ver oportunidades abertas'}
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
