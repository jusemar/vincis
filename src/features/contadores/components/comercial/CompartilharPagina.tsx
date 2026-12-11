'use client'

import { useState } from 'react'
import { Share2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function CompartilharPagina() {
  const [status, setStatus] = useState('')
  const [enderecoManual, setEnderecoManual] = useState('')

  async function compartilhar() {
    // Compartilha a página inteira mesmo quando a visita começou em uma seção.
    const url = new URL('/para-contadores', window.location.origin).href
    const dados = { title: 'Vincis para contadores', url }
    setStatus('')
    setEnderecoManual('')

    if (navigator.share && (!navigator.canShare || navigator.canShare(dados))) {
      try {
        await navigator.share(dados)
        return
      } catch (erro) {
        if (erro instanceof Error && erro.name === 'AbortError') return
      }
    }

    try {
      await navigator.clipboard.writeText(url)
      setStatus('Link copiado.')
    } catch {
      setEnderecoManual(url)
      setStatus('O endereço está disponível abaixo para copiar.')
    }
  }

  return (
    <div className="relative">
      <Button type="button" variant="outline" size="lg" className="w-full sm:w-auto" onClick={compartilhar}>
        <Share2 aria-hidden />
        Compartilhar página
      </Button>
      <p role="status" className={status ? 'mt-2 text-sm' : 'sr-only'}>{status}</p>
      {enderecoManual && (
        <div className="space-y-2">
          <Label htmlFor="contadores-link-compartilhamento">Endereço da página</Label>
          <Input
            id="contadores-link-compartilhamento"
            value={enderecoManual}
            readOnly
            onFocus={(evento) => evento.currentTarget.select()}
          />
        </div>
      )}
    </div>
  )
}
