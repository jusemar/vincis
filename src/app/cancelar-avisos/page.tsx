import type { Metadata } from 'next'
import { CancelarAvisosPage } from '@/features/notificacoes/components/CancelarAvisosPage'

export const metadata: Metadata = {
  title: 'Cancelar avisos',
  robots: { index: false, follow: false },
  // O token está no endereço: não pode seguir para outro site.
  referrer: 'no-referrer',
}

export default async function CancelarAvisosRoute({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const { token } = await searchParams
  return <CancelarAvisosPage token={Array.isArray(token) ? token[0] : token} />
}
