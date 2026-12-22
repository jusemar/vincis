import type { EstadoPendencia } from '../../lib/google/pendencias'
import type { TelaGoogle } from './EntrarComGooglePage'

/**
 * Dados fictícios para revisar as telas em `next dev` com o Google desligado:
 * `/entrar-google?previa=<tela>`. Não lê banco nem cookie, e as actions
 * continuam recusando tudo enquanto a integração estiver desativada.
 */
const base: EstadoPendencia = {
  email: 'maria.exemplo@gmail.com',
  nome: 'Maria Exemplo',
  situacao: 'nova',
  canais: [
    { canal: 'sms', destino: '(31) •••••-0000' },
    { canal: 'email', destino: 'ma•••@gmail.com' },
  ],
}
const TELAS: Record<string, { telaInicial: TelaGoogle; etapaInicial?: 'codigo' }> = {
  nova: { telaInicial: 'nova' },
  vincular: { telaInicial: 'vincular' },
  codigo: { telaInicial: 'vincular', etapaInicial: 'codigo' },
  manual: { telaInicial: 'manual' },
  'sem-canal': { telaInicial: 'sem_canal' },
  indisponivel: { telaInicial: 'indisponivel' },
  'confirmar-email': { telaInicial: 'confirmar_email' },
  expirada: { telaInicial: 'expirada' },
}

export function previaGoogle(nome: string | string[] | undefined) {
  if (typeof nome !== 'string' || !Object.hasOwn(TELAS, nome)) return null
  return { pendencia: base, ...TELAS[nome] }
}
