import { CircleAlert } from 'lucide-react'
import { ContadorCaracteres } from '@/components/shared/ContadorCaracteres'
import { LIMITES_TEXTO_PERFIL } from '@/features/usuarios/constants/limites-texto-perfil'
import { MINIMO_SOBRE_PARA_PONTUAR } from '../../constants/qualidade-perfil'
import { faltamParaSobrePontuar, textoFaltamCaracteres } from '../../lib/caracteres-validos'

/**
 * Contador do Sobre mim, visto só pelo dono em edição: o limite do campo e,
 * enquanto falta texto, o mínimo que conta para a qualidade do perfil. Orienta,
 * não bloqueia: salvar e publicar aceitam texto menor ou vazio.
 */
export function ContadorSobre({ id, idMinimo, valor }: { id: string; idMinimo: string; valor: string }) {
  const faltam = faltamParaSobrePontuar(valor)
  return (
    <div className="mt-1 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      {faltam > 0 && (
        // O token de erro direto: `text-destructive` é um vermelho mais claro, sem
        // contraste em texto pequeno. No escuro o token é cor de fundo, daí o `red-400`.
        <p id={idMinimo} className="flex min-w-0 items-start gap-1.5 text-xs text-[hsl(var(--destructive))] dark:text-red-400">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            Para pontuar, escreva no <strong className="font-semibold">mínimo {MINIMO_SOBRE_PARA_PONTUAR} caracteres
            válidos</strong>. <strong className="font-semibold">{textoFaltamCaracteres(faltam)}.</strong>
          </span>
        </p>
      )}
      <ContadorCaracteres
        id={id}
        valor={valor}
        limite={LIMITES_TEXTO_PERFIL.sobreTexto}
        className="mt-0 shrink-0 sm:ml-auto"
      />
    </div>
  )
}
