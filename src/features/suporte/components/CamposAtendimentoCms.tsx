'use client'
import type { NoConteudo } from '@/features/cms/nucleo/conteudo/schema'
import { LINKS_FAQ, type ConteudoAtendimento } from '../schemas/conteudo-publico'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
/** Campos do documento controlado pelo react-hook-form existente no CMS. */
export function CamposAtendimentoCms({ valor, alterar, desabilitado }: { valor: NoConteudo; alterar: (v: NoConteudo)=>void; desabilitado: boolean }) {
  const item = valor.attrs?.atendimento as ConteudoAtendimento | undefined
  if (!item) return null
  const salvar=(atendimento:ConteudoAtendimento)=>alterar({...valor, attrs:{atendimento}})
  return <fieldset disabled={desabilitado} className="space-y-4 rounded-xl border border-border bg-card p-5"><legend className="px-2 font-semibold">{item.tipo==='faq'?'Pergunta frequente':'Bloco de contato Vincis'}</legend>
    <p className="text-sm text-muted-foreground">{item.tipo==='faq'?'Preencha a pergunta no campo Título abaixo. Publicar disponibiliza o conteúdo; a opção Home controla sua exibição na página inicial.':'Preencha o título abaixo. O destino do botão permanece o contato oficial existente no Jaaa.'}</p>
    {item.tipo==='faq'?<>
      <div className="space-y-2"><Label htmlFor="faq-resposta">Resposta</Label><Textarea id="faq-resposta" rows={6} value={item.resposta} onChange={e=>salvar({...item,resposta:e.target.value})} maxLength={6000}/></div>
      <div className="space-y-2"><Label htmlFor="faq-ordem">Ordem de exibição</Label><Input id="faq-ordem" type="number" min={0} max={100000} value={item.ordem} onChange={e=>salvar({...item,ordem:Number(e.target.value)})}/><p className="text-xs text-muted-foreground">Números menores aparecem primeiro.</p></div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={item.naHome} onChange={e=>salvar({...item,naHome:e.target.checked})}/>Mostrar na Home</label>
      <div className="space-y-2"><Label htmlFor="faq-link">Link complementar</Label><select id="faq-link" value={item.link??''} onChange={e=>salvar({...item,link:(e.target.value||undefined) as typeof item.link})} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">Sem link complementar</option>{LINKS_FAQ.map(link=><option key={link} value={link}>{({'/profissionais':'Profissionais','/servicos-contabeis':'Serviços contábeis','/como-funciona':'Como funciona','/suporte':'Central de Ajuda'})[link]}</option>)}</select></div>
    </>:<>
      <div className="space-y-2"><Label htmlFor="contato-texto">Texto de apresentação</Label><Textarea id="contato-texto" rows={3} maxLength={1000} value={item.texto} onChange={e=>salvar({...item,texto:e.target.value})}/></div>
      <div className="space-y-2"><Label htmlFor="contato-botao">Texto do botão</Label><Input id="contato-botao" maxLength={80} value={item.botao} onChange={e=>salvar({...item,botao:e.target.value})}/></div>
      <div className="space-y-2"><Label htmlFor="contato-imagem">Imagem ilustrativa</Label><Input id="contato-imagem" value={item.imagem} onChange={e=>salvar({...item,imagem:e.target.value})}/><p className="text-xs text-muted-foreground">Caminho de uma imagem local existente em /images/. Deixe em branco para ocultar a imagem. O destino do atendimento não muda.</p></div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={item.visivel} onChange={e=>salvar({...item,visivel:e.target.checked})}/>Exibir bloco de contato</label>
    </>}
  </fieldset>
}
