import { PerguntasHome } from './PerguntasHome'
import type { PerguntaPublica, BlocoContato } from '../schemas/conteudo-publico'

/**
 * FAQ da Home. O banner largo "Você tem dúvidas?" foi retirado; `contato` continua
 * aceito para não mexer nos chamadores. Sem perguntas, nada é reservado na tela.
 */
export function AjudaHome({ perguntas }: { perguntas: PerguntaPublica[]; contato?: BlocoContato | null }) {
  if (!perguntas.length) return null
  return <div data-ajuda-home className="border-t border-border bg-background py-7 sm:py-9">
    <div className="mx-auto grid max-w-7xl items-stretch gap-6 px-4 sm:px-6 lg:px-8">
      <div className="min-w-0"><PerguntasHome perguntas={perguntas} /></div>
    </div>
  </div>
}
