import type { NextRequest } from 'next/server'
import { guardarCopia } from '@/features/emissor-fiscal/lib/cofre'

/** Recebe a cópia diária do cofre, já cifrada por ele. */
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  return guardarCopia(request)
}
