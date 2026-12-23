import { cn } from '@/lib/utils'

/**
 * "120/150 caracteres" abaixo de um campo de texto.
 *
 * O campo não trava no limite: colar um texto maior e perdê-lo pela metade em
 * silêncio é pior do que avisar quanto precisa sair. Quem impede o envio é a
 * validação. Conta sem os espaços das pontas, como o servidor.
 */
export function ContadorCaracteres({
  id,
  valor,
  limite,
  className,
}: {
  /** Ligado ao campo por `aria-describedby`. */
  id: string
  valor: string | null | undefined
  limite: number
  className?: string
}) {
  const total = (valor ?? '').trim().length
  const excesso = total - limite
  return (
    <p
      id={id}
      className={cn(
        'mt-1 text-right text-xs tabular-nums',
        excesso > 0 ? 'font-semibold text-red-500' : 'text-muted-foreground',
        className,
      )}
    >
      {total}/{limite} caracteres
      {excesso > 0 ? ` — reduza ${excesso}` : ''}
    </p>
  )
}
