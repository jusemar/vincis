import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { BlocoContato } from '@/features/suporte/schemas/conteudo-publico';
import { DADOS_INSTITUCIONAIS } from '@/features/institucional/constants/dados';
import { emissorAnunciado } from '@/features/emissor-fiscal/lib/publicacao';
import { GRUPOS_RODAPE, type GrupoRodape } from '@/features/institucional/constants/rotas';
import { LogoVincis } from "@/components/shared/LogoVincis";

/**
 * Rodapé público da Vincis.
 *
 * Quatro grupos fixos, definidos em `features/institucional/constants/rotas.ts`
 * e iguais em todos os ambientes — antes a produção desenhava colunas do CMS e o
 * localhost outras, e havia links `#`, telefone e endereço fictícios, redes
 * sociais sem perfil e um selo "LGPD Compliant" sem verificação. Tudo isso saiu.
 *
 * A chamada de contato vem do CMS e mantém o link oficial do Suporte Vincis no Jaaa.
 * Identificação empresarial e créditos ficam juntos na faixa inferior.
 */

function ColunaLinks({ grupo }: { grupo: GrupoRodape }) {
  return (
    <nav aria-label={grupo.titulo} className="min-w-0">
      <h4 className="mb-2 font-semibold text-foreground">{grupo.titulo}</h4>
      <ul className="space-y-1">
        {grupo.links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              prefetch={['/emitir-nota-fiscal', '/certificado-digital'].includes(link.href) ? false : undefined}
              className="alvo-toque-h group flex items-center gap-1 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="break-words">{link.texto}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// O banner largo "Você tem dúvidas?" saiu do rodapé; o atendimento segue pelo link
// "Contato" e, nos artigos, pelo card compacto da lateral. `contato` fica aceito
// para não mexer nos chamadores.
export default function Footer(_props: { contato?: BlocoContato | null }) {
  return (
    <footer className="relative border-t border-border/50 bg-background">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4 lg:grid-cols-6 lg:gap-8">
          {/* Marca e contatos */}
          <div className="col-span-2 md:col-span-4 lg:col-span-2">
            <Link href="/" aria-label="Vincis — página inicial" className="mb-3 inline-flex flex-col items-start gap-1.5">
              <LogoVincis tamanho="xl" rotulo="" />
              <p className="text-xs text-muted-foreground">Plataforma de Profissionais</p>
            </Link>

            <p className="max-w-sm text-sm leading-6 text-muted-foreground">
              Plataforma digital que conecta clientes a profissionais independentes das áreas contábil e jurídica.
            </p>
          </div>

          {GRUPOS_RODAPE.map((grupo) => (
            <ColunaLinks
              key={grupo.titulo}
              grupo={grupo.titulo === 'Serviços' && emissorAnunciado()
                ? { ...grupo, links: [...grupo.links,
                    { texto: 'Emitir nota fiscal', href: '/emitir-nota-fiscal' },
                    { texto: 'Certificado digital', href: '/certificado-digital' },
                  ] }
                : grupo}
            />
          ))}
        </div>
      </div>

      <div className="border-t border-border/50">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-3 lg:flex-row">
            <p className="text-center text-xs leading-5 text-muted-foreground lg:text-left">CNPJ: {DADOS_INSTITUCIONAIS.cnpj}<br className="sm:hidden" /> · {DADOS_INSTITUCIONAIS.cidadeUf} · Atendimento online em todo o Brasil</p>
            <p className="text-center text-xs leading-5 text-muted-foreground lg:text-left">
              © {new Date().getFullYear()} Vincis. Todos os direitos reservados.
            </p>
            <p className="text-center text-xs leading-5 text-muted-foreground lg:text-right">
              Desenvolvido por:{' '}
              <a href={DADOS_INSTITUCIONAIS.desenvolvidoPorUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-4 transition-colors hover:text-primary hover:underline">
                {DADOS_INSTITUCIONAIS.desenvolvidoPor}
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
