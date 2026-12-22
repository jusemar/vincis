import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const CLASSES_CAMPO =
  'w-full h-11 rounded-xl border border-input bg-background px-3 text-base sm:text-sm text-foreground transition-shadow focus:outline-none focus:border-ring focus:shadow-[0_0_0_3px_hsl(var(--ring)/0.2)]'
export const CLASSES_BOTAO =
  'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-50'
export const CLASSES_BOTAO_SECUNDARIO =
  'flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium text-foreground transition-colors hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-50'
export const CLASSES_LINK = 'min-h-11 text-sm font-medium text-primary hover:underline'

export function Aviso({ erro, children }: { erro?: boolean; children: ReactNode }) {
  return (
    <p
      role={erro ? 'alert' : 'status'}
      className={cn(
        'rounded-xl border p-3 text-sm leading-relaxed',
        erro ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-primary/30 bg-primary/10 text-foreground',
      )}
    >
      {children}
    </p>
  )
}
