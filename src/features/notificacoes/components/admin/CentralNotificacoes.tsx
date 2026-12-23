import { Fragment } from 'react'
import Link from 'next/link'
import { Mail, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BotaoCopiar } from '@/features/parceiros/components/cliente/BotaoCopiar'
import { cn } from '@/lib/utils'
import {
  ROTULO_CANAL,
  ROTULO_SITUACAO,
  SITUACOES_NOTIFICACAO,
  type SituacaoNotificacao,
} from '../../constants/central'
import type { CanalEnvio } from '../../constants/envios'
import type { CotaEmail, NotificacaoDaCentral, ResultadoCentral } from '../../queries/central-notificacoes'
import type { FiltrosNotificacoes } from '../../schemas/central'
import { FiltrosDaCentral } from './FiltrosDaCentral'

const COR: Record<SituacaoNotificacao, string> = {
  pendente: 'bg-muted text-muted-foreground',
  enviado: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  entregue: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  atrasado: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  falha: 'bg-destructive/15 text-destructive',
  cancelado: 'bg-muted text-muted-foreground',
}

/** O WhatsApp entra aqui quando existir: o destino passa a ser o número. */
const ICONE_CANAL: Record<CanalEnvio, LucideIcon> = { email: Mail }

const MODO: Record<CotaEmail['modo'], string> = {
  resend: 'Envios ativos',
  simulado: 'Envios simulados: nenhum e-mail sai deste ambiente',
  desligado: 'Envios desligados neste ambiente',
}

const dataHora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(iso))

function endereco(filtros: FiltrosNotificacoes, mudanca: Partial<FiltrosNotificacoes>) {
  const { periodo, canal, status, busca, pagina } = { ...filtros, pagina: 1, ...mudanca }
  const query = new URLSearchParams({ periodo })
  if (canal) query.set('canal', canal)
  if (status) query.set('status', status)
  if (busca) query.set('busca', busca)
  if (pagina > 1) query.set('pagina', String(pagina))
  return `/admin/notificacoes?${query}`
}

/**
 * Central de Notificações: o que saiu da plataforma, por qual canal e se chegou.
 *
 * Só leitura. Não há reenvio nem disparo manual, e o que o Cliente escreveu, os
 * contatos dele e os links de cancelamento não chegam a esta tela.
 */
export function CentralNotificacoes({
  filtros,
  notificacoes,
  resumo,
  totalGeral,
  total,
  pagina,
  ultimaPagina,
  cota,
}: ResultadoCentral & { filtros: FiltrosNotificacoes }) {
  const indicadores = [
    { status: null, rotulo: 'Total', ajuda: 'No período', valor: totalGeral },
    ...SITUACOES_NOTIFICACAO.map((status) => ({
      status,
      rotulo: ROTULO_SITUACAO[status].varios,
      ajuda: ROTULO_SITUACAO[status].ajuda,
      valor: resumo[status],
    })),
  ]

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Central de Notificações</h1>
        <p className="text-sm text-muted-foreground">Avisos de novas oportunidades enviados aos profissionais.</p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {indicadores.map(({ status, rotulo, ajuda, valor }) => (
          <Link
            key={rotulo}
            href={endereco(filtros, { status })}
            scroll={false}
            aria-current={filtros.status === status ? 'true' : undefined}
            className={cn(
              'rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50',
              status === null && 'col-span-2 sm:col-span-1',
              filtros.status === status && 'ring-2 ring-primary',
            )}
          >
            <p className="text-xs text-muted-foreground">{rotulo}</p>
            <p className="text-2xl font-semibold tabular-nums">{valor}</p>
            <p className="text-xs leading-snug text-muted-foreground">{ajuda}</p>
          </Link>
        ))}
      </div>

      <PainelEmail cota={cota} />

      <FiltrosDaCentral key={JSON.stringify(filtros)} filtros={filtros} />

      {notificacoes.length === 0 ? (
        <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Nenhuma notificação encontrada com estes filtros.
        </p>
      ) : (
        <Lista notificacoes={notificacoes} />
      )}

      {ultimaPagina > 1 ? (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            Página {pagina} de {ultimaPagina} · {total} notificações
          </span>
          <div className="flex gap-2">
            {pagina > 1 ? (
              <Button asChild size="sm" variant="outline">
                <Link href={endereco(filtros, { pagina: pagina - 1 })}>Anterior</Link>
              </Button>
            ) : null}
            {pagina < ultimaPagina ? (
              <Button asChild size="sm" variant="outline">
                <Link href={endereco(filtros, { pagina: pagina + 1 })}>Próxima</Link>
              </Button>
            ) : null}
          </div>
        </nav>
      ) : null}
    </div>
  )
}

function PainelEmail({ cota }: { cota: CotaEmail }) {
  const { copiaOculta, dia, mes, enviosDisponiveis, porEnvio, modo } = cota
  return (
    <section aria-labelledby="titulo-canal-email" className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="titulo-canal-email" className="flex items-center gap-2 text-sm font-semibold">
          <Mail className="size-4 text-primary" aria-hidden />
          E-mail
        </h2>
        <p className="text-xs text-muted-foreground">{MODO[modo]}</p>
      </div>
      <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Uso rotulo="Consumo hoje" {...dia} ajuda="Renova às 21h de Brasília" />
        <Uso rotulo="Consumo no mês" {...mes} ajuda="Só avisos de oportunidades" />
        <div>
          <dt className="text-xs text-muted-foreground">Envios disponíveis agora</dt>
          <dd className="font-semibold tabular-nums">
            {enviosDisponiveis} {enviosDisponiveis === 1 ? 'profissional' : 'profissionais'}
          </dd>
          <dd className="text-xs text-muted-foreground">
            {porEnvio === 2 ? 'Cada envio usa 2 mensagens, com a cópia' : 'Cada envio usa 1 mensagem'}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Cópia oculta</dt>
          <dd className="font-semibold">{copiaOculta.ativa ? 'Ativada' : 'Desativada'}</dd>
          <dd className="break-all text-xs text-muted-foreground">
            {copiaOculta.endereco ?? 'Nenhum endereço configurado'}
          </dd>
        </div>
      </dl>
    </section>
  )
}

function Uso({ rotulo, usado, limite, ajuda }: { rotulo: string; usado: number; limite: number; ajuda: string }) {
  const proporcao = limite > 0 ? Math.min(100, (usado / limite) * 100) : 100
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="font-semibold tabular-nums">
        {usado} de {limite} mensagens
      </dd>
      <dd aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${proporcao}%` }} />
      </dd>
      <dd className="mt-1 text-xs text-muted-foreground">{ajuda}</dd>
    </div>
  )
}

function Etiqueta({ situacao }: { situacao: SituacaoNotificacao }) {
  return (
    <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', COR[situacao])}>
      {ROTULO_SITUACAO[situacao].um}
    </span>
  )
}

const BOTAO_COPIAR = 'size-7 shrink-0 text-muted-foreground [&_svg]:size-3.5'

function Profissional({ notificacao: n }: { notificacao: NotificacaoDaCentral }) {
  return (
    <div className="min-w-0">
      <p className="font-bold break-words">{n.profissional}</p>
      {n.profissionalId ? (
        <p className="flex items-center gap-0.5 text-xs text-muted-foreground">
          <span className="whitespace-nowrap">{n.profissionalId}</span>
          <BotaoCopiar
            texto={n.profissionalId}
            rotulo="Copiar ID"
            apenasIcone
            variant="ghost"
            size="icon"
            className={BOTAO_COPIAR}
          />
        </p>
      ) : null}
    </div>
  )
}

/** O endereço usado no envio, com o ícone do canal. */
function Destino({ notificacao: n }: { notificacao: NotificacaoDaCentral }) {
  const Icone = ICONE_CANAL[n.canal]
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5">
        <Icone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">{ROTULO_CANAL[n.canal]}:</span>
        <span className="min-w-0 wrap-anywhere">
          {/* Um endereço longo quebra antes do "@", e não no meio de uma palavra. */}
          {(n.destino ?? 'Sem contato').split(/(?=@)/).map((parte, i) => (
            <Fragment key={parte}>
              {i ? <wbr /> : null}
              {parte}
            </Fragment>
          ))}
        </span>
        {n.destino ? (
          <BotaoCopiar
            texto={n.destino}
            rotulo="Copiar"
            apenasIcone
            variant="ghost"
            size="icon"
            className={BOTAO_COPIAR}
          />
        ) : null}
      </p>
      {n.destino && !n.destinoUsado ? (
        <p className="text-xs text-muted-foreground">Contato do cadastro, ainda não usado</p>
      ) : null}
    </div>
  )
}

/** Tabela onde ela cabe inteira; em telas menores, os mesmos dados em cartões. */
function Lista({ notificacoes }: { notificacoes: NotificacaoDaCentral[] }) {
  return (
    <>
      <div className="hidden rounded-xl border bg-card xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              {['Profissional', 'Serviço solicitado', 'Canal', 'Data e horário', 'Status', 'Motivo'].map((titulo) => (
                <TableHead key={titulo} className="px-4">
                  {titulo}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {notificacoes.map((n) => (
              <TableRow key={n.id}>
                <TableCell className="px-4 whitespace-normal">
                  <Profissional notificacao={n} />
                </TableCell>
                <TableCell className="px-4 whitespace-normal">{n.servico}</TableCell>
                <TableCell className="min-w-64 px-4 whitespace-normal">
                  <Destino notificacao={n} />
                </TableCell>
                <TableCell className="px-4 tabular-nums">{dataHora(n.criadaEm)}</TableCell>
                <TableCell className="px-4">
                  <Etiqueta situacao={n.situacao} />
                </TableCell>
                <TableCell className="max-w-64 px-4 whitespace-normal text-muted-foreground">
                  {n.detalhe ?? '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="grid gap-2 md:grid-cols-2 xl:hidden">
        {notificacoes.map((n) => (
          <li key={n.id} className="space-y-1 rounded-xl border bg-card p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <Profissional notificacao={n} />
              <Etiqueta situacao={n.situacao} />
            </div>
            <p>{n.servico}</p>
            <Destino notificacao={n} />
            <p className="text-xs text-muted-foreground">{dataHora(n.criadaEm)}</p>
            {n.detalhe ? <p className="text-xs text-muted-foreground">{n.detalhe}</p> : null}
          </li>
        ))}
      </ul>
    </>
  )
}
