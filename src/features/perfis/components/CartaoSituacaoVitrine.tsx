import Link from 'next/link'
import { Camera, CheckCircle2, CircleAlert, ExternalLink, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { MinhaSituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'

function resumo(situacao: MinhaSituacaoVitrine) {
  if (situacao.naVitrine)
    return {
      titulo: 'Seu perfil está publicado',
      texto: 'Clientes encontram você na busca de profissionais da Vincis.',
    }
  if (situacao.equipeVincis)
    return {
      titulo: 'Seu perfil não participa da vitrine',
      texto: 'Sua conta se apresenta como equipe Vincis. Suas permissões não mudam.',
    }
  if (situacao.foraPorEscolha)
    return {
      titulo: 'Seu perfil não está publicado',
      texto:
        'A exibição pública está desativada, então você atua apenas nos escritórios que convidarem você. Para aparecer na busca, cumpra os requisitos abaixo.',
    }
  return {
    titulo: 'Seu perfil ainda não está publicado',
    texto: 'Para aparecer na busca de profissionais, resolva o que está pendente.',
  }
}

/** Situação de publicação no topo de Meu Perfil, igual para os dois tipos de prestador. */
export function CartaoSituacaoVitrine({
  situacao,
  className,
}: {
  situacao: MinhaSituacaoVitrine
  /** Largura do formulário que vem abaixo, para os dois ficarem alinhados. */
  className?: string
}) {
  const { titulo, texto } = resumo(situacao)
  const Icone = situacao.naVitrine ? Eye : EyeOff
  return (
    <Card className={cn('mx-auto w-full max-w-5xl py-0 shadow-card', className)}>
      <CardContent className="space-y-4 p-5 sm:p-6" role="status">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <Icone
              className={`mt-0.5 size-5 shrink-0 ${situacao.naVitrine ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}
              aria-hidden
            />
            <div>
              <h2 className="font-semibold">{titulo}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{texto}</p>
            </div>
          </div>
          {situacao.naVitrine && (
            <Button asChild variant="outline" size="sm" className="w-full shrink-0 sm:w-auto">
              <Link href={situacao.perfilUrl}>
                <ExternalLink aria-hidden /> Ver perfil público
              </Link>
            </Button>
          )}
        </div>
        {!situacao.equipeVincis && (
          <ul className="grid gap-3 text-sm sm:grid-cols-2">
            {situacao.requisitos.map((requisito) => (
              <li key={requisito.chave} className="flex items-start gap-2">
                {requisito.atendido ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                )}
                <span>
                  {requisito.rotulo}
                  <span className="sr-only">{requisito.atendido ? ' (atendido)' : ' (pendente)'}</span>
                  {!requisito.atendido && (
                    <span className="block text-muted-foreground">{requisito.orientacao}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {situacao.semFoto && !situacao.equipeVincis && (
          <p className="flex items-start gap-2 border-t pt-4 text-sm text-muted-foreground">
            <Camera className="mt-0.5 size-4 shrink-0" aria-hidden />
            Foto opcional: sem ela, seu perfil mostra suas iniciais. Uma foto ajuda os clientes a reconhecerem você.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
