import Image from 'next/image'
import { ArrowRight, MessageCircle } from 'lucide-react'
import { ATENDIMENTO_VINCIS_JAAA } from '../lib/canal-suporte'
import type { BlocoContato } from '../schemas/conteudo-publico'

/** Apresentação ilustrativa; o destino e a abertura do contato oficial permanecem intactos. */
export function BlocoContatoVincis({ conteudo }: { conteudo: BlocoContato }) {
  return (
    <section aria-labelledby="titulo-contato-vincis" className="relative isolate flex min-h-72 items-center overflow-hidden rounded-2xl border border-border bg-muted/30 shadow-sm">
      {conteudo.imagem && <>
        <Image src={conteudo.imagem} alt="Ilustração de atendimento com pessoa utilizando headset" fill sizes="(min-width: 1024px) 40vw, 100vw" className="-z-20 object-cover object-right" />
        {/* Mantém a leitura sobre a metade reservada para o texto nos dois temas. */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/75 to-transparent dark:via-background/90" />
      </>}
      <div className="relative z-10 w-full px-5 py-6 sm:px-6">
        <div className={conteudo.imagem ? 'w-3/5' : 'max-w-md'}>
          <MessageCircle aria-hidden className="mb-3 size-8 text-emerald-800 dark:text-emerald-400" />
          <h2 id="titulo-contato-vincis" className="text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">{conteudo.titulo}</h2>
          <p className="mt-2 text-sm leading-6 text-foreground/80">{conteudo.texto}</p>
        </div>
        <a href={ATENDIMENTO_VINCIS_JAAA.href} target="_blank" rel="noopener noreferrer" aria-label={`${conteudo.botao} (abre em outra aba)`} className="mt-4 inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none">
            {conteudo.botao}<ArrowRight aria-hidden className="size-4 shrink-0" />
        </a>
      </div>
      {conteudo.imagem && <small className="absolute bottom-2 right-3 rounded bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground">Imagem ilustrativa</small>}
    </section>
  )
}
