import { and, eq, isNull, ne, sql, type SQL } from 'drizzle-orm'
import type { db } from '@/db/connection'
import { eventosAuditoria, identidadesExternas, perfis, usuarios, usuariosPerfis } from '@/db/schema'
import { ACOES_AUDITORIA } from '@/features/auditoria/lib/registrar-evento'
import { ehGestorNosPerfis } from '../../constants/perfis'
import type { CanalGoogle } from '../../schemas/google'
import { normalizarCelularBR } from '../telefone'
import { condicaoTelefoneIgual } from '../telefone-sql'

export type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Leitura = Pick<typeof db, 'select'>
export type CanalVerificado = { canal: CanalGoogle; destino: string }
export type ContaVinculavel = {
  id: string
  nome: string
  canais: CanalVerificado[]
  /** Por que a conta não pode receber um código agora. */
  impedimento: 'sem_canal' | 'indisponivel' | null
}

export const condicaoEmailIgual = (email: string): SQL =>
  sql`lower(btrim(${usuarios.email})) = ${email.trim().toLowerCase()}`

/** E-mail ou número presente em duas contas não identifica nenhuma. */
export async function localizarConta(tx: Leitura, condicao: SQL): Promise<string | 'ambigua' | null> {
  const contas = await tx.select({ id: usuarios.id }).from(usuarios).where(condicao).limit(2)
  if (contas.length > 1) return 'ambigua'
  return contas[0]?.id ?? null
}

/**
 * Celular verificado pela própria pessoa (SMS) ou pela Gestão. A confirmação
 * manual só conta quando é rastreável: precisa do registro de auditoria do
 * mesmo Gestor sobre esta conta. Trocar o número já derruba a verificação.
 */
async function celularConfiavel(tx: Leitura, conta: typeof usuarios.$inferSelect): Promise<string | null> {
  if (!conta.whatsappVerificado || !conta.whatsappVerificadoEm || !conta.whatsapp) return null
  const nacional = normalizarCelularBR(conta.whatsapp)
  if (!nacional) return null
  if (conta.whatsappVerificadoPorId) {
    const [registro] = await tx
      .select({ id: eventosAuditoria.id })
      .from(eventosAuditoria)
      .where(
        and(
          eq(eventosAuditoria.acao, ACOES_AUDITORIA.contaVerificadaViaWhatsappGestao),
          eq(eventosAuditoria.registroAfetado, conta.id),
          eq(eventosAuditoria.autorId, conta.whatsappVerificadoPorId),
        ),
      )
      .limit(1)
    if (!registro) return null
  }
  const [outra] = await tx
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(condicaoTelefoneIgual(nacional), ne(usuarios.id, conta.id)))
    .limit(1)
  return outra ? null : nacional
}

/** `aceitarVinculada`: quem já usa o Google também precisa de canais para criar uma senha. */
export async function avaliarConta(
  tx: Leitura,
  usuarioId: string,
  aceitarVinculada = false,
): Promise<ContaVinculavel | null> {
  const [conta] = await tx.select().from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1)
  if (!conta) return null
  const recusar = (impedimento: 'sem_canal' | 'indisponivel') => ({
    id: conta.id,
    nome: conta.nome,
    canais: [],
    impedimento,
  })
  if (conta.status === 'bloqueado') return recusar('indisponivel')

  const papeis = await tx
    .select({ nome: perfis.nome })
    .from(usuariosPerfis)
    .innerJoin(perfis, eq(usuariosPerfis.perfilId, perfis.id))
    .where(eq(usuariosPerfis.usuarioId, conta.id))
  // Quem administra a plataforma continua entrando somente com senha.
  if (!papeis.length || ehGestorNosPerfis(papeis.map((p) => p.nome))) return recusar('indisponivel')

  const [vinculo] = await tx
    .select({ id: identidadesExternas.id })
    .from(identidadesExternas)
    .where(and(eq(identidadesExternas.usuarioId, conta.id), isNull(identidadesExternas.revogadoEm)))
    .limit(1)
  if (vinculo && !aceitarVinculada) return recusar('indisponivel')

  const canais: CanalVerificado[] = []
  const celular = await celularConfiavel(tx, conta)
  if (celular) canais.push({ canal: 'sms', destino: celular })
  if (conta.emailVerificado && conta.email) canais.push({ canal: 'email', destino: conta.email.trim().toLowerCase() })
  if (conta.status !== 'ativo' || !canais.length) return recusar('sem_canal')
  return { id: conta.id, nome: conta.nome, canais, impedimento: null }
}

/**
 * Conta criada pelo Google, sem senha: a recuperação pode criar a primeira, mas
 * só por um canal que ela já tinha verificado. Contas com senha não passam aqui.
 */
export async function podeCriarPrimeiraSenha(tx: Leitura, usuarioId: string, canal?: CanalGoogle): Promise<boolean> {
  const canais = (await avaliarConta(tx, usuarioId, true))?.canais ?? []
  return canal ? canais.some((c) => c.canal === canal) : canais.length > 0
}
