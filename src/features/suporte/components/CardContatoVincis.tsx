import Image from 'next/image'
import { ArrowRight, MessageCircle } from 'lucide-react'
import { ATENDIMENTO_VINCIS_JAAA } from '../lib/canal-suporte'
import type { BlocoContato } from '../schemas/conteudo-publico'
import { BotaoWhatsapp } from './BotaoWhatsapp'

/**
 * Versão compacta do bloco "Você tem dúvidas?" para colunas laterais (ex.: artigo).
 * Mesmo conteúdo do CMS e mesmo destino de atendimento do `BlocoContatoVincis`,
 * que continua inalterado no rodapé e na Home.
 */
export function CardContatoVincis({ conteudo }: { conteudo: BlocoContato }) {
  return (
    <section aria-labelledby="titulo-card-contato-vincis" className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {conteudo.imagem ? (
        <div className="relative aspect-[3/2] w-full bg-background">
          <Image src={conteudo.imagem} alt="Ilustração de atendimento com pessoa utilizando headset" fill sizes="(min-width: 1024px) 400px, 100vw" className="object-contain" />
          <small className="absolute bottom-2 right-3 rounded bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground">Imagem ilustrativa</small>
        </div>
      ) : null}
      <div className="p-6">
        <MessageCircle aria-hidden className="mb-3 size-7 text-emerald-800 dark:text-emerald-400" />
        <h2 id="titulo-card-contato-vincis" className="text-xl font-bold leading-tight tracking-tight text-foreground">{conteudo.titulo}</h2>
        <p className="mt-2 text-sm leading-6 text-foreground/80">{conteudo.texto}</p>
        {/* Botão do atendimento (mantido) e, ao lado, o WhatsApp só como ícone. */}
        <div className="mt-4 flex items-center gap-2">
          <a href={ATENDIMENTO_VINCIS_JAAA.href} target="_blank" rel="noopener noreferrer" aria-label={`${conteudo.botao} (abre em outra aba)`} className="alvo-toque-h inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none">
            {conteudo.botao}<ArrowRight aria-hidden className="size-4 shrink-0" />
          </a>
          <BotaoWhatsapp />
        </div>
      </div>
    </section>
  )
}
