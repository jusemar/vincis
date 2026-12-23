import { exigirGestorDaPlataforma } from '@/features/admin/lib/exigir-gestor'
import { CentralNotificacoes } from '@/features/notificacoes/components/admin/CentralNotificacoes'
import { listarNotificacoesDaCentral } from '@/features/notificacoes/queries/central-notificacoes'
import { FiltrosNotificacoesSchema } from '@/features/notificacoes/schemas/central'

/** Central de Notificações — somente Gestor da Vincis, somente leitura. */
export const dynamic = 'force-dynamic'

export default async function NotificacoesRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await exigirGestorDaPlataforma()
  const filtros = FiltrosNotificacoesSchema.parse(await searchParams)
  return <CentralNotificacoes filtros={filtros} {...await listarNotificacoesDaCentral(filtros)} />
}
