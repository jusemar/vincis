'use client'

import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { toast } from 'sonner'
import { Switch } from '@/components/ui/switch'
import { obterAvisosDeOportunidade, salvarAvisosDeOportunidade } from '../actions/avisos-externos'

type Preferencia = NonNullable<Awaited<ReturnType<typeof obterAvisosDeOportunidade>>>

/** "Notificações" em Meu Perfil: ligar e desligar as oportunidades por e-mail. */
export function PreferenciasDeAvisos() {
  const [preferencia, setPreferencia] = useState<Preferencia | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    obterAvisosDeOportunidade().then(setPreferencia, () => undefined)
  }, [])

  if (!preferencia) return null

  async function alterar(ativo: boolean) {
    setSalvando(true)
    try {
      const resposta = await salvarAvisosDeOportunidade({ ativo })
      if (resposta.sucesso) {
        setPreferencia((atual) => atual && { ...atual, ativo })
        toast.success(resposta.mensagem)
      } else toast.error(resposta.mensagem)
    } catch {
      toast.error('Não foi possível salvar. Tente novamente.')
    }
    setSalvando(false)
  }

  return (
    <section aria-labelledby="titulo-avisos" className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-avisos" className="text-sm font-semibold">Notificações</h2>
        <p className="mt-1 text-sm text-muted-foreground">Escolha o que você recebe fora da Vincis.</p>
      </div>
      <div className="flex items-start gap-3 rounded-xl border border-border p-4">
        <Mail className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <label htmlFor="aviso-oportunidades" className="min-w-0 flex-1 cursor-pointer">
          <span className="block text-sm font-semibold">Novas oportunidades por e-mail</span>
          <span className="block break-words text-sm text-muted-foreground">
            {preferencia.emailConfirmado
              ? `Avisamos em ${preferencia.emailConfirmado} quando um cliente publicar uma solicitação na sua área.`
              : 'Confirme um e-mail na sua conta para receber estes avisos.'}
          </span>
        </label>
        <Switch
          id="aviso-oportunidades"
          className="mt-1"
          checked={preferencia.ativo}
          disabled={salvando}
          onCheckedChange={(ativo) => void alterar(ativo)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        E-mails sobre sua conta, segurança, contratações e pagamentos são enviados sempre.
      </p>
    </section>
  )
}
