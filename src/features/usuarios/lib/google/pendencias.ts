import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { googlePendencias as tabela } from '@/db/schema'
import type { IdentidadeGoogle } from '@/integracoes/google/oidc'
import type { CanalGoogle } from '../../schemas/google'
import { gerarToken, hashSegredo } from '../gerar-token'
import { mascararCelular } from '../telefone'
import { VALIDADE_PENDENCIA_MINUTOS } from './cookies'
import { avaliarConta, condicaoEmailIgual, localizarConta, type CanalVerificado, type Transacao } from './conta-vinculavel'

/** Guarda a identidade recém-comprovada e devolve o segredo do cookie. */
export async function criarPendenciaGoogle(
  identidade: IdentidadeGoogle & { email: string },
  /** Pedido feito dentro de "Minha conta": só serve para essa conta. */
  usuarioId: string | null = null,
) {
  // Limpeza oportunista em lote pequeno, igual à das transações OAuth.
  await db.delete(tabela).where(
    sql`${tabela.id} in (select id from ${tabela} where expira_em <= ${new Date().toISOString()}::timestamp
      order by expira_em limit 100 for update skip locked)`,
  )
  const { token, hash } = gerarToken()
  const agora = new Date()
  await db.insert(tabela).values({
    provaHash: hash,
    sub: identidade.sub,
    email: identidade.email,
    emailVerificado: identidade.emailVerificado,
    emailAutoritativo: identidade.emailAutoritativo,
    nome: identidade.nome,
    usuarioId,
    createdAt: agora,
    expiraEm: new Date(agora.getTime() + VALIDADE_PENDENCIA_MINUTOS * 60_000),
  })
  return token
}

const aberta = (token: string) =>
  and(eq(tabela.provaHash, hashSegredo(token)), isNull(tabela.concluidaEm), gt(tabela.expiraEm, new Date()))

const formatoValido = (token: string | undefined): token is string => /^[0-9a-f]{64}$/.test(token ?? '')

/** Trava a pendência: tudo que a consome acontece uma operação por vez. */
export async function travarPendencia(tx: Transacao, token: string | undefined) {
  if (!formatoValido(token)) return null
  const [pendencia] = await tx.select().from(tabela).where(aberta(token)).limit(1).for('update')
  return pendencia ?? null
}

export async function descartarPendencia(token: string | undefined) {
  if (formatoValido(token)) await db.update(tabela).set({ concluidaEm: new Date() }).where(aberta(token))
}

export type CanalMascarado = { canal: CanalGoogle; destino: string }
export type EstadoPendencia = {
  email: string
  nome: string
  /** `nova` também cobre o e-mail que o Google não confirma: nada é revelado. */
  situacao: 'nova' | 'vincular' | 'sem_canal' | 'indisponivel'
  canais: CanalMascarado[]
}

export function mascararEmail(email: string) {
  const [local, dominio] = email.split('@')
  return `${local.slice(0, local.length > 3 ? 2 : 1)}•••@${dominio}`
}

export const mascararCanais = (canais: CanalVerificado[]): CanalMascarado[] =>
  canais.map(({ canal, destino }) => ({
    canal,
    destino: canal === 'sms' ? mascararCelular(destino) : mascararEmail(destino),
  }))

/** O que a página pode mostrar. Nunca devolve o id da conta nem o destino completo. */
export async function lerPendencia(
  token: string | undefined,
  usuarioDaSessao: string | null = null,
): Promise<EstadoPendencia | null> {
  if (!formatoValido(token)) return null
  const [pendencia] = await db.select().from(tabela).where(aberta(token)).limit(1)
  if (!pendencia || (usuarioDaSessao && pendencia.usuarioId !== usuarioDaSessao)) return null
  const base = { email: pendencia.email, nome: pendencia.nome ?? '', canais: [] }
  if (!usuarioDaSessao && !pendencia.emailVerificado) return { ...base, situacao: 'nova' }
  const id = usuarioDaSessao ?? (await localizarConta(db, condicaoEmailIgual(pendencia.email)))
  if (!id) return { ...base, situacao: 'nova' }
  const conta = id === 'ambigua' ? null : await avaliarConta(db, id)
  if (!conta) return { ...base, situacao: 'indisponivel' }
  if (conta.impedimento) return { ...base, situacao: conta.impedimento }
  return {
    ...base,
    situacao: 'vincular',
    canais: mascararCanais(conta.canais),
  }
}
