import { and, eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import {
  consultoriaConfiguracoes,
  consultoriaDisponibilidades,
  perfisProfissionais,
  servicos,
  usuarios,
} from '@/db/schema'
import { obterPrestadorSessao } from '@/features/usuarios/lib/obter-prestador-sessao'
import { avaliarQualidadePerfil } from '../lib/qualidade-perfil'
import type { QualidadePerfil } from '../types/qualidade-perfil'

/**
 * Qualidade do perfil de **quem está logado**.
 *
 * Privada por construção: não recebe identificador, então não existe como pedir
 * a nota de outra pessoa. Visitante, cliente e prestador não habilitado recebem
 * `null`. Nenhuma consulta pública deve importar este arquivo — há teste para
 * isso em `tests/qualidade-perfil.test.ts`.
 *
 * Só leitura, e só do que a regra usa.
 */
export async function obterMinhaQualidadePerfil(): Promise<QualidadePerfil | null> {
  const prestador = await obterPrestadorSessao()
  if (!prestador) return null
  const { usuarioId } = prestador

  const [[perfil], publicados, agenda] = await Promise.all([
    db
      .select({
        nome: usuarios.nome,
        tipoPrestador: perfisProfissionais.tipoPrestador,
        tipoProfissional: perfisProfissionais.tipoProfissional,
        cidade: perfisProfissionais.cidade,
        estado: perfisProfissionais.estado,
        numeroRegistro: perfisProfissionais.numeroRegistro,
        especialidades: perfisProfissionais.especialidades,
        formacao: perfisProfissionais.formacao,
        avatarUrl: perfisProfissionais.avatarUrl,
        fotoDestaqueUrl: perfisProfissionais.fotoDestaqueUrl,
        sobreTexto: perfisProfissionais.sobreTexto,
        vitrinePublica: perfisProfissionais.vitrinePublica,
      })
      .from(usuarios)
      .innerJoin(perfisProfissionais, eq(perfisProfissionais.usuarioId, usuarios.id))
      .where(eq(usuarios.id, usuarioId))
      .limit(1),
    db
      .selectDistinct({ modeloPreco: servicos.modeloPreco })
      .from(servicos)
      .where(and(eq(servicos.prestadorId, usuarioId), eq(servicos.ativo, true), eq(servicos.publico, true))),
    // Junção à esquerda: a consultoria sem horários ainda conta como criada.
    db
      .select({ ativa: consultoriaConfiguracoes.ativa, faixaId: consultoriaDisponibilidades.id })
      .from(consultoriaConfiguracoes)
      .leftJoin(
        consultoriaDisponibilidades,
        and(
          eq(consultoriaDisponibilidades.configuracaoId, consultoriaConfiguracoes.id),
          eq(consultoriaDisponibilidades.ativo, true),
        ),
      )
      .where(eq(consultoriaConfiguracoes.prestadorId, usuarioId))
      .limit(1),
  ])
  if (!perfil) return null

  return avaliarQualidadePerfil({
    ...perfil,
    temServicoPublicado: publicados.length > 0,
    temServicoPorHora: publicados.some(({ modeloPreco }) => modeloPreco === 'por_hora'),
    temAgendaCriada: agenda.length > 0,
    temAgendaDisponivel: agenda.some(({ ativa, faixaId }) => ativa && faixaId !== null),
  })
}
