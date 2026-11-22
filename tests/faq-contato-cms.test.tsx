import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
const { transacao, autorizar } = vi.hoisted(() => ({ transacao: vi.fn(), autorizar: vi.fn() }))
vi.mock('@/db/connection', () => ({ db: { transaction: transacao } }))
vi.mock('@/features/cms/integracao/autorizacao', () => ({ exigirAdministradorCms: autorizar }))
vi.mock('@/features/cms/integracao/auditoria', () => ({ ACOES_CMS: {}, registrarEventoCms: vi.fn() }))
vi.mock('@/features/cms/lib/revalidacao', () => ({ revalidarCms: vi.fn() }))
import { cadastrarAtendimentoInicialCms } from '../src/features/cms/actions/atendimento-inicial'
import { schemasCms } from '../src/features/cms/integracao/schemas'
import { conteudoPaginaSchema } from '../src/features/cms/nucleo/conteudo/schema'
import { blocoContatoSchema, ehBlocoAtendimento } from '../src/features/suporte/schemas/conteudo-publico'
import { ATENDIMENTO_INICIAL } from '../src/features/suporte/constants/atendimento-inicial'
import { PerguntasHome } from '../src/features/suporte/components/PerguntasHome'
describe('FAQ e contato editoriais',()=>{
 beforeEach(()=>{autorizar.mockResolvedValue(null);transacao.mockClear()})
 it('valida os seis conteúdos iniciais no mesmo documento do CMS',()=>{
  for(const item of ATENDIMENTO_INICIAL){
   expect(conteudoPaginaSchema.safeParse({type:'doc',content:[],attrs:{atendimento:item.atendimento}}).success).toBe(true)
   expect(ehBlocoAtendimento(item.slug)).toBe(true)
  }
 })
 it('mantém respostas no HTML de acordeões fechados e escapa conteúdo',()=>{
  const html=renderToStaticMarkup(<PerguntasHome perguntas={[{id:'1',tipo:'faq',pergunta:'Pergunta real',resposta:'Resposta disponível <script>alert(1)</script>',naHome:true,ordem:0}]}/> )
  expect(html).toContain('Resposta disponível &lt;script&gt;')
  expect(html).toContain('<summary')
  expect(html).not.toContain('<details open')
  expect(html).not.toContain('application/ld+json')
 })
 it('recusa alteração de destino e imagens externas ou com travessia de diretórios',()=>{
  const contato=ATENDIMENTO_INICIAL.find(i=>i.atendimento.tipo==='contato')!.atendimento
  expect(blocoContatoSchema.safeParse({...contato,href:'https://outro.example'}).success).toBe(false)
  for(const imagem of ['https://outro.example/foto.png','/images/../segredo.png','javascript:alert(1)']) expect(blocoContatoSchema.safeParse({...contato,imagem}).success).toBe(false)
  expect(blocoContatoSchema.safeParse({...contato,imagem:''}).success).toBe(true)
 })
 it('sincroniza pergunta e título e protege o endereço único do contato',()=>{
  const faq=ATENDIMENTO_INICIAL[0]
  const dados=schemasCms.criarPagina.parse({titulo:'Pergunta editada',slug:faq.slug,conteudo:{type:'doc',content:[],attrs:{atendimento:faq.atendimento}}})
  expect(dados.conteudo.attrs?.atendimento).toMatchObject({pergunta:'Pergunta editada'})
  const contato=ATENDIMENTO_INICIAL.at(-1)!
  expect(schemasCms.criarPagina.safeParse({titulo:contato.titulo,slug:'outro-contato',conteudo:{type:'doc',content:[],attrs:{atendimento:contato.atendimento}}}).success).toBe(false)
 })
 it('bloqueia a inicialização antes de tocar no banco sem autorização do Gestor',async()=>{
  expect((await cadastrarAtendimentoInicialCms()).sucesso).toBe(false)
  expect(transacao).not.toHaveBeenCalled()
 })
})
