import { randomUUID } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { googlePendencias, identidadesExternas, perfis, tokensUsuario, usuarios, usuariosPerfis } from '@/db/schema'
import { ACOES_AUDITORIA, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { enviarEmailConfirmacao } from '@/integracoes/email/enviar-confirmacao-email'
import { criarSessao } from '../../actions/criar-sessao'
import type { CadastroGoogle } from '../../schemas/google'
import { gerarToken } from '../gerar-token'
import { condicaoTelefoneIgual } from '../telefone-sql'
import { condicaoEmailIgual } from './conta-vinculavel'
import { travarPendencia } from './pendencias'
import { violouUnicidade } from './unicidade'
import { PENDENCIA_EXPIRADA, type FalhaGoogle, type SessaoEmitida } from './vinculacao'

const VALIDADE_CONFIRMACAO_MS = 24 * 3_600_000

export type FalhaCadastroGoogle = FalhaGoogle & { contaExistente?: boolean }
export type ResultadoCadastroGoogle =
  /** `sessao` nula: o e-mail ainda depende do link de confirmação de sempre. */
  | { sucesso: true; usuarioId: string; sessao: SessaoEmitida | null; email: string; emailEnviado: boolean }
  | FalhaCadastroGoogle

const jaExiste = (campo: string): FalhaCadastroGoogle => ({
  sucesso: false,
  mensagem: `${campo} já tem uma conta na Vincis. Confirme que ela é sua para usar o Google.`,
  contaExistente: true,
})

/**
 * Conta nova a partir de uma identidade Google comprovada, sem senha.
 *
 * O tipo de conta segue as mesmas regras do cadastro atual: profissional e
 * colaborador ainda passam pelo cadastro complementar e pela análise.
 */
export async function cadastrarPorGoogle(
  token: string | undefined,
  { nome, whatsapp, perfilTipo }: CadastroGoogle,
  ip: string | null,
): Promise<ResultadoCadastroGoogle> {
  try {
    const resultado = await db.transaction(async (tx) => {
      const pendencia = await travarPendencia(tx, token)
      if (!pendencia) return PENDENCIA_EXPIRADA
      const { email, sub } = pendencia

      const [vinculo] = await tx
        .select({ id: identidadesExternas.id })
        .from(identidadesExternas)
        .where(and(eq(identidadesExternas.sub, sub), isNull(identidadesExternas.revogadoEm)))
        .limit(1)
      if (vinculo) return PENDENCIA_EXPIRADA
      const existe = async (condicao: ReturnType<typeof condicaoEmailIgual>) =>
        (await tx.select({ id: usuarios.id }).from(usuarios).where(condicao).limit(1)).length > 0
      if (await existe(condicaoEmailIgual(email))) return jaExiste('Este e-mail')
      if (await existe(condicaoTelefoneIgual(whatsapp))) return jaExiste('Este celular')

      const [perfil] = await tx.select({ id: perfis.id }).from(perfis).where(eq(perfis.nome, perfilTipo)).limit(1)
      if (!perfil) return { sucesso: false as const, mensagem: 'Tipo de conta indisponível.' }

      const agora = new Date()
      const instante = sql`${agora.toISOString()}::timestamp`
      const confirmado = pendencia.emailAutoritativo
      const usuarioId = randomUUID()
      // Conta sem senha exige um vínculo ativo, e o vínculo exige a conta. As
      // duas linhas precisam nascer na MESMA instrução para o banco aceitar.
      await tx.execute(sql`
        with conta as (
          insert into usuarios (id, nome, email, whatsapp, senha_hash, status, email_verificado, email_verificado_em, created_at, updated_at)
          values (${usuarioId}, ${nome}, ${email}, ${whatsapp}, null, ${confirmado ? 'ativo' : 'pendente_email'}::usuario_status,
            ${confirmado}, ${confirmado ? instante : sql`null`}, ${instante}, ${instante})
          returning id
        )
        insert into usuarios_identidades_externas (usuario_id, provedor, emissor, sub, email_provedor, email_verificado, vinculado_em, ultimo_acesso_em)
        select id, 'google', 'https://accounts.google.com', ${sub}, ${email}, ${pendencia.emailVerificado}, ${instante}, ${confirmado ? instante : sql`null::timestamp`}
        from conta`)
      await tx.insert(usuariosPerfis).values({ usuarioId, perfilId: perfil.id })
      await tx.update(googlePendencias).set({ concluidaEm: agora, codigoHash: null }).where(eq(googlePendencias.id, pendencia.id))
      await registrarEventoAuditoria(
        {
          acao: ACOES_AUDITORIA.contaCriadaPorGoogle,
          entidade: 'usuarios',
          registroAfetado: usuarioId,
          usuarioId,
          autorId: usuarioId,
          origem: 'sistema',
          ip,
          metadados: { perfilTipo, emailConfirmadoPeloGoogle: confirmado },
        },
        tx,
      )
      if (confirmado) {
        const { sessao } = await criarSessao({ usuarioId, ip: ip ?? undefined }, tx)
        if (!sessao) throw new Error('Sessão indisponível')
        return { sucesso: true as const, usuarioId, email, sessao, confirmacao: null }
      }
      const { token: segredo, hash } = gerarToken()
      const [registro] = await tx
        .insert(tokensUsuario)
        .values({
          usuarioId,
          tipo: 'confirmacao_email',
          tokenHash: hash,
          createdAt: agora,
          expiraEm: new Date(agora.getTime() + VALIDADE_CONFIRMACAO_MS),
        })
        .returning({ id: tokensUsuario.id })
      return { sucesso: true as const, usuarioId, email, sessao: null, confirmacao: { id: registro.id, token: segredo } }
    })
    if (!resultado.sucesso) return resultado

    const { usuarioId, email, sessao, confirmacao } = resultado
    let emailEnviado = false
    if (confirmacao) {
      emailEnviado = (await enviarEmailConfirmacao({ destinatario: email, nome, token: confirmacao.token })).sucesso
      if (!emailEnviado)
        await db.update(tokensUsuario).set({ usadoEm: new Date() }).where(eq(tokensUsuario.id, confirmacao.id))
    }
    return { sucesso: true, usuarioId, sessao, email, emailEnviado }
  } catch (erro) {
    // Corrida com outro cadastro do mesmo e-mail, celular ou conta Google.
    if (violouUnicidade(erro)) return jaExiste('Este e-mail ou celular')
    throw erro
  }
}
