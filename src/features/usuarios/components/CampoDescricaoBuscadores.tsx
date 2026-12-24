import type { ComponentProps } from 'react'
import { ContadorCaracteres } from '@/components/shared/ContadorCaracteres'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { LIMITES_TEXTO_PERFIL } from '../constants/limites-texto-perfil'

/**
 * Campo único da descrição para buscadores (coluna `apresentacao`), usado em
 * Meu Perfil e nos cadastros. Recebe o `register(...)` do formulário.
 */
export function CampoDescricaoBuscadores({
  valor,
  erro,
  ...campo
}: { valor: string | null | undefined; erro?: string } & Omit<ComponentProps<typeof Textarea>, 'id' | 'className'>) {
  return (
    <div className="space-y-2">
      <Label htmlFor="descricao-buscadores">
        Descrição para buscadores <span className="font-normal text-muted-foreground">(opcional)</span>
      </Label>
      <p id="descricao-buscadores-ajuda" className="text-sm text-muted-foreground">
        Esta descrição não será exibida no conteúdo visual do seu perfil. Ela poderá ser utilizada pelos mecanismos de
        busca para apresentar sua página nos resultados de pesquisa.
      </p>
      <Textarea
        id="descricao-buscadores"
        aria-describedby="descricao-buscadores-ajuda descricao-buscadores-contador"
        aria-invalid={Boolean(erro)}
        className="min-h-28"
        {...campo}
      />
      <ContadorCaracteres
        id="descricao-buscadores-contador"
        valor={valor}
        limite={LIMITES_TEXTO_PERFIL.apresentacao}
      />
      {erro ? <p className="mt-1 text-xs text-destructive">{erro}</p> : null}
    </div>
  )
}
