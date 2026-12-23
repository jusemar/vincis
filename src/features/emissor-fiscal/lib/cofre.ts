import { createHash, randomUUID } from 'node:crypto'
import { get, put } from '@vercel/blob'
import { and, desc, eq } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/db/connection'
import { emissorCofreCopias, perfis, usuarios, usuariosPerfis } from '@/db/schema'
import { ACOES_AUDITORIA, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { TIPOS_NOTIFICACAO } from '@/features/notificacoes/constants/notificacao'
import { emitir } from '@/features/notificacoes/lib/emitir'
import { PERFIL_GESTOR_VINCIS } from '@/features/usuarios/constants/perfis'
import { conferirCopia, responderMetade } from './cofre-protocolo'

/** Abaixo do limite de corpo da Vercel (4,5 MB). A cópia medida tem cerca de 32 KB. */
const LIMITE_COPIA = 4_000_000
/** A cópia é diária. A folga evita alarme por um atraso de poucas horas. */
export const HORAS_SEM_COPIA = 36
const HEX32 = /^[a-f0-9]{64}$/

/** Sem as duas variáveis, as rotas do cofre não existem. */
function configuracaoCofre() {
  const { COFRE_ACESSO: acesso, COFRE_METADE: metade, COFRE_BLOQUEADO: bloqueio } = process.env
  if (!acesso || !metade || !HEX32.test(acesso) || !HEX32.test(metade)) return null
  return { acesso, metade, bloqueado: bloqueio === 'sim' }
}
const responder = (status: number, corpo: object = {}) => NextResponse.json(corpo, { status, headers: { 'Cache-Control': 'no-store' } })
const ipDe = (req: NextRequest) => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 45) || null

async function avisarGestao(titulo: string, resumo: string, chaveDedupe: string) {
  const gestores = await db
    .selectDistinct({ id: usuarios.id })
    .from(usuarios)
    .innerJoin(usuariosPerfis, eq(usuariosPerfis.usuarioId, usuarios.id))
    .innerJoin(perfis, eq(perfis.id, usuariosPerfis.perfilId))
    .where(and(eq(perfis.nome, PERFIL_GESTOR_VINCIS), eq(usuarios.status, 'ativo')))
  return emitir({
    destinatarios: gestores.map((g) => g.id), autorId: null, tipo: TIPOS_NOTIFICACAO.cofreFiscal,
    titulo, resumo, recursoTipo: 'cofre', recursoId: randomUUID(), chaveDedupe, destino: { pagina: 'dashboard' },
  })
}

/** O cofre pede a metade dele a cada início. Toda entrega fica registrada e é avisada à Gestão. */
export async function entregarMetade(req: NextRequest) {
  const config = configuracaoCofre()
  if (!config) return responder(404)
  // Corte de emergência: com ele ligado, um cofre reiniciado não abre mais.
  if (config.bloqueado) return responder(403)
  if (Number(req.headers.get('content-length')) > 1000) return responder(413)
  const pedido: unknown = await req.json().catch(() => null)
  const metade = pedido && typeof pedido === 'object' ? responderMetade(pedido, config) : null
  if (!metade) return responder(403)
  try {
    // Sem registro não há entrega: ninguém abre o cofre sem deixar rastro.
    await registrarEventoAuditoria({ acao: ACOES_AUDITORIA.cofreFiscalAberto, entidade: 'emissor_cofre', origem: 'sistema', ip: ipDe(req) })
  } catch {
    return responder(503)
  }
  const hora = new Date().toISOString().slice(0, 13)
  await avisarGestao('O cofre dos certificados foi reiniciado', 'Ele abriu sozinho. Se ninguém fez manutenção agora, verifique os acessos à hospedagem.', `cofre-aberto:${hora}`)
    .catch(() => console.error('[COFRE] aviso de abertura não enviado'))
  return responder(200, { metade })
}

/** Guarda a cópia, lê de volta e só confirma se o conteúdo for idêntico. */
export async function guardarCopia(req: NextRequest) {
  const config = configuracaoCofre()
  if (!config) return responder(404)
  const tamanho = Number(req.headers.get('content-length'))
  if (!Number.isSafeInteger(tamanho) || tamanho < 1) return responder(411)
  if (tamanho > LIMITE_COPIA) return responder(413)
  const conteudo = new Uint8Array(await req.arrayBuffer())
  if (conteudo.byteLength > LIMITE_COPIA) return responder(413)
  const copia = conferirCopia(req.headers.get('x-cofre-copia'), conteudo, config.acesso)
  if (!copia) return responder(403)
  try {
    const [repetida] = await db.select({ id: emissorCofreCopias.id }).from(emissorCofreCopias).where(eq(emissorCofreCopias.sha256, copia.sha256))
    if (repetida) return responder(200, { sha256: copia.sha256 })
    const id = randomUUID()
    const { pathname } = await put(`cofre/${new Date().toISOString().slice(0, 10)}/${id}.copia`, Buffer.from(conteudo), {
      access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/octet-stream',
    })
    const lida = await get(pathname, { access: 'private', useCache: false })
    if (!lida || lida.statusCode !== 200) throw new Error('COPIA_NAO_LIDA')
    const devolvido = createHash('sha256').update(new Uint8Array(await new Response(lida.stream).arrayBuffer())).digest('hex')
    if (devolvido !== copia.sha256) throw new Error('COPIA_DIFERENTE')
    await db.transaction(async (tx) => {
      await tx.insert(emissorCofreCopias).values({ id, chave: pathname, sha256: copia.sha256, tamanho: conteudo.byteLength, abertura: copia.abertura }).onConflictDoNothing()
      await registrarEventoAuditoria({ acao: ACOES_AUDITORIA.cofreFiscalCopiado, entidade: 'emissor_cofre_copias', registroAfetado: id, origem: 'sistema', ip: ipDe(req) }, tx as never)
    })
    return responder(200, { sha256: copia.sha256 })
  } catch (erro) {
    console.error('[COFRE] cópia não guardada', erro instanceof Error ? erro.name : '')
    return responder(503)
  }
}

/** Rotina diária: sem cópia recente, avisa a Gestão uma vez por dia. Sem cofre configurado, não faz nada. */
export async function conferirCopiasDoCofre(agora = new Date()) {
  if (!configuracaoCofre()) return { emDia: true, avisos: 0 }
  const [ultima] = await db.select({ quando: emissorCofreCopias.createdAt }).from(emissorCofreCopias).orderBy(desc(emissorCofreCopias.createdAt)).limit(1)
  if (ultima && agora.getTime() - ultima.quando.getTime() <= HORAS_SEM_COPIA * 3_600_000) return { emDia: true, avisos: 0 }
  const avisos = await avisarGestao(
    'O cofre dos certificados está sem cópia recente',
    ultima ? 'A última cópia tem mais de um dia. As notas não são afetadas, mas a recuperação dos certificados está em risco.' : 'Nenhuma cópia foi recebida até agora. Verifique o cofre.',
    `cofre-sem-copia:${agora.toISOString().slice(0, 10)}`,
  )
  return { emDia: false, avisos }
}
