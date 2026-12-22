import { afterAll, vi } from 'vitest'
import { conexaoPostgres } from '@/db/connection'
import { COOKIE_SESSAO } from '@/features/usuarios/constants/sessao'
import { cookieDeTeste, tokenDaSessao } from './sessao'

// Encerra o pool ao fim de cada arquivo: sem isto, conexões ociosas seguem
// abertas quando o container do banco é derrubado, e o encerramento da suíte
// fica poluído por ECONNRESET que nada tem a ver com os testes.
afterAll(async () => {
  await conexaoPostgres.end({ timeout: 5 })
})

/**
 * Único ponto simulado da suíte: o transporte do cookie de sessão e a
 * revalidação de cache do Next, que não existem fora de uma requisição HTTP.
 *
 * O token entregue aqui é real e está gravado em `sessoes_usuario`, de modo que
 * `obterSessaoServidor` executa a consulta verdadeira. Nenhuma regra de
 * autorização é substituída por mock.
 */
vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ host: 'localhost:5173', origin: 'http://localhost:5173' })),
  cookies: async () => ({
    get: (nome: string) => {
      // `tokenDaSessao` prefere o contexto assíncrono da chamada — é o que
      // permite dois Clientes diferentes disputarem o mesmo horário ao mesmo
      // tempo sem um sobrescrever o cookie do outro.
      const token = tokenDaSessao()
      if (nome === COOKIE_SESSAO) {
        return token ? { name: nome, value: token } : undefined
      }
      // Demais cookies — o identificador do visitante, hoje. Vazio por padrão.
      const valor = cookieDeTeste(nome)
      return valor ? { name: nome, value: valor } : undefined
    },
    set: () => undefined,
    delete: () => undefined,
  }),
}))

// `vi.fn()` (que devolve `undefined`) para que um teste possa conferir quais
// etiquetas uma action invalidou. `unstable_cache` vira a própria função: a
// suíte testa a consulta, não o cache do Next.
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(funcao: T) => funcao,
}))

/**
 * A Efí da suíte (`efi-de-teste.ts`): só o transporte do Pix é trocado. txid,
 * conversão de valores e todo o núcleo de cobrança continuam os reais.
 */
vi.mock('@/integracoes/efi/pix', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/integracoes/efi/pix')>()
  const { efiDeTeste } = await import('./efi-de-teste')
  return {
    ...real,
    criarCobrancaPixImediata: efiDeTeste.criarCobrancaPixImediata,
    consultarCobrancaPix: efiDeTeste.consultarCobrancaPix,
  }
})
