import { PerguntasHome } from './PerguntasHome'
import { BlocoContatoVincis } from './BlocoContatoVincis'
import type { PerguntaPublica, BlocoContato } from '../schemas/conteudo-publico'

/** FAQ e contato são dois painéis independentes, 60/40 no desktop e empilhados no celular. */
export function AjudaHome({ perguntas, contato }: { perguntas: PerguntaPublica[]; contato: BlocoContato | null }) {
  if (!perguntas.length && !contato) return null
  const duasAreas = Boolean(perguntas.length && contato)
  return <div data-ajuda-home className="border-t border-border bg-background py-7 sm:py-9">
    <div className={`mx-auto grid max-w-7xl items-stretch gap-6 px-4 sm:px-6 lg:px-8 ${duasAreas ? 'lg:grid-cols-5' : ''}`}>
      {perguntas.length > 0 && <div className={duasAreas ? 'min-w-0 lg:col-span-3' : 'min-w-0'}><PerguntasHome perguntas={perguntas} /></div>}
      {contato && <div className={duasAreas ? 'grid min-w-0 lg:col-span-2' : 'grid min-w-0'}><BlocoContatoVincis conteudo={contato} /></div>}
    </div>
  </div>
}
