import type { Metadata } from 'next'
import { PaginaContato } from '@/features/institucional/components/PaginaContato'
import { metadadosDaPaginaInstitucional } from '@/features/seo'

export const metadata: Metadata = metadadosDaPaginaInstitucional('/contato')

export default function ContatoRoute() {
  return <PaginaContato />
}
