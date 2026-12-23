import { and, eq, isNotNull, ne, notExists, notLike, sql, type SQL } from 'drizzle-orm'
import { db } from '@/db/connection'
import {
  oportunidadeDispensas,
  oportunidadePropostas,
  oportunidades,
  perfisProfissionais,
  usuarios,
} from '@/db/schema'
import type { ExecutorDb } from '@/features/atendimentos/lib/executor'
import {
  CANAIS_ENVIO,
  EVENTOS_ENVIO,
  ROTA_CANCELAR_AVISOS,
  type CanalEnvio,
} from '@/features/notificacoes/constants/envios'
import { configuracaoEmailAvisos } from '@/features/notificacoes/lib/configuracao-email'
import { enfileirarEnvios } from '@/features/notificacoes/lib/fila-envios'
import { condicaoAvisoAtivo } from '@/features/notificacoes/lib/preferencias'
import { DOMINIO_CONTAS_DEMONSTRACAO } from '@/features/profissionais/constants/indexacao'
import { separarNomeDeTratamento } from '@/features/usuarios/lib/nome-de-tratamento'
import { montarEmailNovaOportunidade } from '@/integracoes/email/modelo-nova-oportunidade'
import { rotaDaOportunidade } from '../constants/rotas'
import type { CategoriaOportunidade } from '../constants/oportunidade'
import { condicaoPrestadorCompativel } from './compatibilidade'
import { resumirParaEmail } from './resumo-para-email'
import { condicaoOportunidadeAtiva } from './vigencia-sql'

const EVENTO = EVENTOS_ENVIO.novaOportunidade

/** Domínios que nunca têm caixa postal (RFC 2606), usados em contas de teste. */
const DOMINIOS_RESERVADOS = '(\\.(local|localhost|test|teste|invalid|example)|[@.]example\\.(com|net|org))$'

/** Pode receber o aviso por este canal: escolha da pessoa e contato confirmado. */
function condicaoAlcancavel(canal: CanalEnvio, incluirDemonstracao: boolean): SQL {
  return and(
    condicaoAvisoAtivo(EVENTO, canal),
    eq(usuarios.emailVerificado, true),
    isNotNull(usuarios.email),
    // Demonstração e domínios reservados: escrever para eles só gera devolução.
    incluirDemonstracao
      ? undefined
      : and(
          notLike(usuarios.email, `%@${DOMINIO_CONTAS_DEMONSTRACAO}`),
          sql`${usuarios.email} !~* ${DOMINIOS_RESERVADOS}`,
        ),
  ) as SQL
}

/**
 * Põe na fila os avisos de uma oportunidade **pública**, na transação dela.
 *
 * Quem recebe é a mesma regra do sino e da lista (`condicaoPrestadorCompativel`);
 * aqui só entra o que é do canal. Com os avisos desligados, nada é gravado.
 */
export async function enfileirarAvisosDaOportunidade(
  tx: ExecutorDb,
  oportunidade: { id: string; categoria: CategoriaOportunidade; clienteUsuarioId: string },
) {
  const config = configuracaoEmailAvisos()
  if (!config) return
  const canal = CANAIS_ENVIO.email

  const destinatarios = await tx
    .select({ id: usuarios.id })
    .from(perfisProfissionais)
    .innerJoin(usuarios, eq(usuarios.id, perfisProfissionais.usuarioId))
    .where(
      and(
        condicaoPrestadorCompativel(oportunidade.categoria),
        condicaoAlcancavel(canal, config.modo === 'simulado'),
        ne(usuarios.id, oportunidade.clienteUsuarioId),
      ),
    )
  await enfileirarEnvios(tx, {
    destinatarios: destinatarios.map(({ id }) => id),
    evento: EVENTO,
    canal,
    recursoId: oportunidade.id,
  })
}

/**
 * Reconfere tudo no instante do envio e monta a mensagem.
 *
 * Entre a publicação e a entrega podem passar horas: a oportunidade pode ter
 * fechado, a pessoa pode ter cancelado o aviso, perdido a habilitação ou já ter
 * respondido. Nesses casos devolve o motivo e nada sai.
 */
export async function prepararEmailNovaOportunidade(
  envio: { destinatarioId: string; recursoId: string },
  config: { appUrl: string; modo: 'simulado' | 'resend' },
  tokenCancelamento: string,
) {
  const [oportunidade] = await db
    .select({
      id: oportunidades.id,
      categoria: oportunidades.categoria,
      especialidades: oportunidades.especialidades,
      descricao: oportunidades.descricao,
      abrangencia: oportunidades.abrangencia,
      clienteUsuarioId: oportunidades.clienteUsuarioId,
      clienteNome: usuarios.nome,
    })
    .from(oportunidades)
    .innerJoin(usuarios, eq(usuarios.id, oportunidades.clienteUsuarioId))
    .where(
      and(
        eq(oportunidades.id, envio.recursoId),
        eq(oportunidades.visibilidade, 'publica'),
        condicaoOportunidadeAtiva(),
      ),
    )
    .limit(1)
  if (!oportunidade) return { cancelar: 'oportunidade_indisponivel' }

  const respondida = (tabela: typeof oportunidadePropostas | typeof oportunidadeDispensas) =>
    notExists(
      db
        .select({ um: sql`1` })
        .from(tabela)
        .where(and(eq(tabela.oportunidadeId, oportunidade.id), eq(tabela.prestadorId, usuarios.id))),
    )
  const [destinatario] = await db
    .select({ nome: usuarios.nome, email: usuarios.email })
    .from(usuarios)
    .innerJoin(perfisProfissionais, eq(perfisProfissionais.usuarioId, usuarios.id))
    .where(
      and(
        eq(usuarios.id, envio.destinatarioId),
        ne(usuarios.id, oportunidade.clienteUsuarioId),
        condicaoPrestadorCompativel(oportunidade.categoria as CategoriaOportunidade),
        condicaoAlcancavel(CANAIS_ENVIO.email, config.modo === 'simulado'),
        respondida(oportunidadePropostas),
        respondida(oportunidadeDispensas),
      ),
    )
    .limit(1)
  if (!destinatario?.email) return { cancelar: 'destinatario_nao_elegivel' }

  const linkCancelamento = new URL(ROTA_CANCELAR_AVISOS, config.appUrl)
  linkCancelamento.searchParams.set('token', tokenCancelamento)
  return {
    destinatario: destinatario.email,
    ...montarEmailNovaOportunidade({
      nome: separarNomeDeTratamento(destinatario.nome).tratamentoComNome,
      ...resumirParaEmail(oportunidade),
      linkOportunidade: new URL(rotaDaOportunidade(oportunidade.id), config.appUrl).toString(),
      linkCancelamento: linkCancelamento.toString(),
      origem: new URL(config.appUrl).origin,
    }),
  }
}
