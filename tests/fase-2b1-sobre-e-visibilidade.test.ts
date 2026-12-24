import { readFileSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/connection'
import { perfisProfissionais, servicos, usuarios } from '@/db/schema'
import { CartaoQualidadePerfil } from '@/features/perfis/components/qualidade/CartaoQualidadePerfil'
import { ContadorSobre } from '@/features/perfis/components/qualidade/ContadorSobre'
import { motivosForaDaBusca } from '@/features/perfis/lib/avisos-cadastro'
import { faltamParaSobrePontuar, textoFaltamCaracteres } from '@/features/perfis/lib/caracteres-validos'
import { contarCaracteresValidos } from '@/features/perfis/lib/qualidade-perfil'
import { obterMinhaQualidadePerfil } from '@/features/perfis/queries/minha-qualidade-perfil'
import { obterSituacaoVitrineDoPerfil } from '@/features/perfis/queries/situacao-vitrine'
import { pesquisarProfissionaisReais } from '@/features/profissionais/queries/pesquisar-profissionais'
import { obterIdentidadePublica } from '@/features/servicos/queries/identidade-publica'
import { salvarVitrineProfissional } from '@/features/usuarios/actions/salvar-vitrine-profissional'
import { criarContas, limparContas, type ContaDeTeste } from './setup/contas-de-teste'
import { entrarComo, sairDaSessao } from './setup/sessao'

const TITULO = 'Seu perfil não está visível na busca pública'
/** Texto real da validação: 44 caracteres. */
const CURTO = 'Somente suporte aos clientes e profissionais'
const texto = (n: number) => 'Atendo pequenas empresas. '.repeat(40).slice(0, n).replace(/ $/, 'x')

describe('contador do Sobre mim', () => {
  it.each([
    ['', 80], [CURTO, 36], [texto(79), 1], [texto(80), 0], [texto(81), 0], ['   ', 80], ['a'.repeat(300), 79], [`Atendo${' '.repeat(200)}empresas`, 65],
  ])('%j → faltam %d', (valor, faltam) => expect(faltamParaSobrePontuar(valor)).toBe(faltam))

  it('concorda no singular e no plural', () => {
    expect(textoFaltamCaracteres(1)).toBe('Falta 1 caractere válido')
    expect(textoFaltamCaracteres(36)).toBe('Faltam 36 caracteres válidos')
  })

  it('mostra o mínimo, quanto falta e o limite, sem impedir o salvamento', () => {
    const html = (valor: string) => renderToStaticMarkup(createElement(ContadorSobre, { id: 'c', idMinimo: 'm', valor })).replace(/<[^>]+>/g, '')
    expect(html(CURTO)).toMatch(/mínimo 80 caracteres\s+válidos/)
    expect(html(CURTO)).toContain('Faltam 36 caracteres válidos.')
    expect(html(texto(79))).toContain('Falta 1 caractere válido.')
    expect(html(CURTO)).toContain('44/500 caracteres')
    // Atingido o mínimo, a mensagem some e fica só o contador.
    for (const n of [80, 81, 200]) expect(html(texto(n)).trim()).toBe(`${n}/500 caracteres`)
  })

  it('a mensagem usa a cor de erro do tema e uma versão legível no escuro', () => {
    const html = renderToStaticMarkup(createElement(ContadorSobre, { id: 'c', idMinimo: 'm', valor: CURTO }))
    expect(html).toMatch(/id="m"[^>]*var\(--destructive\)[^>]*dark:text-red-400/)
  })

  it('usa a contagem da nota: a regra não foi copiada para a tela', () => {
    expect(contarCaracteresValidos(CURTO)).toBe(44)
    for (const arquivo of ['components/qualidade/ContadorSobre.tsx', 'components/PerfilProfissionalV2.tsx'])
      expect(readFileSync(`src/features/perfis/${arquivo}`, 'utf8')).not.toMatch(/\b80\b caracteres|\\p\{Cf\}/)
  })
})

describe('com o banco', () => {
  const SUFIXO = '@fase2b1.teste'
  let c: Record<'dono' | 'colab' | 'visitante', ContaDeTeste>
  const vitrine = (sobreTexto: string) => ({
    especialidades: ['IRPF'], certificacoes: [], formacao: 'Ciências Contábeis', instituicaoEnsino: '', anoFormacao: null, areasAtuacao: ['contabil'],
    cidade: 'São Paulo', estado: 'SP', disponivelAtendimento: true, regimesAtendidos: ['simples_nacional'], sobreTitulo: '', sobreTexto,
  })
  const perfil = (id: string, valores: Partial<typeof perfisProfissionais.$inferInsert>) =>
    db.update(perfisProfissionais).set(valores).where(eq(perfisProfissionais.usuarioId, id))
  const conta = (id: string, valores: Partial<typeof usuarios.$inferInsert>) => db.update(usuarios).set(valores).where(eq(usuarios.id, id))
  const nota = async () => (await obterMinhaQualidadePerfil())!.nota
  const naBusca = async (id: string) => (await pesquisarProfissionaisReais({ tipoPrestador: 'publico', porPagina: 30 })).profissionais.some((p) => p.id === id)
  const motivos = async (id: string, ehGestor = false) =>
    motivosForaDaBusca((await obterSituacaoVitrineDoPerfil(id))!, 'aprovado', { usuarioId: id, ehGestor })
  const cartao = async (id: string, ehGestor = false) =>
    renderToStaticMarkup(createElement(CartaoQualidadePerfil, {
      qualidade: (await obterMinhaQualidadePerfil())!, rotas: {}, aoEscolher: () => {}, motivosForaDaBusca: await motivos(id, ehGestor),
    }))

  beforeAll(async () => {
    c = await criarContas(SUFIXO, {
      dono: { perfil: 'profissional', prestador: 'profissional' },
      colab: { perfil: 'colaborador', prestador: 'colaborador' },
      visitante: { perfil: 'cliente' },
    }, '119478')
    await db.insert(servicos).values({ prestadorId: c.dono.id, nome: 'Serviço', descricaoCurta: 'Serviço de teste.', categoria: 'contabil', modeloPreco: 'fixo', valorCentavos: 10_000 })
  }, 60_000)
  beforeEach(async () => {
    entrarComo(c.dono.token)
    await conta(c.dono.id, { identidadePublica: 'pessoal' })
    await perfil(c.dono.id, { ocultoVitrineEm: null, avatarUrl: 'https://imagens.teste/a.webp', numeroRegistro: 'CRC-SP 123456', formacao: 'Ciências Contábeis', especialidades: ['IRPF'], sobreTexto: null })
    await perfil(c.colab.id, { vitrinePublica: false, ocultoVitrineEm: null })
  })
  afterAll(async () => {
    sairDaSessao()
    await limparContas(SUFIXO)
  }, 60_000)

  it('reproduz a validação: 44 caracteres são gravados, a nota fica em 7,8; com 80 vai a 10', async () => {
    expect(await nota()).toBe(7.8)
    for (const curto of ['', CURTO, texto(79)]) {
      expect((await salvarVitrineProfissional(vitrine(curto))).sucesso).toBe(true)
      const [gravado] = await db.select({ t: perfisProfissionais.sobreTexto }).from(perfisProfissionais).where(eq(perfisProfissionais.usuarioId, c.dono.id))
      expect(gravado.t ?? '').toBe(curto)
      expect(await nota()).toBe(7.8)
    }
    // Recusado: nada muda.
    expect((await salvarVitrineProfissional(vitrine('a'.repeat(501)))).sucesso).toBe(false)
    expect(await nota()).toBe(7.8)
    for (const bom of [texto(80), texto(200)]) {
      expect((await salvarVitrineProfissional(vitrine(bom))).sucesso).toBe(true)
      expect(await nota()).toBe(10)
      expect(await nota()).toBe(10)
    }
  })

  it('o aviso existe exatamente quando a busca não mostra o perfil, com o motivo certo', async () => {
    const casos: [Parameters<typeof conta>[1], Parameters<typeof perfil>[1], RegExp | null][] = [
      [{}, {}, null],
      [{ identidadePublica: 'equipe_vincis' }, {}, /identificada como equipe Vincis/],
      [{}, { ocultoVitrineEm: new Date() }, /retirado da busca pela equipe Vincis/],
      [{ identidadePublica: 'equipe_vincis' }, { ocultoVitrineEm: new Date() }, /retirado[\s\S]*identificada/],
      [{}, { avatarUrl: null }, null],
    ]
    for (const [u, p, esperado] of casos) {
      await conta(c.dono.id, { identidadePublica: 'pessoal', ...u })
      await perfil(c.dono.id, { ocultoVitrineEm: null, avatarUrl: 'https://imagens.teste/a.webp', ...p })
      const lista = await motivos(c.dono.id)
      expect(lista.length > 0).toBe(!(await naBusca(c.dono.id)))
      if (esperado) expect(lista.map(({ titulo }) => titulo).join('\n')).toMatch(esperado)
    }
  })

  it('não interfere na nota, aparece recolhido e na nota 10, e some por completo', async () => {
    for (const [sobre, esperada] of [[CURTO, 7.8], [texto(120), 10]] as const) {
      await perfil(c.dono.id, { sobreTexto: sobre })
      await conta(c.dono.id, { identidadePublica: 'pessoal' })
      const semAviso = await cartao(c.dono.id)
      expect(semAviso).not.toContain('busca pública')
      expect(await nota()).toBe(esperada)
      await conta(c.dono.id, { identidadePublica: 'equipe_vincis' })
      expect(await nota()).toBe(esperada)
      const comAviso = await cartao(c.dono.id)
      expect(comAviso).toContain(TITULO)
      expect(comAviso).toContain('href="/suporte"')
      await conta(c.dono.id, { identidadePublica: 'pessoal' })
      // Igual ao de antes, fora os ids gerados.
      expect(await cartao(c.dono.id)).toBe(semAviso)
    }
  })

  it('verificação pendente mantém o botão de verificar o celular', async () => {
    const motivosConta = motivosForaDaBusca(
      { ...(await obterSituacaoVitrineDoPerfil(c.dono.id))!, naVitrine: false, pendencias: [{ chave: 'conta', orientacao: 'Confirme seu e-mail ou celular para ativar a conta.' }] } as never,
      'aprovado', { usuarioId: c.dono.id, ehGestor: false },
    )
    const html = renderToStaticMarkup(createElement(CartaoQualidadePerfil, {
      qualidade: (await obterMinhaQualidadePerfil())!, rotas: {}, aoEscolher: () => {}, motivosForaDaBusca: motivosConta, aoVerificarCelular: () => {},
    }))
    expect(html).toContain('Verificar celular')
  })

  it('só o Gestor recebe o atalho para a Gestão', async () => {
    await conta(c.dono.id, { identidadePublica: 'equipe_vincis' })
    expect((await motivos(c.dono.id, true))[0].acao).toMatchObject({ rota: `/admin/usuarios/${c.dono.id}` })
    expect((await motivos(c.dono.id))[0].acao).toMatchObject({ rota: '/suporte' })
  })

  it('colaborador fora da vitrine por escolha não recebe aviso; retirado pela Gestão recebe', async () => {
    entrarComo(c.colab.token)
    expect(await motivos(c.colab.id)).toEqual([])
    await perfil(c.colab.id, { vitrinePublica: true })
    expect(await motivos(c.colab.id)).toEqual([])
    await perfil(c.colab.id, { ocultoVitrineEm: new Date() })
    expect((await motivos(c.colab.id)).map(({ chave }) => chave)).toEqual(['liberacao_gestao'])
  })

  it('nota e motivos não saem para visitante, cliente nem consultas públicas', async () => {
    await conta(c.dono.id, { identidadePublica: 'equipe_vincis' })
    for (const token of [null, c.visitante.token]) {
      if (token) entrarComo(token)
      else sairDaSessao()
      expect(await obterMinhaQualidadePerfil()).toBeNull()
      const publico = JSON.stringify([await obterIdentidadePublica(c.dono.id), await pesquisarProfissionaisReais({ tipoPrestador: 'publico', porPagina: 30 })])
      expect(publico).not.toMatch(/pendencias|exigeAcaoDoDono|identificada como equipe|pontosRestantes/)
    }
  })
})
