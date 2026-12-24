import { eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { assinaturas, cobrancasPix, efiWebhookEventos, perfisProfissionais } from '@/db/schema'
import { gerarCompetenciasPrevistas } from '@/features/assinaturas/lib/competencias'
import { confirmarPagamentoDeAssinatura } from '@/features/assinaturas/lib/pagamentos'

/** Planos prontos para pagar, sem passar pela precificação. */
export const VALOR_MENSAL = 24_000

export async function criarPlano({
  clienteId,
  meses = 1,
  prestadorId = null,
}: {
  clienteId: string
  meses?: 1 | 6
  prestadorId?: string | null
}) {
  const [linha] = await db
    .insert(assinaturas)
    .values({
      clienteUsuarioId: clienteId,
      prestadorId,
      planoCodigo: 'padrao',
      planoNome: 'Contabilidade Padrão',
      periodoCodigo: meses === 1 ? 'mensal' : 'seis_meses',
      periodicidade: meses === 1 ? 'mensal' : 'semestral',
      meses,
      valorMensalCheioCentavos: 43_000,
      descontoMilesimos: 80,
      valorMensalCentavos: VALOR_MENSAL,
      valorTotalCentavos: VALOR_MENSAL * meses,
      oferta: {},
      chaveIntencao: `teste-${crypto.randomUUID()}`,
    })
    .returning({ id: assinaturas.id })
  await gerarCompetenciasPrevistas(db, linha.id)
  return linha.id
}

/** Mensal ativo, com o mês 1 pago há 26 dias: o mês 2 já pode ser pago. */
export async function criarMensalComMesDoisAberto(clienteId: string) {
  const id = await criarPlano({ clienteId })
  const pago = await confirmarPagamentoDeAssinatura({
    assinaturaId: id,
    provedor: 'efi',
    idExterno: `mes1-${id}`,
    valorCentavos: VALOR_MENSAL,
    confirmadoEm: new Date(Date.now() - 26 * 86_400_000),
    competenciaNumero: 1,
  })
  if (!pago.ok) throw new Error(pago.motivo)
  return id
}

export async function tornarContadorVincis(usuarioId: string) {
  await db
    .update(perfisProfissionais)
    .set({ tipoProfissional: 'contabilidade', modeloContratacao: 'vincis' })
    .where(eq(perfisProfissionais.usuarioId, usuarioId))
}

export async function limparPlanos(clientes: string[]) {
  const lista = sql.join(clientes.map((id) => sql`${id}::uuid`), sql`, `)
  const meus = sql`(select id from assinaturas where cliente_usuario_id in (${lista}))`
  await db.execute(sql`delete from assinatura_contador_alocacoes where assinatura_id in ${meus}`)
  await db.execute(sql`delete from assinatura_pagamento_alocacoes where assinatura_id in ${meus}`)
  await db.execute(sql`delete from assinatura_pagamentos where assinatura_id in ${meus}`)
  await db.execute(sql`delete from assinatura_competencias where assinatura_id in ${meus}`)
  await db.execute(sql`delete from parceiro_atribuicoes where assinatura_id in ${meus}`)
  const minhas = db.select({ txid: cobrancasPix.txid }).from(cobrancasPix).where(inArray(cobrancasPix.clienteUsuarioId, clientes))
  await db.delete(efiWebhookEventos).where(inArray(efiWebhookEventos.txid, minhas))
  await db.delete(cobrancasPix).where(inArray(cobrancasPix.clienteUsuarioId, clientes))
  await db.execute(sql`delete from assinaturas where cliente_usuario_id in (${lista})`)
}
