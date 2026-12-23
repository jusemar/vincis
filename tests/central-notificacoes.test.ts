import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { notificacaoEnvios, oportunidades, perfisProfissionais, usuarios } from '@/db/schema'
import NotificacoesRoute from '@/app/admin/(gestao)/notificacoes/page'
import { listarNotificacoesDaCentral } from '@/features/notificacoes/queries/central-notificacoes'
import { FiltrosNotificacoesSchema } from '@/features/notificacoes/schemas/central'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { entrarComo, sairDaSessao } from './setup/sessao'

vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`redirect:${destino}`)
  },
  useRouter: () => ({ push: () => undefined }),
}))

const SUFIXO = '@central-notificacoes.teste'
let contas: Record<'gestor' | 'cliente' | 'contador' | 'assistente', ContaDeTeste>
let oportunidadeId: string

const listar = (filtros: Record<string, unknown> = {}, agora?: Date) =>
  listarNotificacoesDaCentral(FiltrosNotificacoesSchema.parse(filtros), agora)

/** Um envio com o estado pedido; nada passa pelo provedor. */
async function envio(dados: Partial<typeof notificacaoEnvios.$inferInsert> = {}) {
  const [linha] = await db
    .insert(notificacaoEnvios)
    .values({
      destinatarioId: contas.contador.id,
      evento: 'nova_oportunidade',
      canal: 'email',
      recursoId: crypto.randomUUID(),
      createdAt: new Date(),
      ...dados,
    })
    .returning({ id: notificacaoEnvios.id })
  return linha.id
}

beforeAll(async () => {
  contas = await criarContas(
    SUFIXO,
    {
      gestor: { perfil: 'gestor_vincis' },
      cliente: { perfil: 'cliente' },
      contador: { perfil: 'profissional', prestador: 'profissional' },
      assistente: { perfil: 'colaborador', prestador: 'colaborador' },
    },
    '119471',
  )
  await db.update(usuarios).set({ nome: 'Ana 100% Contábil' }).where(eq(usuarios.id, contas.assistente.id))
  const [linha] = await db
    .insert(oportunidades)
    .values({
      clienteUsuarioId: contas.cliente.id,
      categoria: 'contabilidade',
      especialidades: ['Simples Nacional'],
      titulo: 'Relato reservado',
      descricao: 'Relato reservado do cliente com detalhes.',
      abrangencia: 'SP',
      expiraEm: new Date(Date.now() + 86_400_000),
    })
    .returning({ id: oportunidades.id })
  oportunidadeId = linha.id
})
beforeEach(async () => {
  vi.stubEnv('NOTIFICACOES_EMAIL_MODO', '')
  vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ENDERECO', 'acompanha@exemplo.com')
  vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ATIVA', 'true')
  vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_DIARIO', '')
  vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_MENSAL', '')
  await db.delete(notificacaoEnvios)
})
afterAll(async () => {
  vi.unstubAllEnvs()
  sairDaSessao()
  await db.delete(notificacaoEnvios)
  await db.delete(oportunidades).where(eq(oportunidades.id, oportunidadeId))
  await limparContas(SUFIXO)
})

it('só o Gestor abre a página; os demais e o visitante são desviados', async () => {
  const abrir = () => NotificacoesRoute({ searchParams: Promise.resolve({}) })
  for (const chave of ['cliente', 'contador', 'assistente'] as const) {
    entrarComo(contas[chave].token)
    await expect(abrir(), chave).rejects.toThrow('redirect:/admin')
  }
  sairDaSessao()
  await expect(abrir()).rejects.toThrow('redirect:/admin')
  entrarComo(contas.gestor.token)
  await expect(abrir()).resolves.toBeTruthy()
})

it('cada estado cai num indicador só, e aceito nunca vira entregue', async () => {
  const casos = [
    [{ status: 'pendente' }, 'pendente', null],
    [{ status: 'enviando' }, 'pendente', null],
    [{ status: 'pendente', motivo: 'provedor_indisponivel' }, 'pendente', 'Provedor indisponível'],
    [{ status: 'enviado' }, 'enviado', null],
    [{ status: 'enviado', entrega: 'entregue' }, 'entregue', null],
    [{ status: 'enviado', entrega: 'atrasada' }, 'atrasado', 'O servidor de destino ainda não aceitou'],
    [{ status: 'enviado', entrega: 'devolvida' }, 'falha', 'Devolvido pelo servidor de destino'],
    [{ status: 'enviado', entrega: 'falhou' }, 'falha', 'O provedor não conseguiu entregar'],
    [{ status: 'enviado', entrega: 'reclamada' }, 'falha', 'Denunciado como spam pelo destinatário'],
    [{ status: 'falhou', motivo: 'recusado' }, 'falha', 'Provedor recusou a mensagem'],
    [{ status: 'cancelado', motivo: 'oportunidade_indisponivel' }, 'cancelado', 'Oportunidade encerrada antes do envio'],
  ] as const
  const esperado = new Map<string, readonly [string, string | null]>()
  for (const [dados, situacao, detalhe] of casos) esperado.set(await envio(dados), [situacao, detalhe])

  const { notificacoes, resumo, totalGeral } = await listar()
  expect(new Map(notificacoes.map((n) => [n.id, [n.situacao, n.detalhe]]))).toEqual(esperado)
  expect(resumo).toEqual({ pendente: 3, enviado: 1, entregue: 1, atrasado: 1, falha: 4, cancelado: 1 })
  expect(totalGeral).toBe(casos.length)
})

it('filtra por status, período, canal e nome, com os indicadores do recorte', async () => {
  const agora = new Date('2026-12-23T15:00:00Z')
  await envio({ createdAt: agora, status: 'enviado' })
  // 23h30 do dia 22 em Brasília, já dia 23 em UTC: não é "hoje".
  await envio({ createdAt: new Date('2026-12-23T02:30:00Z') })
  await envio({ createdAt: new Date('2026-10-01T12:00:00Z'), destinatarioId: contas.assistente.id })

  const total = async (filtros: Record<string, unknown>) => (await listar(filtros, agora)).total
  expect(await total({ periodo: 'hoje' })).toBe(1)
  expect(await total({ periodo: '7d' })).toBe(2)
  expect(await total({ periodo: 'todos' })).toBe(3)
  expect(await total({ periodo: 'todos', canal: 'email' })).toBe(3)
  expect(await total({ periodo: 'todos', busca: 'ana 100%' })).toBe(1)
  expect(await total({ periodo: 'todos', busca: '%' })).toBe(1)
  expect(await total({ periodo: 'todos', busca: 'ninguém' })).toBe(0)

  const porStatus = await listar({ periodo: 'todos', status: 'pendente' }, agora)
  expect(porStatus.notificacoes).toHaveLength(2)
  // Os indicadores são o próprio filtro: continuam mostrando os demais.
  expect(porStatus.resumo.enviado).toBe(1)
  expect(porStatus.totalGeral).toBe(3)
})

it('mostra o ID público e o endereço usado, mesmo que o cadastro mude depois, e busca por eles', async () => {
  const [{ codigo }] = await db
    .select({ codigo: perfisProfissionais.codigoPublico })
    .from(perfisProfissionais)
    .where(eq(perfisProfissionais.usuarioId, contas.contador.id))
  const usado = await envio({ status: 'enviado', destino: 'antigo_endereco@exemplo.com' })
  const pendente = await envio()
  const doOutro = await envio({ destinatarioId: contas.assistente.id })

  const { notificacoes } = await listar()
  const porId = new Map(notificacoes.map((n) => [n.id, n]))
  expect(porId.get(usado)).toMatchObject({
    profissionalId: codigo,
    destino: 'antigo_endereco@exemplo.com',
    destinoUsado: true,
  })
  // Nada saiu ainda: é o contato do cadastro, e a tela diz isso.
  expect(porId.get(pendente)).toMatchObject({ destino: `contador${SUFIXO}`, destinoUsado: false })

  const achar = async (busca: string) => {
    const { notificacoes: achadas, total } = await listar({ busca })
    expect(total).toBe(achadas.length)
    return achadas.map((n) => n.id).sort()
  }
  expect(await achar(codigo!.toLowerCase())).toEqual([usado, pendente].sort())
  expect(await achar('ANTIGO_endereco@')).toEqual([usado])
  expect(await achar(`assistente${SUFIXO}`)).toEqual([doOutro])
  // O `_` é literal, não curinga.
  expect(await achar('antigo-endereco')).toEqual([])
})

it('pagina sem repetir nem perder, e parâmetro inválido volta ao padrão', async () => {
  await Promise.all(Array.from({ length: 23 }, () => envio()))
  const [um, dois, alem] = await Promise.all([listar(), listar({ pagina: '2' }), listar({ pagina: '99' })])
  expect([um.notificacoes.length, dois.notificacoes.length, um.ultimaPagina]).toEqual([20, 3, 2])
  expect(new Set([...um.notificacoes, ...dois.notificacoes].map((n) => n.id)).size).toBe(23)
  expect(alem.pagina).toBe(2)
  expect(
    FiltrosNotificacoesSchema.parse({ periodo: "' or 1=1", canal: 'whatsapp', status: ['x'], pagina: '-3' }),
  ).toEqual({ periodo: '30d', canal: null, status: null, busca: '', pagina: 1 })
})

it('cota: 50 mensagens são 25 profissionais, e cada cópia consome', async () => {
  const cota = async () => (await listar()).cota
  expect(await cota()).toMatchObject({ enviosDisponiveis: 25, dia: { usado: 0, limite: 50 }, mes: { limite: 1500 } })

  const agora = new Date()
  for (let i = 0; i < 3; i += 1) await envio({ status: 'enviado', mensagens: 2, ultimaTentativaEm: agora })
  // Descartado antes do envio não consome.
  await envio({ status: 'cancelado', mensagens: 2, ultimaTentativaEm: agora })
  expect(await cota()).toMatchObject({ enviosDisponiveis: 22, dia: { usado: 6 }, mes: { usado: 6 } })

  vi.stubEnv('NOTIFICACOES_EMAIL_COPIA_ATIVA', 'false')
  expect(await cota()).toMatchObject({
    enviosDisponiveis: 44,
    porEnvio: 1,
    copiaOculta: { ativa: false, endereco: 'acompanha@exemplo.com' },
  })

  vi.stubEnv('NOTIFICACOES_EMAIL_LIMITE_MENSAL', '6')
  await envio()
  const cheia = await listar({ status: 'pendente' })
  expect(cheia.cota.enviosDisponiveis).toBe(0)
  expect(cheia.notificacoes[0].detalhe).toBe('Aguardando disponibilidade de cota')
})

it('mostra o serviço, e nada do cliente, do contato ou do cancelamento', async () => {
  await envio({ recursoId: oportunidadeId, provedorId: 'msg-segredo' })
  const { notificacoes } = await listar()
  expect(Object.keys(notificacoes[0]).sort()).toEqual(
    ['canal', 'criadaEm', 'destino', 'destinoUsado', 'detalhe', 'id', 'profissional', 'profissionalId', 'servico', 'situacao'],
  )
  expect(notificacoes[0].servico).toBe('Simples Nacional')
  const tudo = JSON.stringify(notificacoes)
  for (const reservado of ['Relato', 'cliente', 'msg-segredo', 'token']) expect(tudo).not.toContain(reservado)
})
