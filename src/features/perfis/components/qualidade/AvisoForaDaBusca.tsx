import Link from 'next/link'
import { EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { AvisoCadastro } from '../../lib/avisos-cadastro'

/**
 * Por que o perfil não aparece na busca, dentro do cartão de qualidade. Não faz
 * parte da nota. Sem motivo, não desenha nada.
 */
export function AvisoForaDaBusca({
  motivos,
  aoVerificarCelular,
  className,
}: {
  motivos: AvisoCadastro[]
  /** Sem ele, a verificação pendente mostra só a orientação. */
  aoVerificarCelular?: () => void
  className?: string
}) {
  if (motivos.length === 0) return null
  return (
    <div role="status" className={cn('rounded-xl border border-amber-500/30 bg-amber-500/10 p-4', className)}>
      <div className="flex items-start gap-3">
        <EyeOff className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Seu perfil não está visível na busca pública</p>
          <ul className="mt-1 space-y-3">
            {motivos.map(({ chave, titulo, texto, acao }) => (
              <li key={chave} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="min-w-0 text-sm">
                  <span className="font-medium">{titulo}.</span> {texto}
                </p>
                {!acao ? null : 'rota' in acao ? (
                  <Button asChild variant="outline" size="sm" className="w-full shrink-0 sm:w-auto">
                    <Link href={acao.rota}>{acao.rotulo}</Link>
                  </Button>
                ) : aoVerificarCelular ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full shrink-0 sm:w-auto"
                    onClick={aoVerificarCelular}
                  >
                    {acao.rotulo}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
