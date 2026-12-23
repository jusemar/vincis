import Link from 'next/link'
import { Camera } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'

/**
 * Convite do painel para quem está publicado sem foto.
 *
 * Neutro de propósito: a foto é opcional, então nada aqui usa cor de alerta
 * nem fala em pendência. Some sozinho quando a foto é enviada.
 */
export function SugestaoFotoPerfil({ situacao }: { situacao: SituacaoVitrine }) {
  if (!situacao.naVitrine || !situacao.semFoto) return null
  return (
    <section
      aria-label="Sugestão para o seu perfil"
      className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <Camera className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">Que tal adicionar uma foto?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Seu perfil já está publicado com as suas iniciais. Uma foto ajuda os clientes a reconhecerem você.
          </p>
        </div>
      </div>
      <Button asChild variant="outline" className="w-full shrink-0 sm:w-auto">
        <Link href="/admin?pagina=profile">Adicionar foto</Link>
      </Button>
    </section>
  )
}
