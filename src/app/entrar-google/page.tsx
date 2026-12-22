import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { previaGoogle } from '@/features/usuarios/components/google/previa'
import { EntrarComGooglePage } from '@/features/usuarios/components/google/EntrarComGooglePage'
import { nomeCookiePendencia } from '@/features/usuarios/lib/google/cookies'
import { lerPendencia } from '@/features/usuarios/lib/google/pendencias'
import { destinoMinhaConta } from '@/features/usuarios/lib/destino-minha-conta'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { lerTipoConta } from '@/features/usuarios/schemas/google'
import { obterDestinoAposLogin } from '@/features/usuarios/queries/obter-destino-apos-login'
import { configuracaoGoogle } from '@/integracoes/google/configuracao'

export const metadata: Metadata = {
  title: 'Entrar com Google | Vincis',
  robots: { index: false, follow: false },
}

// Depende de cookie e do interruptor do ambiente. Sem isto, um build feito com o
// Google desligado fixaria o redirecionamento e ligar depois não teria efeito.
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ previa?: string | string[]; tipo?: string | string[] }> }

export default async function EntrarGoogleRoute({ searchParams }: Props) {
  const { previa: nomePrevia, tipo } = await searchParams
  const tipoInicial = lerTipoConta(tipo)
  // Revisão visual com dados fictícios. Não existe fora de `next dev`.
  if (process.env.NODE_ENV === 'development') {
    const previa = previaGoogle(nomePrevia)
    if (previa) return <EntrarComGooglePage key={`${previa.telaInicial}-${previa.etapaInicial}`} {...previa} tipoInicial={tipoInicial} />
  }
  const google = configuracaoGoogle()
  if (!google) redirect('/?entrar=1')
  const sessao = await obterSessaoServidor()
  const token = (await cookies()).get(nomeCookiePendencia(google))?.value
  if (sessao) {
    // Conectado, só há o que fazer aqui com um pedido feito em "Minha conta".
    const destino = await obterDestinoAposLogin(sessao.id)
    const pendencia = await lerPendencia(token, sessao.id)
    if (!pendencia) redirect(destino)
    return <EntrarComGooglePage pendencia={pendencia} minhaConta={destinoMinhaConta(destino)} />
  }
  return <EntrarComGooglePage pendencia={await lerPendencia(token)} tipoInicial={tipoInicial} />
}
