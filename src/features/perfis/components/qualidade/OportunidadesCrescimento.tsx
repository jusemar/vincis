import Link from 'next/link'
import { BookOpen, ChevronRight, Gift, Star, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  oportunidadesDeCrescimento,
  type ChaveOportunidade,
  type CondicoesOportunidades,
} from '../../lib/oportunidades-crescimento'

const ICONE: Record<ChaveOportunidade, LucideIcon> = { artigos: BookOpen, avaliacoes: Star, servico_gratuito: Gift }

/**
 * "Vá ainda mais longe". Com o perfil completo vira cartão vertical da coluna
 * direita; antes disso, três colunas no fim do painel.
 */
export function OportunidadesCrescimento({
  condicoes,
  completo,
}: {
  condicoes: CondicoesOportunidades
  completo: boolean
}) {
  return (
    <section aria-label="Vá ainda mais longe" className="rounded-xl border bg-card p-5">
      <h3 className="font-semibold">Vá ainda mais longe</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {completo ? 'Seu perfil está completo. ' : ''}Continue fortalecendo sua presença profissional.
      </p>
      <ul
        className={cn(
          '-mb-4 mt-4 divide-y border-t dark:divide-border dark:border-border',
          !completo && 'lg:grid lg:grid-cols-3 lg:gap-5 lg:divide-y-0',
        )}
      >
        {oportunidadesDeCrescimento(condicoes).map(({ chave, titulo, texto, rota, aviso }) => {
          const Icone = ICONE[chave]
          const corpo = (
            <>
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icone className="size-5" aria-hidden />
              </span>
              <span className="mt-2 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{titulo}</span>
                {aviso ? null : <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{texto}</span>
              {aviso ? <span className="mt-1 block text-xs text-muted-foreground">{aviso}</span> : null}
            </>
          )
          return (
            <li key={chave}>
              {aviso ? (
                <div className="py-4">{corpo}</div>
              ) : (
                <Link href={rota} className="block rounded-lg py-4 hover:bg-muted/40">
                  {corpo}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
