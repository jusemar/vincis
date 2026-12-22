import { isIP } from 'node:net'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import {
  eventosAuditoria as eventos,
  identidadesExternas as identidades,
  usuarios,
  usuariosPerfis,
  perfis,
} from '@/db/schema'
import { ACOES_AUDITORIA as acoes, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { IdentidadeExternaSchema } from '../../schemas/identidade-externa'
import { criarSessao } from '../../actions/criar-sessao'
import { resolverAcessoUsuario } from '../../queries/obter-destino-apos-login'
import { ehGestorNosPerfis } from '../../constants/perfis'
import { contaVerificada } from '../verificacao-conta'

export function ipGoogle(headers: Headers) {
  const ip = headers.get('x-real-ip')?.trim() || headers.get('x-forwarded-for')?.split(',')[0].trim()
  return ip && isIP(ip) ? ip : null
}

// Limite compartilhado entre processos. O proxy deve substituir os cabeçalhos
// de IP externos. Sem IP confiável há um grupo único, também limitado.
export async function permitirGoogle(ip: string | null, etapa: 'inicio' | 'retorno') {
  const acao = etapa === 'inicio' ? acoes.googleInicio : acoes.googleRetorno
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${acao}), hashtext(${ip ?? 'local'}))`)
    const [linha] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(eventos)
      .where(
        and(
          eq(eventos.acao, acao),
          ip ? eq(eventos.ip, ip) : isNull(eventos.ip),
          gt(eventos.createdAt, sql`now() - interval '1 minute'`),
        ),
      )
    if (linha.total >= (ip ? 30 : 120)) return false
    await registrarEventoAuditoria({ acao, entidade: 'transacoes_oauth', origem: 'sistema', ip }, tx)
    return true
  })
}

export async function acessarPorGoogle(dados: { emissor: string; sub: string }, ip: string | null) {
  const identidade = IdentidadeExternaSchema.parse({
    emissor: dados.emissor,
    sub: dados.sub,
    provedor: 'google',
    emailProvedor: null,
    emailVerificado: false,
  })
  const ativa = and(
    eq(identidades.provedor, identidade.provedor),
    eq(identidades.emissor, identidade.emissor),
    eq(identidades.sub, identidade.sub),
    isNull(identidades.revogadoEm),
  )
  const [vinculo] = await db
    .select({ id: identidades.id, usuarioId: identidades.usuarioId })
    .from(identidades)
    .where(ativa)
    .limit(1)
  // Segue para a pendência de cadastro ou vínculo. Nada disso vai para a URL.
  if (!vinculo) return { tipo: 'nova' } as const
  const { usuarioId } = vinculo
  const acesso = await resolverAcessoUsuario(usuarioId)
  if (!acesso) {
    // Quem provou ser dono do Google vinculado pode saber que falta confirmar.
    const [conta] = await db
      .select({
        status: usuarios.status,
        emailVerificado: usuarios.emailVerificado,
        whatsappVerificado: usuarios.whatsappVerificado,
      })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
    return conta && conta.status !== 'bloqueado' && !contaVerificada(conta)
      ? ({ tipo: 'confirmar' } as const)
      : null
  }
  if (acesso.ehGestor) return null

  return db.transaction(async (tx) => {
    // Revalidar a mesma associação e a conta na emissão. Não aceitar um novo
    // titular se o vínculo for revogado enquanto o acesso é resolvido.
    const [conta] = await tx
      .select({
        status: usuarios.status,
        emailVerificado: usuarios.emailVerificado,
        whatsappVerificado: usuarios.whatsappVerificado,
      })
      .from(usuarios)
      .innerJoin(identidades, eq(usuarios.id, identidades.usuarioId))
      .where(and(ativa, eq(identidades.id, vinculo.id), eq(usuarios.id, usuarioId)))
      .for('update')
    if (!conta || conta.status !== 'ativo' || !contaVerificada(conta)) return null
    const papeis = await tx
      .select({ nome: perfis.nome })
      .from(usuariosPerfis)
      .innerJoin(perfis, eq(usuariosPerfis.perfilId, perfis.id))
      .where(eq(usuariosPerfis.usuarioId, usuarioId))
    if (!papeis.length || ehGestorNosPerfis(papeis.map((p) => p.nome))) return null
    const { sessao } = await criarSessao({ usuarioId, ip: ip ?? undefined }, tx)
    if (!sessao) return null
    await tx.update(identidades).set({ ultimoAcessoEm: new Date() }).where(eq(identidades.id, vinculo.id))
    await registrarEventoAuditoria(
      {
        acao: acoes.googleLogin,
        entidade: 'usuarios_identidades_externas',
        registroAfetado: vinculo.id,
        usuarioId,
        autorId: usuarioId,
        origem: 'sistema',
        ip,
      },
      tx,
    )
    return { tipo: 'login', sessao, destino: acesso.destino } as const
  })
}
