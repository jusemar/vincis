import { CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatarPontos } from '../../lib/apresentar-qualidade'
import type { QualidadePerfil } from '../../types/qualidade-perfil'

const TAMANHOS = {
  compacto: { caixa: 'size-[4.0625rem]', nota: 'text-xl', de: 'text-[0.625rem] leading-tight' },
  medio: { caixa: 'size-[4.75rem]', nota: 'text-2xl', de: 'text-[0.6875rem] leading-tight' },
  grande: { caixa: 'size-[7.25rem]', nota: 'text-3xl', de: 'mt-1 text-xs' },
} as const

/**
 * `stroke`, e não `text`: o painel escuro força a cor de todo svg, mas não o
 * traço — e a variável do tema acompanha claro e escuro.
 */
const TRACO_SUCESSO = 'stroke-[hsl(var(--success))]'
const RAIO = 42
const VOLTA = 2 * Math.PI * RAIO

export function AnelQualidade({
  qualidade,
  tamanho = 'grande',
}: {
  qualidade: QualidadePerfil
  tamanho?: keyof typeof TAMANHOS
}) {
  const nota = formatarPontos(qualidade.nota)
  const { caixa, nota: classeNota, de } = TAMANHOS[tamanho]
  return (
    <div role="img" aria-label={`Qualidade do seu perfil: ${nota} de 10`} className={cn('relative shrink-0', caixa)}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={RAIO} fill="none" strokeWidth="9" className="stroke-muted" />
        <circle
          cx="50"
          cy="50"
          r={RAIO}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={VOLTA}
          strokeDashoffset={VOLTA * (1 - qualidade.nota / 10)}
          className={cn(
            // Anima a mudança da nota depois de salvar.
            'transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none',
            qualidade.estagio === 'completo' ? TRACO_SUCESSO : 'stroke-primary',
          )}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('font-bold leading-none tabular-nums', classeNota)}>{nota}</span>
        <span className={cn('text-muted-foreground', de)}>de 10</span>
      </div>
    </div>
  )
}

/** Nota 10: a mesma versão compacta no Dashboard e em Meu Perfil. */
export function PerfilCompleto({ qualidade, className }: { qualidade: QualidadePerfil; className?: string }) {
  return (
    <section
      aria-label="Qualidade do seu perfil"
      className={cn('flex items-center gap-4 rounded-xl border bg-card p-4', className)}
    >
      <AnelQualidade qualidade={qualidade} tamanho="compacto" />
      <div className="min-w-0">
        <h3 className="font-semibold leading-snug">Qualidade do seu perfil</h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium">
          <CheckCircle2 className={cn('size-4 shrink-0', TRACO_SUCESSO)} aria-hidden />
          Perfil completo
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">Parabéns pela conquista!</p>
      </div>
    </section>
  )
}
