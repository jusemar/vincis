import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import { db } from '@/db/connection'
import { emissorAcessos, emissorEmpresas, emissorMarcas, empresas } from '@/db/schema'
import { ACOES_AUDITORIA, registrarEventoAuditoria } from '@/features/auditoria/lib/registrar-evento'
import type { ResumoFiscal } from '../schemas/acessos'

const NOME_PROVISORIO = 'Empresa sem cadastro fiscal'

/**
 * Abre o espaço de uma empresa nova. Reaproveita o que a pessoa já abriu e não
 * preencheu, para que voltar à tela não acumule registros vazios.
 */
export async function abrirEmpresaFiscal(usuarioId: string, ip: string | null): Promise<string> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'emissor-empresa:' + usuarioId}))`)
    const [aberta] = await tx
      .select({ id: emissorEmpresas.empresaId })
      .from(emissorEmpresas)
      .innerJoin(emissorAcessos, and(eq(emissorAcessos.empresaId, emissorEmpresas.empresaId), eq(emissorAcessos.usuarioId, usuarioId), eq(emissorAcessos.status, 'ativo')))
      .where(and(eq(emissorEmpresas.criadaPorId, usuarioId), isNull(emissorEmpresas.cnpj)))
      .limit(1)
    if (aberta) return aberta.id
    const [{ id }] = await tx.insert(empresas).values({ nome: NOME_PROVISORIO, tipo: 'cliente' }).returning({ id: empresas.id })
    await tx.insert(emissorEmpresas).values({ empresaId: id, criadaPorId: usuarioId })
    const [acesso] = await tx
      .insert(emissorAcessos)
      .values({ empresaId: id, usuarioId, papel: 'proprietario', status: 'ativo', concedidoPorId: usuarioId, respondidoEm: new Date() })
      .returning({ id: emissorAcessos.id })
    await registrarEventoAuditoria(
      { acao: ACOES_AUDITORIA.empresaFiscalAberta, entidade: 'emissor_acessos', registroAfetado: acesso.id, autorId: usuarioId, usuarioId, empresaId: id, origem: 'sistema', ip },
      tx,
    )
    return id
  })
}

/** O CNPJ já comprovado por outra empresa. Quem tenta importar o certificado dele precisa pedir acesso. */
export async function cnpjComprovadoPorOutra(empresaId: string, cnpj: string): Promise<boolean> {
  const [outra] = await db
    .select({ id: emissorEmpresas.empresaId })
    .from(emissorEmpresas)
    .where(and(eq(emissorEmpresas.cnpj, cnpj), eq(emissorEmpresas.situacao, 'comprovada'), ne(emissorEmpresas.empresaId, empresaId)))
    .limit(1)
  return Boolean(outra)
}

/**
 * Guarda o que o serviço fiscal informou. Pode repetir sem efeito: a marca de
 * numeração só cresce e um CNPJ comprovado nunca é trocado.
 */
export async function registrarResumoFiscal(empresaId: string, usuarioId: string, resumo: ResumoFiscal, ip: string | null): Promise<void> {
  await db.transaction(async (tx) => {
    const [atual] = await tx.select().from(emissorEmpresas).where(eq(emissorEmpresas.empresaId, empresaId)).for('update')
    if (!atual) return
    const comprovada = atual.situacao === 'comprovada'
    if (comprovada && atual.cnpj !== resumo.cnpj) throw new Error('CNPJ_DIVERGENTE')
    const comprovar = !comprovada && resumo.comprovado
    if (comprovar || (!comprovada && atual.cnpj !== resumo.cnpj)) {
      const agora = new Date()
      await tx
        .update(emissorEmpresas)
        .set({ cnpj: resumo.cnpj, updatedAt: agora, ...(comprovar ? { situacao: 'comprovada', comprovadaEm: agora, comprovadaPorId: usuarioId } : {}) })
        .where(eq(emissorEmpresas.empresaId, empresaId))
    }
    // Um escritório já cadastrado mantém o próprio nome. Só o registro aberto pelo emissor acompanha a razão social.
    await tx
      .update(empresas)
      .set({ nome: resumo.razao, tipoIdentificacaoFiscal: 'cnpj', identificacaoFiscal: resumo.cnpj, updatedAt: new Date() })
      .where(and(eq(empresas.id, empresaId), eq(empresas.tipo, 'cliente'), sql`(${empresas.nome}, ${empresas.identificacaoFiscal}) is distinct from (${resumo.razao}, ${resumo.cnpj})`))
    if (comprovar)
      await registrarEventoAuditoria(
        { acao: ACOES_AUDITORIA.empresaFiscalComprovada, entidade: 'emissor_acessos', registroAfetado: empresaId, autorId: usuarioId, empresaId, origem: 'sistema', ip, metadados: { metodo: 'certificado_a1' } },
        tx,
      )
    for (const marca of resumo.marcas)
      await tx
        .insert(emissorMarcas)
        .values({ empresaId, ...marca })
        .onConflictDoUpdate({
          target: [emissorMarcas.empresaId, emissorMarcas.ambiente, emissorMarcas.serie],
          set: { ultimo: marca.ultimo, updatedAt: new Date() },
          setWhere: sql`${emissorMarcas.ultimo} < ${marca.ultimo}`,
        })
  })
}
