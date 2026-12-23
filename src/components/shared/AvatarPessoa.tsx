'use client'

import { useState } from 'react'
import { iniciais } from '@/lib/iniciais'
import { cn } from '@/lib/utils'

/**
 * Avatar redondo de quem se apresenta na Vincis: a foto ou, sem ela (ou se ela
 * não carregar), as iniciais sobre o dourado da marca.
 *
 * Um componente só para o card da busca, o perfil público e Meu Perfil: quem
 * não enviou foto tem a mesma cara nos três. Tamanho do círculo e da letra
 * vêm de `className`.
 */
export function AvatarPessoa({
  nome,
  fotoUrl,
  className,
}: {
  nome: string
  fotoUrl?: string | null
  className?: string
}) {
  // Guarda QUAL endereço falhou: trocar a foto tenta de novo sozinho.
  const [fotoComFalha, setFotoComFalha] = useState<string | null>(null)
  return (
    <div
      className={cn(
        'relative grid shrink-0 place-items-center overflow-hidden rounded-full',
        className,
      )}
    >
      {/* Sem foto não existe `<img>`: `src=""` faria o navegador pedir a própria página. */}
      {fotoUrl && fotoUrl !== fotoComFalha ? (
        // `<img>` simples: endereço público externo (Vercel Blob) ou `blob:` da prévia.
        <img
          src={fotoUrl}
          alt={nome}
          onError={() => setFotoComFalha(fotoUrl)}
          className="size-full object-cover"
        />
      ) : (
        <span
          role="img"
          aria-label={nome}
          /*
            Cores por `style`, e não por `bg-gradient-gold`: as regras globais do
            tema escuro deixariam a letra branca sobre o dourado (ilegível) e o
            fundo translúcido no painel. `text-fill` porque o painel escuro impõe
            `color` com `!important` a tudo. O avatar fica igual em toda tela.
          */
          style={{
            background: 'var(--gradient-gold)',
            WebkitTextFillColor: 'hsl(var(--on-gradient))',
          }}
          className="grid size-full select-none place-items-center rounded-full font-serif font-semibold tracking-wide ring-1 ring-inset ring-white/40"
        >
          {iniciais(nome)}
        </span>
      )}
    </div>
  )
}
