'use server'

import { createHash } from 'node:crypto'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { sessoesUsuario, tokensUsuario, usuarios } from '@/db/schema'
import { ACOES_AUDITORIA, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import { podeCriarPrimeiraSenha } from '../lib/google/conta-vinculavel'
import { gerarHash } from '../lib/hash-senha'
import { avisarMudancaAcesso } from '../lib/identidades/acesso-conta'
import { ipDaRequisicao } from '../lib/limite-recuperacao'
import { RedefinirSenhaSchema, type RedefinirSenhaDTO } from '../schemas/redefinicao-senha'
import type { ResultadoPadrao } from '../types'

export async function redefinirSenha(dados: RedefinirSenhaDTO): Promise<ResultadoPadrao> {
  const validado = RedefinirSenhaSchema.safeParse(dados)

  if (!validado.success) {
    return {
      sucesso: false,
      mensagem: validado.error.issues[0]?.message ?? 'Dados inválidos',
    }
  }

  const tokenHash = createHash('sha256').update(validado.data.token).digest('hex')

  const ip = await ipDaRequisicao()

  try {
    let primeiraSenhaDe: string | null = null
    const resultado = await db.transaction(async (tx): Promise<ResultadoPadrao> => {
      const [tokenValido] = await tx
        .select({
          id: tokensUsuario.id,
          usuarioId: tokensUsuario.usuarioId,
          status: usuarios.status,
          temSenha: sql<boolean>`${usuarios.senhaHash} is not null`,
        })
        .from(tokensUsuario)
        // Trava também a conta: bloqueio ou troca de canal simultâneos valem.
        .innerJoin(usuarios, eq(usuarios.id, tokensUsuario.usuarioId))
        .where(
          and(
            eq(tokensUsuario.tokenHash, tokenHash),
            eq(tokensUsuario.tipo, 'recuperacao_senha'),
            isNull(tokensUsuario.usadoEm),
            gt(tokensUsuario.expiraEm, new Date()),
          ),
        )
        .limit(1)
        .for('update')

      if (!tokenValido) {
        return {
          sucesso: false,
          mensagem: 'Link inválido ou expirado. Solicite uma nova recuperação de senha.',
        }
      }

      if (
        tokenValido.status === 'bloqueado' ||
        (!tokenValido.temSenha && !(await podeCriarPrimeiraSenha(tx, tokenValido.usuarioId)))
      ) {
        return {
          sucesso: false,
          mensagem: 'Não foi possível redefinir a senha desta conta.',
        }
      }

      const agora = new Date()
      const novoHash = await gerarHash(validado.data.novaSenha)

      await tx
        .update(usuarios)
        .set({ senhaHash: novoHash, updatedAt: agora })
        .where(eq(usuarios.id, tokenValido.usuarioId))

      await tx
        .update(tokensUsuario)
        .set({ usadoEm: agora })
        .where(eq(tokensUsuario.id, tokenValido.id))

      // A troca de senha encerra todas as sessões ativas: se alguém mais tinha
      // acesso à conta, ele é derrubado junto com a senha antiga.
      await tx
        .update(sessoesUsuario)
        .set({ encerradaEm: agora })
        .where(
          and(eq(sessoesUsuario.usuarioId, tokenValido.usuarioId), isNull(sessoesUsuario.encerradaEm)),
        )

      // Conta criada pelo Google ganhou um segundo método de acesso.
      if (!tokenValido.temSenha) {
        await registrarEventoAuditoria(
          {
            acao: ACOES_AUDITORIA.senhaCriada,
            entidade: 'usuarios',
            registroAfetado: tokenValido.usuarioId,
            usuarioId: tokenValido.usuarioId,
            autorId: tokenValido.usuarioId,
            origem: 'sistema',
            ip,
            metadados: { fluxo: 'recuperacao' },
          },
          tx,
        )
        primeiraSenhaDe = tokenValido.usuarioId
      }

      return {
        sucesso: true,
        mensagem: 'Senha redefinida com sucesso',
      }
    })
    if (primeiraSenhaDe) await avisarMudancaAcesso(primeiraSenhaDe, 'senha_criada')
    return resultado
  } catch (error) {
    console.error('[REDEFINIR_SENHA]', { tipo: error instanceof Error ? error.name : 'desconhecido' })
    return {
      sucesso: false,
      mensagem: 'Não foi possível redefinir a senha. Tente novamente.',
    }
  }
}
