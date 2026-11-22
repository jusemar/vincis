'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cadastrarConteudosIniciaisCms } from '../../actions/catalogo-inicial'
import { chamarAcaoCms } from '../../lib/chamar-acao'
export function BotaoInicializarCatalogoCms() {
  const [pendente, iniciar] = useTransition()
  const router = useRouter()
  return <Button variant="outline" disabled={pendente} onClick={() => iniciar(async () => {
    const resultado = await chamarAcaoCms(cadastrarConteudosIniciaisCms)
    if (!resultado.sucesso) { toast.error(resultado.mensagem); return }
    toast.success(resultado.mensagem)
    router.refresh()
  })}>{pendente ? 'Cadastrando…' : 'Cadastrar os 12 conteúdos iniciais'}</Button>
}
