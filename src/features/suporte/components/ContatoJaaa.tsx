import { LogoVincis } from '@/components/shared/LogoVincis'
import { cn } from '@/lib/utils'
import { ATENDIMENTO_VINCIS_JAAA } from '../lib/canal-suporte'
import { BotaoWhatsapp } from './BotaoWhatsapp'

/** Link compacto para o atendimento institucional no Jaaa. */
export function ContatoJaaa({ className }: { className?: string }) {
  const { nome, nomeUsuario, href } = ATENDIMENTO_VINCIS_JAAA

  return (
    <div className={cn('flex flex-col items-start gap-2', className)}>
      <p className="text-sm text-muted-foreground">Clique e fale conosco.</p>
      {/* Contato do Jaaa (mantido) e, ao lado, o WhatsApp só como ícone. */}
      <div className="flex max-w-full items-center gap-2">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Conversar com ${nome} (@${nomeUsuario}) no Jaaa`}
          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-border bg-card py-1 pr-4 pl-1 text-sm font-semibold text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.98]"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted">
            <LogoVincis variante="simbolo" tamanho="xs" rotulo="" />
          </span>
          <span className="truncate">{nome}</span>
        </a>
        <BotaoWhatsapp />
      </div>
    </div>
  )
}
