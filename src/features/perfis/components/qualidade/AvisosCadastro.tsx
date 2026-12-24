import Link from 'next/link'
import { AlertTriangle, CircleAlert, Clock3, EyeOff, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AvisoCadastro } from '../../lib/avisos-cadastro'

const ICONE: Record<AvisoCadastro['tipo'], LucideIcon> = {
  verificacao: CircleAlert,
  correcao: AlertTriangle,
  analise: Clock3,
  encerrado: AlertTriangle,
  oculto: EyeOff,
}

/** Pendências cadastrais, na base do cartão "Meu Perfil Profissional". */
export function AvisosCadastro({
  avisos,
  aoVerificarCelular,
}: {
  avisos: AvisoCadastro[]
  aoVerificarCelular: () => void
}) {
  if (avisos.length === 0) return null
  return (
    <section
      role="status"
      aria-label="Situação do cadastro"
      className="border-t px-5 pt-5 dark:border-border sm:px-6"
    >
      <ul className="space-y-3">
        {avisos.map(({ chave, tipo, titulo, texto, acao }) => {
          const Icone = ICONE[tipo]
          return (
            <li
              key={chave}
              className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Icone className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{titulo}</p>
                  <p className="mt-0.5 text-sm">{texto}</p>
                </div>
              </div>
              {!acao ? null : 'rota' in acao ? (
                <Button asChild variant="outline" size="sm" className="w-full shrink-0 sm:w-auto">
                  <Link href={acao.rota}>{acao.rotulo}</Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full shrink-0 sm:w-auto"
                  onClick={aoVerificarCelular}
                >
                  {acao.rotulo}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
