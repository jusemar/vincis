import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AbrirOportunidadePage } from '@/features/oportunidades/components/prestador/AbrirOportunidadePage'
import { lerIdDaOportunidade } from '@/features/oportunidades/constants/rotas'

export const metadata: Metadata = {
  title: 'Oportunidade',
  robots: { index: false, follow: false },
}

export default async function OportunidadeRoute({ params }: { params: Promise<{ oportunidadeId: string }> }) {
  const id = lerIdDaOportunidade((await params).oportunidadeId)
  if (!id) notFound()
  return <AbrirOportunidadePage oportunidadeId={id} />
}
