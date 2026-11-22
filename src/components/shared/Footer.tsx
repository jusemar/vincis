import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { BlocoContatoVincis } from '@/features/suporte/components/BlocoContatoVincis';
import type { BlocoContato } from '@/features/suporte/schemas/conteudo-publico';
import { DADOS_INSTITUCIONAIS } from '@/features/institucional/constants/dados';
import { GRUPOS_RODAPE, type GrupoRodape } from '@/features/institucional/constants/rotas';

/**
 * Rodapé público da Vincis.
 *
 * Quatro grupos fixos, definidos em `features/institucional/constants/rotas.ts`
 * e iguais em todos os ambientes — antes a produção desenhava colunas do CMS e o
 * localhost outras, e havia links `#`, telefone e endereço fictícios, redes
 * sociais sem perfil e um selo "LGPD Compliant" sem verificação. Tudo isso saiu.
 *
 * A chamada de contato vem do CMS e mantém o link oficial do Junior no Jaaa.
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

export default function Footer({ contato }: { contato: BlocoContato | null }) {
  return (
    <footer className="relative border-t border-border/50 bg-background">
      {contato && <BlocoContatoVincis conteudo={contato} />}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4 lg:grid-cols-6 lg:gap-8">
          {/* Marca e contatos */}
          <div className="col-span-2 md:col-span-4 lg:col-span-2">
            <Link href="/" className="group mb-3 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-gold shadow-glow">
                <span className="text-2xl font-bold text-navy-900">V</span>
              </div>
              <div>
                <span className="text-2xl font-bold text-foreground transition-colors group-hover:text-primary">
                  Vincis
                </span>
                <p className="text-xs text-muted-foreground">Plataforma de Profissionais</p>
              </div>
            </Link>

            <p className="max-w-sm text-sm leading-6 text-muted-foreground">
              Plataforma digital que conecta clientes a profissionais independentes das áreas contábil e jurídica.
            </p>


          </div>

          {GRUPOS_RODAPE.map((grupo) => (
            <ColunaLinks key={grupo.titulo} grupo={grupo} />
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
              Desenvolvido por: {DADOS_INSTITUCIONAIS.desenvolvidoPor}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
