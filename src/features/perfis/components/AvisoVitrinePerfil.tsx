import Link from 'next/link'
import { EyeOff } from 'lucide-react'
import type { SituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'

/**
 * Aviso exibido só ao dono do perfil quando ele está fora da vitrine pública.
 * Ocultado pela Gestão: orienta a falar com o suporte (o motivo interno não é
 * exposto).
 */
export function AvisoVitrinePerfil({ situacao }: { situacao: SituacaoVitrine }) {
  const ocultoPelaGestao = situacao.pendencias.some(({ chave }) => chave === 'liberacao_gestao')
  return (
    <div
      role="status"
      className="mb-4 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-foreground"
    >
      <EyeOff className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
      <div className="space-y-1">
        <p className="font-semibold">Seu perfil não aparece na busca pública no momento.</p>
        {ocultoPelaGestao && (
          <p className="text-muted-foreground">
            Ele foi retirado da vitrine pela equipe Vincis. Em caso de dúvida, fale com o{' '}
            <Link href="/suporte" className="font-semibold text-primary underline underline-offset-4">
              suporte
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  )
}
