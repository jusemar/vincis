import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { perfisProfissionais, usuarios } from '@/db/schema'
import { obterSituacaoVitrineDoPerfil } from '@/features/perfis/queries/situacao-vitrine'
import { avaliarSituacaoVitrine } from '@/features/profissionais/lib/situacao-vitrine'
import { pesquisarProfissionaisReais } from '@/features/profissionais/queries/pesquisar-profissionais'
import { salvarAvatarProfissional } from '@/features/perfis/actions/salvar-avatar-profissional'
import { obterMeuPerfilColaborador, salvarPerfilColaborador } from '@/features/usuarios/actions/salvar-perfil-colaborador'
import { listarUsuariosGestaoQuery } from '@/features/usuarios/queries/listar-usuarios-gestao'
import { obterPerfilProfissionalGestao } from '@/features/usuarios/queries/obter-perfil-profissional-gestao'
import { iniciais } from '@/lib/iniciais'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { comSessao } from './setup/sessao'

vi.mock('@/features/usuarios/lib/avatar-profissional', () => ({
  enviarAvatarPublico: async () => ({ url: 'https://imagens.teste/avatar.webp' }),
  removerAvatarPublico: async () => undefined,
}))

/**
 * A situação explicada ao dono e à Gestão tem de dizer exatamente o que a
 * busca pública faz: "publicado" para quem não aparece é o defeito que esta
 * tela veio corrigir.
 */
const SUFIXO = '@situacao-vitrine.teste'
const FOTO = 'https://imagens.teste/foto.webp'
let contas: Record<'cobaia' | 'colaboradora' | 'semCadastro' | 'cliente' | 'gestor', ContaDeTeste>

const chaves = (situacao: { pendencias: { chave: string }[] } | null) => situacao?.pendencias.map(({ chave }) => chave)

async function naBusca(nome: string) {
  return (await pesquisarProfissionaisReais({ tipoPrestador: 'publico', busca: nome })).total === 1
}

async function naGestao(nome: string) {
  const { usuarios: lista } = await listarUsuariosGestaoQuery(contas.gestor.id, {
    busca: `${nome}${SUFIXO}`, perfil: 'todos', profissao: 'todos', modalidade: 'todos', status: 'todos',
    statusProfissional: 'todos', emailVerificado: 'todos', verificacao: 'todos', empresa: '', pagina: 1, porPagina: 10,
  })
  return lista[0]
}

beforeAll(async () => {
  contas = await criarContas(SUFIXO, {
    cobaia: { perfil: 'profissional', prestador: 'profissional' },
    colaboradora: { perfil: 'colaborador', prestador: 'colaborador' },
    semCadastro: { perfil: 'profissional' },
    cliente: { perfil: 'cliente' },
    gestor: { perfil: 'gestor_vincis' },
  }, '119481')
  // Mesmas condições encontradas em produção: tudo certo, menos a foto.
  await db.update(perfisProfissionais)
    .set({ tipoProfissional: 'colaborador', vitrinePublica: true })
    .where(eq(perfisProfissionais.usuarioId, contas.colaboradora.id))
}, 120_000)

afterAll(() => limparContas(SUFIXO))

describe('a explicação concorda com a busca pública', () => {
  it('em todas as combinações de critérios', async () => {
    const divergencias: unknown[] = []
    let publicados = 0
    for (const statusConta of ['ativo', 'bloqueado'] as const)
      for (const [emailVerificado, whatsappVerificado] of [[true, false], [false, true], [false, false]])
        for (const identidadePublica of ['pessoal', 'equipe_vincis'] as const) {
          await db.update(usuarios).set({ status: statusConta, emailVerificado, whatsappVerificado, identidadePublica })
            .where(eq(usuarios.id, contas.cobaia.id))
          for (const [tipoPrestador, statusAnalise] of [['profissional', 'aprovado'], ['profissional', 'aguardando_analise'], ['colaborador', 'ativo'], ['colaborador', 'aprovado']])
            for (const vitrinePublica of [true, false])
              for (const [avatarUrl, fotoDestaqueUrl] of [[null, null], [FOTO, null], [null, FOTO], ['http://sem-https.teste/a.png', '  ']])
                for (const ocultoVitrineEm of [null, new Date()]) {
                  const perfil = { tipoPrestador, statusAnalise, vitrinePublica, avatarUrl, fotoDestaqueUrl, ocultoVitrineEm }
                  await db.update(perfisProfissionais).set(perfil).where(eq(perfisProfissionais.usuarioId, contas.cobaia.id))
                  const dados = { statusConta, emailVerificado, whatsappVerificado, identidadePublica, perfil }
                  const { naVitrine } = avaliarSituacaoVitrine(dados)
                  if (naVitrine) publicados += 1
                  if (naVitrine !== (await naBusca('Teste cobaia'))) divergencias.push(dados)
                }
        }
    expect(divergencias).toEqual([])
    expect(publicados).toBeGreaterThan(0)
  }, 120_000)
})

describe('colaboradora com tudo certo, menos a foto', () => {
  it('é publicada com as iniciais; a foto é sugestão, nunca pendência', async () => {
    const antes = await obterSituacaoVitrineDoPerfil(contas.colaboradora.id)
    expect(antes).toMatchObject({ naVitrine: true, semFoto: true, exigeAcaoDoDono: false, pendencias: [] })
    expect(await naBusca('Teste colaboradora')).toBe(true)
    expect((await naGestao('colaboradora')).vitrine).toEqual({ naVitrine: true, motivos: [] })

    const formulario = new FormData()
    formulario.set('avatar', new File(['x'], 'foto.webp', { type: 'image/webp' }))
    const envio = await comSessao(contas.colaboradora.token, () => salvarAvatarProfissional(formulario))
    expect(envio.sucesso).toBe(true)
    expect(await obterSituacaoVitrineDoPerfil(contas.colaboradora.id)).toMatchObject({ naVitrine: true, semFoto: false })
    expect(await naBusca('Teste colaboradora')).toBe(true)
  })

  it('reabrir e salvar o perfil preserva a opção de vitrine e a foto', async () => {
    const lido = await comSessao(contas.colaboradora.token, () => obterMeuPerfilColaborador())
    expect(lido?.vitrinePublica).toBe(true)
    const salvo = await comSessao(contas.colaboradora.token, () => salvarPerfilColaborador({
      nomeAtuacao: lido!.nomeAtuacao, areasAtuacao: 'Departamento fiscal', apresentacao: lido!.apresentacao,
      cidade: lido!.cidade, estado: lido!.estado, tempoExperiencia: 3, vitrinePublica: lido!.vitrinePublica,
      telefoneContato: lido!.telefoneContato, emailProfissional: 'colaboradora@exemplo.com',
    }))
    expect(salvo).toMatchObject({ sucesso: true })
    expect((await obterSituacaoVitrineDoPerfil(contas.colaboradora.id))?.naVitrine).toBe(true)
  })

  it('quem desativa a exibição sai da busca sem ser cobrado por um aviso', async () => {
    await db.update(perfisProfissionais).set({ vitrinePublica: false }).where(eq(perfisProfissionais.usuarioId, contas.colaboradora.id))
    const situacao = await obterSituacaoVitrineDoPerfil(contas.colaboradora.id)
    expect(situacao).toMatchObject({ naVitrine: false, foraPorEscolha: true, exigeAcaoDoDono: false })
    expect(chaves(situacao)).toEqual(['opcao_vitrine'])
  })
})

describe('iniciais do avatar', () => {
  it.each([
    ['Aline Quirino', 'AQ'], ['Dra. Ana Carolina da Silva', 'AS'], ['isaque', 'IS'],
    ['Silva & Associados', 'SA'], ['Érica Araújo', 'ÉA'], ['  ', ''],
  ])('%s → %s', (nome, esperado) => expect(iniciais(nome)).toBe(esperado))
})

describe('Gestão', () => {
  it('informa o cadastro que falta e nada para quem não é prestador', async () => {
    expect((await naGestao('semCadastro')).vitrine).toEqual({ naVitrine: false, motivos: ['Cadastro não preenchido'] })
    expect((await naGestao('cliente')).vitrine).toBeNull()
    expect((await naGestao('gestor')).vitrine).toBeNull()
  })

  it('a lista não expõe os campos usados só no cálculo', async () => {
    const linha = await naGestao('colaboradora')
    expect(linha).not.toHaveProperty('cadastroVitrine')
    expect(linha).not.toHaveProperty('identidadePublica')
  })

  it('a ficha usa os mesmos motivos; o dono não recebe o motivo interno', async () => {
    await db.update(perfisProfissionais)
      .set({ vitrinePublica: true, ocultoVitrineEm: new Date(), motivoOcultacaoVitrine: 'motivo-interno-sigiloso' })
      .where(eq(perfisProfissionais.usuarioId, contas.colaboradora.id))
    const ficha = await obterPerfilProfissionalGestao(contas.colaboradora.id)
    expect(chaves(ficha!.vitrine)).toEqual(['liberacao_gestao'])
    expect(JSON.stringify(await obterSituacaoVitrineDoPerfil(contas.colaboradora.id))).not.toContain('motivo-interno-sigiloso')
  })
})
