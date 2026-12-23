import type { NextRequest } from 'next/server'
import { entregarMetade } from '@/features/emissor-fiscal/lib/cofre'

/** Chamada só pelo cofre dos certificados, ao iniciar. Sem sessão: a autoria é a assinatura do pedido. */
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  return entregarMetade(request)
}
