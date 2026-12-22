import Link from 'next/link'
import { EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'

/**
 * Aviso do topo do painel enquanto algo impede o perfil de ser publicado.
 *
 * Não guarda estado: quando o último requisito é cumprido, a próxima leitura
 * do servidor simplesmente não o renderiza — não há "fechar" nem lembrança.
 */
export function AvisoPendenciasVitrine({ situacao }: { situacao: SituacaoVitrine }) {
  if (!situacao.exigeAcaoDoDono) return null
  // Perfil retirado pela Gestão e nada mais: editar o perfil não resolve.
  const soSuporte = situacao.pendencias.every(({ chave }) => chave === 'liberacao_gestao')
  return (
    <section
      role="status"
      aria-label="Pendências para publicar seu perfil"
      className="flex flex-col gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <EyeOff className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">Seu perfil ainda não aparece na busca de profissionais</p>
          <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
            {situacao.pendencias.map((pendencia) => (
              <li key={pendencia.chave}>{pendencia.orientacao}</li>
            ))}
          </ul>
        </div>
      </div>
      <Button asChild className="w-full shrink-0 sm:w-auto">
        <Link href={soSuporte ? '/suporte' : '/admin?pagina=profile'}>
          {soSuporte ? 'Falar com o suporte' : 'Completar perfil'}
        </Link>
      </Button>
    </section>
  )
}
