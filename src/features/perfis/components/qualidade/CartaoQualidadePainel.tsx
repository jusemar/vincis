import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ROTA_MELHORAR_PERFIL } from '../../constants/melhorias-perfil'
import { textoPontosRestantes } from '../../lib/apresentar-qualidade'
import type { QualidadePerfil } from '../../types/qualidade-perfil'
import { AnelQualidade, PerfilCompleto } from './AnelQualidade'

/** Qualidade do perfil no Dashboard. A nota decide o formato, nos dois sentidos. */
export function CartaoQualidadePainel({ qualidade }: { qualidade: QualidadePerfil }) {
  if (qualidade.estagio === 'completo') return <PerfilCompleto qualidade={qualidade} />
  return (
    <section aria-label="Qualidade do seu perfil" className="rounded-xl border bg-card p-5">
      <h3 className="font-semibold">Qualidade do seu perfil</h3>
      <div className="mt-5 flex flex-col items-center text-center">
        <AnelQualidade qualidade={qualidade} />
        <p className="mt-5 text-balance text-lg font-semibold leading-snug">Seu próximo cliente pode estar aqui.</p>
        <p className="mt-2 text-pretty text-sm text-muted-foreground">
          Valorize sua experiência e torne seu perfil mais atrativo para quem procura seus serviços.
        </p>
        <p className="mt-4 text-pretty text-sm text-muted-foreground">
          {textoPontosRestantes(qualidade.pontosRestantes)} para alcançar a nota máxima.
        </p>
        <Button asChild className="mt-5 h-11 w-full">
          <Link href={ROTA_MELHORAR_PERFIL}>Melhorar meu perfil</Link>
        </Button>
      </div>
    </section>
  )
}
