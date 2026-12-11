import Image from "next/image";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Marca institucional da Vincis — único ponto de exibição da logo.
 *
 * Formato: WebP oficial (1200×399) e não o `logo-adaptavel.svg`. O SVG é um
 * traçado automático com bordas serrilhadas, e o V dele é branco/prateado fixo:
 * no tema claro a metade esquerda do V desaparece sobre o fundo. As duas
 * versões WebP aprovadas mantêm o V, a dobra e o risco dourado fiéis ao modelo.
 *
 * Troca de tema: as duas versões são renderizadas e o CSS decide qual aparece
 * (`dark:` do Tailwind, ligado a `[data-theme="dark"]`). Não há JavaScript na
 * troca, então o componente funciona em Server e Client Components, e o
 * `ScriptTemaInicial` aplica o tema salvo antes da primeira pintura — sem a
 * logo clara piscar no tema escuro. Imagem com `display: none` não entra na
 * árvore de acessibilidade, então o leitor de tela anuncia só a versão visível.
 *
 * Variante `simbolo`: só o V, recortado dos mesmos WebP oficiais (sem
 * redesenho), para espaços estreitos como menus laterais recolhidos.
 */

const ARQUIVOS = {
  completa: {
    claro: "/images/logos/logo-tema-claro.webp",
    escuro: "/images/logos/logo-tema-escuro.webp",
    largura: 1200,
    altura: 399,
  },
  simbolo: {
    claro: "/images/logos/simbolo-tema-claro.webp",
    escuro: "/images/logos/simbolo-tema-escuro.webp",
    largura: 399,
    altura: 316,
  },
} as const;

/*
  A altura define o tamanho; a largura sai da proporção do arquivo
  (`aspect-*`), reservando o espaço antes do carregamento — sem deslocar o
  layout. Os valores de proporção são os pixels reais dos arquivos.
*/
const logoVincisVariantes = cva("inline-block shrink-0 select-none", {
  variants: {
    variante: {
      completa: "aspect-[1200/399]",
      simbolo: "aspect-[399/316]",
    },
    tamanho: {
      xs: "h-6",
      sm: "h-8",
      md: "h-9 sm:h-10",
      lg: "h-11",
      xl: "h-12",
    },
  },
  defaultVariants: { variante: "completa", tamanho: "md" },
});

type LogoVincisProps = VariantProps<typeof logoVincisVariantes> & {
  className?: string;
  /** Texto alternativo. Use `""` quando houver texto equivalente ao lado. */
  rotulo?: string;
  /** Carregamento imediato para a marca acima da dobra (cabeçalhos). */
  prioritaria?: boolean;
};

export function LogoVincis({
  variante,
  tamanho,
  className,
  rotulo = "Vincis",
  prioritaria = false,
}: LogoVincisProps) {
  const arquivo = ARQUIVOS[variante ?? "completa"];
  const comum = {
    width: arquivo.largura,
    height: arquivo.altura,
    alt: rotulo,
    // WebP já otimizado (~24 KB): servido como está, sem reprocessar.
    unoptimized: true,
    draggable: false,
    loading: prioritaria ? ("eager" as const) : ("lazy" as const),
  };
  const dimensao = "h-full w-full object-contain";

  return (
    <span className={cn(logoVincisVariantes({ variante, tamanho }), className)}>
      <Image src={arquivo.claro} {...comum} className={cn(dimensao, "dark:hidden")} />
      <Image src={arquivo.escuro} {...comum} className={cn(dimensao, "hidden dark:block")} />
    </span>
  );
}
