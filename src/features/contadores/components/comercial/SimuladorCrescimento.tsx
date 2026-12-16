'use client'

import { useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'

import { ValorAnimado } from '@/features/parceiros/components/publico/ValorAnimado'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatarValorRepasse } from '@/features/repasses/lib/formato'

import { CONDICOES_COMERCIAIS } from '../../constants/condicoes-comerciais'
import { projetarReceita } from '../../lib/projetar-receita'

const MAX_CLIENTES = 1000
const MAX_HONORARIO = 100_000

function limitar(valor: string, maximo: number) {
  const numero = Number(valor)
  return Number.isFinite(numero) ? Math.min(maximo, Math.max(0, numero)) : 0
}

export function SimuladorCrescimento() {
  const [clientes, setClientes] = useState('10')
  const [honorario, setHonorario] = useState('500')
  const { comissaoIntermediada, repasseIntermediado } = CONDICOES_COMERCIAIS
  const quantidade = Math.floor(limitar(clientes, MAX_CLIENTES))
  const honorarioCentavos = Math.round(limitar(honorario, MAX_HONORARIO) * 100)
  const resultado = projetarReceita(quantidade, honorarioCentavos)

  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="grid lg:grid-cols-2">
        <div className="space-y-6 p-5 sm:p-8">
          <div className="space-y-2">
            <h3 className="text-xl font-semibold">Sua carteira mensal</h3>
            <p className="text-sm leading-relaxed text-foreground/80">Imagine uma nova carteira. Ajuste o número de clientes e o preço mensal que cada um paga pelo serviço.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="clientes-simulacao">Novos clientes recorrentes</Label>
            <Input
              id="clientes-simulacao"
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_CLIENTES}
              step={1}
              className="h-11"
              value={clientes}
              onChange={(evento) => setClientes(evento.target.value)}
              onBlur={() => setClientes(String(quantidade))}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="honorario-simulacao">Valor mensal total por cliente (R$)</Label>
            <Input
              id="honorario-simulacao"
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_HONORARIO}
              step={0.01}
              className="h-11"
              value={honorario}
              onChange={(evento) => setHonorario(evento.target.value)}
              onBlur={() => setHonorario(String(honorarioCentavos / 100))}
            />
          </div>

          <p className="text-sm text-muted-foreground">
            No atendimento direto, o cliente paga a você. Nos planos intermediados, o preço total já inclui a comissão da Vincis.
          </p>
        </div>

        <div className="space-y-5 border-t border-border bg-accent/50 p-5 sm:p-8 lg:border-l lg:border-t-0">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <ChartNoAxesCombined className="size-5" aria-hidden />
            </span>
            <h3 className="text-lg font-semibold">Dois cenários para sua carteira</h3>
          </div>
          <dl aria-live="polite" aria-atomic="true" className="space-y-3 text-sm">
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
              <dt>Receita mensal total dos serviços</dt>
              <dd className="font-semibold tabular-nums">{formatarValorRepasse(resultado.brutoMensal)}</dd>
            </div>
            <div className="rounded-xl bg-slate-900 p-4 text-white">
              <dt className="font-semibold text-amber-300">Direto · {CONDICOES_COMERCIAIS.repasseDireto}% dos honorários</dt>
              <dd className="my-1 text-2xl font-bold"><ValorAnimado centavos={resultado.brutoMensal} /> por mês</dd>
              <dd>Sem comissão · {formatarValorRepasse(resultado.brutoMensal * 12)} em 12 meses</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
              <dt>Comissão apenas na intermediação · {comissaoIntermediada}%</dt>
              <dd className="font-semibold tabular-nums">{formatarValorRepasse(resultado.comissaoMensal)}</dd>
            </div>
            <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
              <dt className="font-medium">Intermediado · Repasse mensal de {repasseIntermediado}%</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums"><ValorAnimado centavos={resultado.repasseMensal} /></dd>
              <div aria-hidden="true" className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted-foreground">
                <span className="h-full bg-primary" style={{ width: `${repasseIntermediado}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
              <dt>Repasse intermediado em 12 meses</dt>
              <dd className="font-semibold tabular-nums">{formatarValorRepasse(resultado.repasseAnual)}</dd>
            </div>
          </dl>
          <p className="text-sm leading-relaxed text-foreground/80">
            A simulação considera a mesma carteira hipotética pagando todos os meses por um ano.
            Tributos e custos do escritório ficam fora do cálculo. Não há garantia de contratações ou rendimento.
          </p>
        </div>
      </div>
    </div>
  )
}
