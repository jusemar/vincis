import { randomBytes } from 'node:crypto'
import { NextRequest } from 'next/server'
import { expect, it, vi } from 'vitest'
import { GET as acesso } from '@/app/emitir-nota-fiscal/acesso/route'
import { revogarSessaoFiscalLocal } from '@/app/emitir-nota-fiscal/acesso/ponte-local'
import { POST as logout } from '@/app/api/auth/logout/route'
import { COOKIE_SESSAO } from '@/features/usuarios/constants/sessao'
import { criarContas, limparContas } from './setup/contas-de-teste'

// O armazenamento fiscal local e a chave real ficam fora da suíte.
vi.mock('@/app/emitir-nota-fiscal/acesso/ponte-local', async (original) => ({
  ...(await original<typeof import('@/app/emitir-nota-fiscal/acesso/ponte-local')>()),
  lerChaveFiscalLocal: async () => randomBytes(32),
  revogarSessaoFiscalLocal: vi.fn(),
}))

it('a ponte fiscal aceita a sessão e o logout revoga exatamente o cookie utilizado', async () => {
  const sufixo = '@fiscal-sessao.teste'
  const { conta } = await criarContas(sufixo, { conta: { perfil: 'cliente' } }, '119391')
  const origem = 'http://localhost:5173'
  const headers = { host: 'localhost:5173', origin: origem, cookie: COOKIE_SESSAO + '=' + conta.token }
  vi.stubEnv('NODE_ENV', 'development')
  try {
    const consultar = () => acesso(new NextRequest(origem + '/emitir-nota-fiscal/acesso', { headers }))
    expect((await consultar()).headers.get('location')?.startsWith('http://127.0.0.1:5183/trabalho#')).toBe(
      true,
    )
    const saida = await logout(new NextRequest(origem + '/api/auth/logout', { headers, method: 'POST' }))
    expect(saida.status).toBe(200)
    expect(vi.mocked(revogarSessaoFiscalLocal).mock.calls[0]?.[0] === conta.token).toBe(true)
    expect((await consultar()).headers.get('location')).toContain('acesso=entrar')
  } finally {
    vi.unstubAllEnvs()
    await limparContas(sufixo)
  }
})
