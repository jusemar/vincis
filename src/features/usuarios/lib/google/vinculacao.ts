import { createHash, timingSafeEqual } from 'node:crypto'
import { and, eq, gt, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { eventosAuditoria, googlePendencias, identidadesExternas, usuarios } from '@/db/schema'
import { ACOES_AUDITORIA as acoes, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { enviarEmailAvisoVinculoGoogle, enviarEmailCodigoGoogle } from '@/integracoes/email/enviar-vinculo-google-email'
import { enviarSmsCodigoGoogle } from '@/integracoes/sms/enviar-codigo-google-sms'
import { criarSessao } from '../../actions/criar-sessao'
import {
  INTERVALO_REENVIO_RECUPERACAO_SEGUNDOS as INTERVALO,
  MAXIMO_TENTATIVAS_CODIGO as MAXIMO,
  VALIDADE_CODIGO_SMS_SEGUNDOS as VALIDADE,
} from '../../constants/recuperacao-senha'
import type { PedidoCodigoGoogle } from '../../schemas/google'
import { executarAposResposta } from '../apos-resposta'
import { gerarCodigoOtp } from '../gerar-token'
import { prepararIdentidadeExterna } from '../identidades/metodos-acesso'
import { hashIdentificador, LIMITES_RECUPERACAO } from '../limite-recuperacao'
import { condicaoTelefoneIgual } from '../telefone-sql'
import {
  avaliarConta,
  condicaoEmailIgual,
  localizarConta,
  type CanalVerificado,
  type Transacao,
} from './conta-vinculavel'
import { travarPendencia } from './pendencias'
import { violouUnicidade } from './unicidade'

/**
 * Vincular o Google a uma conta que já existe, sem pedir a senha.
 *
 * A prova é um código enviado a um canal que a conta JÁ tinha verificado. O
 * e-mail do Google e o que a pessoa digita apenas localizam a conta.
 */

const MAXIMO_ENVIOS = 5

/** Preso à pendência, à conta, ao canal e ao destino: mudou algo, deixa de valer. */
function hashCodigo(pendenciaId: string, usuarioId: string, canal: CanalVerificado, codigo: string) {
  return createHash('sha256')
    .update(`otp-google:${pendenciaId}:${usuarioId}:${canal.canal}:${canal.destino}:${codigo}`)
    .digest('hex')
}

type Limite = 'conta' | 'ip' | null

// As travas serializam quem disputa a mesma conta ou IP. Sem elas, pedidos
// simultâneos leriam a mesma contagem e passariam juntos.
async function limiteExcedido(tx: Transacao, identificadorHash: string, ip: string | null): Promise<Limite> {
  const contar = async (condicao: ReturnType<typeof sql>, janelaMinutos: number) => {
    const [linha] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(eventosAuditoria)
      .where(
        and(
          eq(eventosAuditoria.acao, acoes.googleVinculoSolicitado),
          gt(eventosAuditoria.createdAt, new Date(Date.now() - janelaMinutos * 60_000)),
          condicao,
        ),
      )
    return linha.total
  }
  const travar = (chave: string) =>
    tx.execute(sql`select pg_advisory_xact_lock(hashtext('google_vinculo'), hashtext(${chave}))`)

  await travar(identificadorHash)
  if (ip) {
    await travar(ip)
    for (const { janelaMinutos, maximo } of LIMITES_RECUPERACAO.porIp)
      if ((await contar(sql`${eventosAuditoria.ip} = ${ip}`, janelaMinutos)) >= maximo) return 'ip'
  }
  for (const { janelaMinutos, maximo } of LIMITES_RECUPERACAO.porIdentificador)
    if (
      (await contar(
        sql`${eventosAuditoria.metadados}->>'identificadorHash' = ${identificadorHash}`,
        janelaMinutos,
      )) >= maximo
    )
      return 'conta'
  return null
}

export type FalhaGoogle = { sucesso: false; mensagem: string; recomecar?: boolean; bloqueado?: boolean }
export const PENDENCIA_EXPIRADA: FalhaGoogle = {
  sucesso: false,
  mensagem: 'Sua confirmação com o Google expirou. Comece de novo.',
  recomecar: true,
}
const falha = (mensagem: string): FalhaGoogle => ({ sucesso: false, mensagem })

export type ResultadoPedidoGoogle =
  | { sucesso: true; aguardarSegundos: number; validadeSegundos: number }
  | FalhaGoogle

export async function pedirCodigoVinculo(
  token: string | undefined,
  { canal, identificador }: PedidoCodigoGoogle,
  ip: string | null,
  /** Com sessão aberta, a conta é sempre a da sessão. O que foi digitado não conta. */
  usuarioDaSessao: string | null = null,
): Promise<ResultadoPedidoGoogle> {
  const resultado = await db.transaction(async (tx) => {
    const pendencia = await travarPendencia(tx, token)
    if (!pendencia || (usuarioDaSessao && pendencia.usuarioId !== usuarioDaSessao)) return PENDENCIA_EXPIRADA
    if (usuarioDaSessao) identificador = undefined
    const agora = new Date()
    if (pendencia.codigoEnviadoEm && agora.getTime() - pendencia.codigoEnviadoEm.getTime() < INTERVALO * 1000)
      return falha('Aguarde 1 minuto antes de pedir outro código.')
    if (pendencia.envios >= MAXIMO_ENVIOS) return falha('Muitos pedidos de código. Tente novamente mais tarde.')
    // O e-mail que o Google não confirma não serve nem para localizar.
    if (!usuarioDaSessao && !identificador && !pendencia.emailVerificado) return falha('Informe o e-mail ou celular da sua conta Vincis.')

    const condicao = !identificador
      ? condicaoEmailIgual(pendencia.email)
      : identificador.tipo === 'email'
        ? condicaoEmailIgual(identificador.valor)
        : condicaoTelefoneIgual(identificador.valor)
    const id = usuarioDaSessao ?? (await localizarConta(tx, condicao))
    const conta = id && id !== 'ambigua' ? await avaliarConta(tx, id) : null
    const destino = conta?.canais.find((c) => c.canal === canal) ?? null
    if (!identificador && !destino) return falha('Não é possível confirmar esta conta por aqui.')

    const identificadorHash = hashIdentificador(
      conta ? `google:conta:${conta.id}` : `google:${identificador?.valor ?? pendencia.email}`,
    )
    const limite = await limiteExcedido(tx, identificadorHash, ip)
    if (limite === 'ip' || (limite && !identificador))
      return falha('Muitos pedidos de código. Tente novamente mais tarde.')

    // Na busca manual, conta inexistente, inapta ou limitada tem a mesma resposta.
    const envio = conta && destino && !limite ? { conta, destino, codigo: gerarCodigoOtp() } : null
    const codigoHash = envio ? hashCodigo(pendencia.id, envio.conta.id, envio.destino, envio.codigo) : null
    await tx
      .update(googlePendencias)
      .set({
        usuarioId: envio?.conta.id ?? null,
        codigoHash,
        codigoEnviadoEm: agora,
        codigoExpiraEm: new Date(agora.getTime() + VALIDADE * 1000),
        tentativas: 0,
        envios: pendencia.envios + 1,
      })
      .where(eq(googlePendencias.id, pendencia.id))
    await registrarEventoAuditoria(
      {
        acao: acoes.googleVinculoSolicitado,
        entidade: 'google_pendencias',
        registroAfetado: pendencia.id,
        usuarioId: envio?.conta.id ?? null,
        origem: 'sistema',
        ip,
        metadados: { canal, resultado: envio ? 'enviar' : 'ignorado', identificadorHash },
      },
      tx,
    )
    return { sucesso: true as const, envio, codigoHash }
  })
  if (!resultado.sucesso) return resultado

  const { envio, codigoHash } = resultado
  // Depois da resposta: o tempo não denuncia se havia conta para receber.
  await executarAposResposta(async () => {
    if (!envio || !codigoHash) return
    const { destino, codigo, conta } = envio
    const saida =
      destino.canal === 'sms'
        ? await enviarSmsCodigoGoogle({ celularNacional: destino.destino, codigo })
        : await enviarEmailCodigoGoogle({ destinatario: destino.destino, nome: conta.nome, codigo })
    if (saida.sucesso) return
    // Código que não saiu não pode valer.
    await db.update(googlePendencias).set({ codigoHash: null }).where(eq(googlePendencias.codigoHash, codigoHash))
    console.error('[GOOGLE_VINCULO] Falha no envio', { canal: destino.canal, motivo: saida.motivo })
  })
  return { sucesso: true, aguardarSegundos: INTERVALO, validadeSegundos: VALIDADE }
}

const CODIGO_INVALIDO = falha('Código incorreto ou expirado. Confira a mensagem ou peça um novo código.')
const CODIGO_BLOQUEADO: FalhaGoogle = {
  ...falha('Muitas tentativas incorretas. Peça um novo código.'),
  bloqueado: true,
}
const NAO_VINCULAVEL: FalhaGoogle = {
  ...falha('Não foi possível vincular esta conta Google. Fale com a Vincis.'),
  recomecar: true,
}

export type SessaoEmitida = { token: string; expiraEm: Date }
export type ResultadoVinculo = { sucesso: true; usuarioId: string; sessao: SessaoEmitida | null } | FalhaGoogle

export async function confirmarCodigoVinculo(
  token: string | undefined,
  codigo: string,
  ip: string | null,
  /** Quem já está conectado continua na mesma sessão. */
  usuarioDaSessao: string | null = null,
): Promise<ResultadoVinculo> {
  try {
    const resultado = await db.transaction(async (tx) => {
      const pendencia = await travarPendencia(tx, token)
      if (!pendencia || (usuarioDaSessao && pendencia.usuarioId !== usuarioDaSessao)) return PENDENCIA_EXPIRADA
      if (!pendencia.codigoEnviadoEm) return falha('Peça um código para continuar.')
      if (pendencia.tentativas >= MAXIMO) return CODIGO_BLOQUEADO

      const { usuarioId, codigoHash, codigoExpiraEm } = pendencia
      let conta: Awaited<ReturnType<typeof avaliarConta>> = null
      if (usuarioId && codigoHash && codigoExpiraEm && codigoExpiraEm > new Date()) {
        // Trava e relê a conta: número trocado ou bloqueio depois do envio vale.
        await tx.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.id, usuarioId)).for('update')
        const atual = await avaliarConta(tx, usuarioId)
        const esperado = Buffer.from(codigoHash)
        const confere = atual?.canais.some((canal) =>
          timingSafeEqual(Buffer.from(hashCodigo(pendencia.id, usuarioId, canal, codigo)), esperado),
        )
        if (confere) conta = atual
      }

      if (!conta) {
        // O erro é gravado antes de liberar a trava. Nada de tentativa extra.
        const tentativas = pendencia.tentativas + 1
        await tx
          .update(googlePendencias)
          .set({ tentativas, ...(tentativas >= MAXIMO ? { codigoHash: null } : {}) })
          .where(eq(googlePendencias.id, pendencia.id))
        await registrarEventoAuditoria(
          {
            acao: acoes.googleVinculoErro,
            entidade: 'google_pendencias',
            registroAfetado: pendencia.id,
            usuarioId,
            origem: 'sistema',
            ip,
          },
          tx,
        )
        return tentativas >= MAXIMO ? CODIGO_BLOQUEADO : CODIGO_INVALIDO
      }

      const identidade = await prepararIdentidadeExterna(tx, conta.id, {
        provedor: 'google',
        emissor: 'https://accounts.google.com',
        sub: pendencia.sub,
        emailProvedor: pendencia.email,
        emailVerificado: pendencia.emailVerificado,
      })
      if (!identidade) return NAO_VINCULAVEL
      const agora = new Date()
      const [vinculo] = await tx
        .insert(identidadesExternas)
        .values({ ...identidade, vinculadoEm: agora, ultimoAcessoEm: agora })
        .returning({ id: identidadesExternas.id })
      await tx
        .update(googlePendencias)
        .set({ concluidaEm: agora, codigoHash: null })
        .where(eq(googlePendencias.id, pendencia.id))
      const sessao = usuarioDaSessao
        ? null
        : ((await criarSessao({ usuarioId: conta.id, ip: ip ?? undefined }, tx)).sessao ?? null)
      if (!sessao && !usuarioDaSessao) throw new Error('Sessão indisponível')
      await registrarEventoAuditoria(
        {
          acao: acoes.googleVinculado,
          entidade: 'usuarios_identidades_externas',
          registroAfetado: vinculo.id,
          usuarioId: conta.id,
          autorId: conta.id,
          origem: 'sistema',
          ip,
        },
        tx,
      )
      return { sucesso: true as const, conta, sessao }
    })
    if (!resultado.sucesso) return resultado

    const { conta, sessao } = resultado
    const email = conta.canais.find((c) => c.canal === 'email')
    // Aviso ao dono: um vínculo que ele não reconhece precisa aparecer para ele.
    if (email)
      await executarAposResposta(async () => {
        const aviso = await enviarEmailAvisoVinculoGoogle({ destinatario: email.destino, nome: conta.nome })
        if (!aviso.sucesso) console.error('[GOOGLE_VINCULO] Falha no aviso', { motivo: aviso.motivo })
      })
    return { sucesso: true, usuarioId: conta.id, sessao }
  } catch (erro) {
    // Duas contas disputando a mesma identidade: o banco decide a vencedora.
    if (violouUnicidade(erro)) return NAO_VINCULAVEL
    throw erro
  }
}
