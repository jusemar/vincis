'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PERIODOS, ROTULO_CANAL, ROTULO_SITUACAO, SITUACOES_NOTIFICACAO } from '../../constants/central'
import type { FiltrosNotificacoes } from '../../schemas/central'

const CAMPO =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'

/** Os filtros vivem na URL: valem ao voltar, recarregar ou guardar o endereço. */
export function FiltrosDaCentral({ filtros }: { filtros: FiltrosNotificacoes }) {
  const router = useRouter()
  const [filtrando, iniciar] = useTransition()

  function aplicar(formulario: HTMLFormElement) {
    const query = new URLSearchParams()
    for (const [nome, valor] of new FormData(formulario)) if (valor) query.set(nome, String(valor).trim())
    iniciar(() => router.push(`/admin/notificacoes?${query}`, { scroll: false }))
  }

  return (
    <form
      role="search"
      aria-busy={filtrando}
      className="grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr_1fr]"
      onSubmit={(evento) => {
        evento.preventDefault()
        aplicar(evento.currentTarget)
      }}
    >
      <div className="col-span-2 flex gap-2 lg:col-span-1">
        <Input
          name="busca"
          type="search"
          maxLength={80}
          defaultValue={filtros.busca}
          aria-label="Buscar pelo nome, ID ou e-mail do profissional"
          placeholder="Nome, ID ou e-mail"
          className="h-10"
        />
        <Button type="submit" variant="outline" size="icon" className="size-10 shrink-0" aria-label="Buscar">
          <Search className="size-4" aria-hidden />
        </Button>
      </div>
      <select
        name="periodo"
        aria-label="Período"
        className={`${CAMPO} col-span-2 sm:col-span-1`}
        defaultValue={filtros.periodo}
        onChange={(evento) => aplicar(evento.currentTarget.form!)}
      >
        {Object.entries(PERIODOS).map(([valor, { rotulo }]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </select>
      <select
        name="canal"
        aria-label="Canal"
        className={CAMPO}
        defaultValue={filtros.canal ?? ''}
        onChange={(evento) => aplicar(evento.currentTarget.form!)}
      >
        <option value="">Todos os canais</option>
        {Object.entries(ROTULO_CANAL).map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </select>
      <select
        name="status"
        aria-label="Status"
        className={CAMPO}
        defaultValue={filtros.status ?? ''}
        onChange={(evento) => aplicar(evento.currentTarget.form!)}
      >
        <option value="">Todos os status</option>
        {SITUACOES_NOTIFICACAO.map((status) => (
          <option key={status} value={status}>
            {ROTULO_SITUACAO[status].um}
          </option>
        ))}
      </select>
    </form>
  )
}
