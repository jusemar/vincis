'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import BotaoIrParaSite from '@/components/shared/BotaoIrParaSite'
import ThemeToggle from '@/components/shared/ThemeToggle'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/usuarios'
import { LogoVincis } from '@/components/shared/LogoVincis'

export function CabecalhoCadastroProfissional({ nome, subtitulo = 'Cadastro profissional' }: { nome: string; subtitulo?: string }) {
  const router = useRouter()
  const { logout } = useAuth()
  const [saindo, setSaindo] = useState(false)
  async function sair() { setSaindo(true); await logout(); router.replace('/'); router.refresh() }
  const iniciais = nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase()
  return <header className="border-b bg-card/90 backdrop-blur-xl"><div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
    <div className="flex min-w-0 flex-col items-start gap-1"><LogoVincis tamanho="sm" prioritaria /><p className="max-w-full truncate text-xs text-muted-foreground">{subtitulo}</p></div>
    <div className="flex shrink-0 items-center gap-2"><BotaoIrParaSite/><ThemeToggle/><span className="hidden items-center gap-2 text-sm font-medium sm:flex"><span className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-xs text-primary">{iniciais}</span>{nome}</span><Button size="sm" variant="outline" disabled={saindo} onClick={() => void sair()}><LogOut/>{saindo ? 'Saindo...' : 'Sair'}</Button></div>
  </div></header>
}
