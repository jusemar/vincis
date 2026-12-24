'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { MELHORIAS_PERFIL } from '../../constants/melhorias-perfil'
import { formatarPontos, melhoriasPendentes, textoPontosRestantes } from '../../lib/apresentar-qualidade'
import type { AvisoCadastro } from '../../lib/avisos-cadastro'
import type { CriterioQualidade, QualidadePerfil } from '../../types/qualidade-perfil'
import { AnelQualidade, PerfilCompleto } from './AnelQualidade'
import { AvisoForaDaBusca } from './AvisoForaDaBusca'

/**
 * Qualidade do perfil em Meu Perfil: cartão horizontal expansível.
 *
 * O cabeçalho inteiro responde ao toque e ao mouse; quem responde ao teclado e
 * ao leitor de tela é o botão da base, para não anunciar dois controles iguais.
 */
export function CartaoQualidadePerfil({
  qualidade,
  abertoInicial = false,
  rotas,
  aoEscolher,
  motivosForaDaBusca = [],
  aoVerificarCelular,
  className,
}: {
  qualidade: QualidadePerfil
  abertoInicial?: boolean
  /** Pendências resolvidas em outra tela. As demais ficam com `aoEscolher`. */
  rotas: Partial<Record<CriterioQualidade, string>>
  aoEscolher: (chave: CriterioQualidade) => void
  /** Fica à vista mesmo recolhido ou na nota 10. Não altera a pontuação. */
  motivosForaDaBusca?: AvisoCadastro[]
  aoVerificarCelular?: () => void
  /** Largura do formulário que vem abaixo, para os dois ficarem alinhados. */
  className?: string
}) {
  const [aberto, setAberto] = useState(abertoInicial)
  const idLista = useId()

  if (qualidade.estagio === 'completo') {
    const largura = cn('mx-auto w-full max-w-5xl shadow-card', className)
    if (motivosForaDaBusca.length === 0) return <PerfilCompleto qualidade={qualidade} className={largura} />
    return (
      <div className={cn('rounded-xl border bg-card', largura)}>
        <PerfilCompleto qualidade={qualidade} className="border-0 bg-transparent" />
        <AvisoForaDaBusca motivos={motivosForaDaBusca} aoVerificarCelular={aoVerificarCelular} className="mx-4 mb-4" />
      </div>
    )
  }

  const alternar = () => setAberto((atual) => !atual)
  return (
    <Card className={cn('mx-auto w-full max-w-5xl scroll-mt-4 gap-0 py-0 shadow-card', className)}>
      <CardContent className="p-0">
        <div
          onClick={alternar}
          className="flex cursor-pointer items-start gap-4 px-5 pt-5 sm:items-center sm:gap-6 sm:px-6 sm:pt-6"
        >
          <AnelQualidade qualidade={qualidade} tamanho="medio" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-medium text-muted-foreground">Qualidade do seu perfil</h2>
            <p className="mt-1 text-balance text-lg font-semibold leading-snug">Seu próximo cliente pode estar aqui.</p>
            <p className="mt-1 text-pretty text-sm text-muted-foreground">
              Valorize sua experiência e torne seu perfil mais atrativo para quem procura seus serviços.
            </p>
            <p className="mt-2 text-sm font-medium">
              {textoPontosRestantes(qualidade.pontosRestantes)} para alcançar a nota máxima.
            </p>
          </div>
        </div>
        <AvisoForaDaBusca motivos={motivosForaDaBusca} aoVerificarCelular={aoVerificarCelular} className="mx-5 mt-5 sm:mx-6" />
        {/* `invisible` recolhido: tira os itens da tabulação sem perder a animação. */}
        <div
          id={idLista}
          className={cn(
            'grid transition-[grid-template-rows,visibility] duration-300 motion-reduce:transition-none',
            aberto ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]',
          )}
        >
          <div className="min-h-0 overflow-hidden px-5 sm:px-6">
            <ul className="mt-5 divide-y border-t dark:divide-border dark:border-border">
              {melhoriasPendentes(qualidade).map(({ chave, pontos }) => (
                <li key={chave}>
                  <Melhoria chave={chave} pontos={pontos} rota={rotas[chave]} aoEscolher={aoEscolher} />
                </li>
              ))}
            </ul>
            <p className="border-t pt-4 text-xs text-muted-foreground dark:border-border">
              Somente você pode visualizar sua pontuação.
            </p>
          </div>
        </div>
        <div className="flex justify-center px-5 pb-3 pt-3">
          <button
            type="button"
            onClick={alternar}
            aria-expanded={aberto}
            aria-controls={idLista}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium hover:bg-muted/50"
          >
            {aberto ? 'Recolher melhorias' : 'Veja como melhorar seu perfil'}
            <ChevronDown
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none',
                aberto && 'rotate-180',
              )}
              aria-hidden
            />
          </button>
        </div>
      </CardContent>
    </Card>
  )
}

function Melhoria({
  chave,
  pontos,
  rota,
  aoEscolher,
}: {
  chave: CriterioQualidade
  pontos: number
  rota?: string
  aoEscolher: (chave: CriterioQualidade) => void
}) {
  const { icone: Icone, titulo, beneficio } = MELHORIAS_PERFIL[chave]
  const classe = 'flex w-full items-center gap-3 rounded-lg py-4 text-left hover:bg-muted/40 sm:px-2'
  const conteudo = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center self-start rounded-lg bg-primary/10 text-primary">
        <Icone className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{titulo}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{beneficio}</span>
      </span>
      {/* Claro: superfície de sucesso com o texto do tema (contraste); escuro: o verde já usado no painel. */}
      <span className="shrink-0 whitespace-nowrap rounded-full border border-[hsl(var(--success)/0.3)] bg-[hsl(var(--success-bg))] px-2 py-0.5 text-sm font-semibold tabular-nums text-green-500 dark:border-transparent dark:bg-transparent dark:px-0 [html:not([data-theme=dark])_&]:text-foreground">
        +{formatarPontos(pontos)} {pontos > 1 ? 'pts' : 'pt'}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  )
  return rota ? (
    <Link href={rota} className={classe}>
      {conteudo}
    </Link>
  ) : (
    <button type="button" onClick={() => aoEscolher(chave)} className={classe}>
      {conteudo}
    </button>
  )
}
