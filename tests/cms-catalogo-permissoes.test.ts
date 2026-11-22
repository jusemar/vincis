import { beforeEach, describe, expect, it, vi } from 'vitest'
const { transacao, autorizar } = vi.hoisted(() => ({ transacao: vi.fn(), autorizar: vi.fn() }))
vi.mock('@/db/connection', () => ({ db: { transaction: transacao } }))
vi.mock('@/features/cms/integracao/autorizacao', () => ({ exigirAdministradorCms: autorizar }))
vi.mock('@/features/cms/integracao/auditoria', () => ({ ACOES_CMS: {}, registrarEventoCms: vi.fn() }))
vi.mock('@/features/cms/lib/revalidacao', () => ({ revalidarCms: vi.fn() }))
import { criarPaginaCms, editarPaginaCms, publicarPaginaCms, despublicarPaginaCms, arquivarPaginaCms } from '../src/features/cms/actions/paginas'
import { cadastrarConteudosIniciaisCms } from '../src/features/cms/actions/catalogo-inicial'
import { schemasCms } from '../src/features/cms/integracao/schemas'
import { CONTEUDOS_INICIAIS } from '../src/features/servicos/constants/conteudos-iniciais'
describe('Gestão do catálogo no servidor', () => {
 beforeEach(() => { autorizar.mockResolvedValue(null); transacao.mockClear() })
 it('recusa todas as mutações antes de qualquer transação sem autorização do Gestor', async () => {
  for (const acao of [criarPaginaCms, editarPaginaCms, publicarPaginaCms, despublicarPaginaCms, arquivarPaginaCms]) {
   expect((await acao({})).sucesso).toBe(false)
  }
  expect((await cadastrarConteudosIniciaisCms()).sucesso).toBe(false)
  expect(transacao).not.toHaveBeenCalled()
 })
 it('normaliza título e endereço e recusa tipo incompatível ou conteúdo ausente', () => {
  const item = CONTEUDOS_INICIAIS[0]
  const entrada = { titulo: 'Novo título', slug: 'servico-novo-titulo', conteudo: { type: 'doc', content: [], attrs: { catalogo: item } } }
  const dados = schemasCms.criarPagina.parse(entrada)
  expect(dados.conteudo.attrs?.catalogo).toMatchObject({ titulo: 'Novo título', slug: 'servico-novo-titulo' })
  expect(schemasCms.criarPagina.safeParse({ ...entrada, titulo: 'a'.repeat(161) }).success).toBe(false)
  expect(schemasCms.criarPagina.safeParse({ ...entrada, slug: 'diferencial-outro' }).success).toBe(false)
  expect(schemasCms.criarPagina.safeParse({ ...entrada, conteudo: { type: 'doc', content: [] } }).success).toBe(false)
 })
})
