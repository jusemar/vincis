'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cadastrarAtendimentoInicialCms } from '../../actions/atendimento-inicial'
import { chamarAcaoCms } from '../../lib/chamar-acao'
export function BotaoInicializarAtendimentoCms() {
  const [pendente, iniciar] = useTransition()
  const router = useRouter()
  return <Button variant="outline" disabled={pendente} onClick={()=>iniciar(async()=>{
    const resultado = await chamarAcaoCms(cadastrarAtendimentoInicialCms)
    if (!resultado.sucesso) { toast.error(resultado.mensagem); return }
    toast.success(resultado.mensagem); router.refresh()
  })}>{pendente ? 'Cadastrando…' : 'Cadastrar FAQ e contato iniciais'}</Button>
}
