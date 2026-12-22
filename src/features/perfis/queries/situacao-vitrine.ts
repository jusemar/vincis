import { eq } from 'drizzle-orm'
import { db } from '@/db/connection'
import { perfisProfissionais, usuarios } from '@/db/schema'
import { avaliarSituacaoVitrine } from '@/features/profissionais/lib/situacao-vitrine'
import type { MinhaSituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'
import { caminhoDoPerfilPublico } from '../constants/rotas-perfil'

/**
 * Por que o perfil está (ou não) na vitrine — para orientar o **dono**.
 *
 * Só leitura. O motivo interno que a Gestão escreve ao ocultar um perfil não
 * é sequer selecionado: o dono só sabe que foi retirado.
 */
export async function obterSituacaoVitrineDoPerfil(prestadorId: string): Promise<MinhaSituacaoVitrine | null> {
  const [linha] = await db
    .select({
      statusConta: usuarios.status,
      emailVerificado: usuarios.emailVerificado,
      whatsappVerificado: usuarios.whatsappVerificado,
      identidadePublica: usuarios.identidadePublica,
      slugPublico: perfisProfissionais.slugPublico,
      perfil: {
        tipoPrestador: perfisProfissionais.tipoPrestador,
        statusAnalise: perfisProfissionais.statusAnalise,
        vitrinePublica: perfisProfissionais.vitrinePublica,
        avatarUrl: perfisProfissionais.avatarUrl,
        fotoDestaqueUrl: perfisProfissionais.fotoDestaqueUrl,
        ocultoVitrineEm: perfisProfissionais.ocultoVitrineEm,
      },
    })
    .from(usuarios)
    .innerJoin(perfisProfissionais, eq(perfisProfissionais.usuarioId, usuarios.id))
    .where(eq(usuarios.id, prestadorId))
    .limit(1)
  if (!linha) return null
  const { slugPublico, ...dados } = linha
  return { ...avaliarSituacaoVitrine(dados), perfilUrl: caminhoDoPerfilPublico(prestadorId, slugPublico) }
}
