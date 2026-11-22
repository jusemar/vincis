import Link from 'next/link'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { PerguntaPublica } from '../schemas/conteudo-publico'

const ROTULOS_LINK = { '/profissionais': 'Encontrar profissionais', '/servicos-contabeis': 'Explorar serviços contábeis', '/como-funciona': 'Conhecer o funcionamento', '/suporte': 'Ir à Central de Ajuda' }

/** Uma só coluna: apresentação acima das respostas, sempre disponíveis no HTML. */
export function PerguntasHome({ perguntas }: { perguntas: PerguntaPublica[] }) {
  if (!perguntas.length) return null
  return (
    <section aria-labelledby="titulo-faq-home">
      <header className="mb-3 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1">
        <h2 id="titulo-faq-home" className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Perguntas frequentes</h2>
        <Link href="/suporte" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">Ver a Central de Ajuda <span aria-hidden className="ml-2">→</span></Link>
      </header>
      <div className="space-y-1.5">
        {perguntas.map(p => (
          <details key={p.id} className="group rounded-xl border border-border bg-card shadow-sm">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold leading-5 text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
              <ChevronRight aria-hidden className="size-4 shrink-0 text-primary" />
              <span className="flex-1">{p.pergunta}</span>
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="px-5 pb-4 text-sm leading-7 text-muted-foreground">
              <p className="whitespace-pre-line">{p.resposta}</p>
              {p.link && <Link href={p.link} className="mt-2 inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{ROTULOS_LINK[p.link]} →</Link>}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
