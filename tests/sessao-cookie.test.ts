import { GET as sessao } from '@/app/api/auth/sessao/route'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { sessoesUsuario, usuarios } from '@/db/schema'
import { POST as logout } from '@/app/api/auth/logout/route'
import { COOKIE_SESSAO } from '@/features/usuarios/constants/sessao'
import { obterSessaoServidor } from '@/features/usuarios/lib/sessao-servidor'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { comSessao } from './setup/sessao'

const origem = 'http://localhost:5173'
const sufixo = '@cookie.teste'
let contas: Record<'cliente' | 'gestor' | 'expirada' | 'bloqueada' | 'saida' | 'conflito', ContaDeTeste>

beforeAll(async () => {
  contas = await criarContas(sufixo, {
    cliente: { perfil: 'cliente' },
    gestor: { perfil: 'gestor_vincis' },
    expirada: { perfil: 'cliente' },
    bloqueada: { perfil: 'cliente' },
    saida: { perfil: 'cliente' },
    conflito: { perfil: 'cliente' },
  }, '119685')
  await db.update(sessoesUsuario).set({ expiraEm: new Date(0) })
    .where(eq(sessoesUsuario.usuarioId, contas.expirada.id))
  await db.update(usuarios).set({ status: 'bloqueado' }).where(eq(usuarios.id, contas.bloqueada.id))
})

afterAll(() => limparContas(sufixo))

function requisicao(token: string, caminho: string, init?: { method: string; body: string }) {
  const pedido = new NextRequest(origem + caminho, {
    ...init,
    headers: { origin: origem, host: 'localhost:5173', 'content-type': 'application/json' },
  })
  pedido.cookies.set(COOKIE_SESSAO, token)
  return pedido
}

it('o servidor resolve sessões independentes pelo cookie, inclusive em paralelo', async () => {
  const [cliente, gestor] = await Promise.all([
    comSessao(contas.cliente.token, obterSessaoServidor),
    comSessao(contas.gestor.token, obterSessaoServidor),
  ])
  expect(cliente).toMatchObject({ id: contas.cliente.id, ehGestor: false })
  expect(gestor).toMatchObject({ id: contas.gestor.id, ehGestor: true })
})

it('o servidor recusa cookie ausente, desconhecido, vencido e conta bloqueada', async () => {
  for (const token of [null, 'invalido', contas.expirada.token, contas.bloqueada.token]) {
    expect(await comSessao(token, obterSessaoServidor)).toBeNull()
  }
})

it('logout com cookie revoga a sessão no banco e remove o cookie', async () => {
  const { token } = contas.saida
  const resposta = await logout(requisicao(token, '/api/auth/logout', { method: 'POST', body: '{}' }))
  expect(resposta.status).toBe(200)
  expect(resposta.cookies.get(COOKIE_SESSAO)?.value).toBe('')
  expect(await comSessao(token, obterSessaoServidor)).toBeNull()
})

it('restaura sem cache, sem ecoar a credencial nem reemitir cookie em uma leitura', async () => {
  const { token, id } = contas.cliente
  const resposta = await sessao(requisicao(token, '/api/auth/sessao'))
  expect(resposta.headers.get('cache-control')).toContain('no-store')
  expect(resposta.headers.has('set-cookie')).toBe(false)
  const texto = await resposta.text()
  expect(texto.includes(token)).toBe(false)
  expect(JSON.parse(texto).dados.usuario.id).toBe(id)
})

it('credenciais externas ao cookie não selecionam a sessão', async () => {
  const pedido = requisicao(contas.cliente.token, '/api/auth/sessao')
  pedido.nextUrl.searchParams.set('token', contas.gestor.token)
  expect((await (await sessao(pedido)).json()).dados.usuario.id).toBe(contas.cliente.id)
  pedido.cookies.delete(COOKIE_SESSAO)
  expect((await sessao(pedido)).status).toBe(401)
  for (const token of ['invalido', contas.expirada.token, contas.bloqueada.token]) {
    expect([401, 403]).toContain((await sessao(requisicao(token, '/api/auth/sessao'))).status)
  }
})

it('recusa CSRF e revoga somente o cookie apesar do corpo legado', async () => {
  const { token } = contas.conflito
  const opcoes = { method: 'POST', body: JSON.stringify({ tokenSessao: contas.gestor.token }) }
  const caminho = '/api/auth/logout'
  const externo = requisicao(token, caminho, opcoes)
  externo.headers.set('origin', 'http://localhost:5174')
  expect((await logout(externo)).status).toBe(403)
  externo.headers.delete('origin')
  expect((await logout(externo)).status).toBe(403)
  expect((await sessao(requisicao(token, '/api/auth/sessao'))).status).toBe(200)
  expect((await logout(requisicao(token, caminho, opcoes))).status).toBe(200)
  expect((await sessao(requisicao(token, '/api/auth/sessao'))).status).toBe(401)
  expect(await comSessao(contas.gestor.token, obterSessaoServidor)).not.toBeNull()
})
