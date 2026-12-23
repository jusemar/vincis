/**
 * Permissões do emissor de NFS-e, sem dependência de banco: tela e servidor
 * decidem com a mesma tabela.
 *
 * As ações formam o contrato com o serviço fiscal independente
 * (arquivo autorizacao.ts daquele serviço), que confere cada operação
 * outra vez. `conceder` e `auditoria` só existem na Vincis.
 *
 * Nenhum perfil geral da plataforma aparece aqui, nem o Gestor Vincis: acesso
 * fiscal nasce apenas de um registro ativo em `emissor_acessos`.
 */
export const ACOES_FISCAIS = [
  'ver',
  'baixar',
  'rascunhos',
  'clientes',
  'servicos',
  'emitir',
  'cancelar',
  'substituir',
  'configurar',
  'verCertificado',
  'certificado',
  'ativar',
  'conceder',
  'auditoria',
] as const
export type AcaoFiscal = (typeof ACOES_FISCAIS)[number]

export const PAPEIS_FISCAIS = ['proprietario', 'administrador', 'contador', 'emissor', 'consulta'] as const
export type PapelFiscal = (typeof PAPEIS_FISCAIS)[number]

type Regra = { padrao: readonly AcaoFiscal[]; opcionais: readonly AcaoFiscal[] }

/** `opcionais`: só valem quando quem concede o acesso liga cada uma. */
export const MATRIZ_FISCAL: Record<PapelFiscal, Regra> = {
  proprietario: { padrao: ACOES_FISCAIS, opcionais: [] },
  administrador: { padrao: ACOES_FISCAIS, opcionais: [] },
  contador: {
    padrao: ['ver', 'baixar', 'rascunhos', 'clientes', 'servicos', 'verCertificado'],
    opcionais: ['emitir', 'cancelar', 'substituir', 'configurar', 'certificado', 'auditoria'],
  },
  emissor: {
    padrao: ['ver', 'baixar', 'rascunhos', 'clientes', 'emitir', 'verCertificado'],
    opcionais: ['servicos', 'cancelar', 'substituir'],
  },
  consulta: { padrao: ['ver'], opcionais: ['baixar'] },
}

export const ROTULOS_PAPEL_FISCAL: Record<PapelFiscal, string> = {
  proprietario: 'Proprietário',
  administrador: 'Administrador',
  contador: 'Contador',
  emissor: 'Emissor de notas',
  consulta: 'Somente consulta',
}

/** Exibido antes de aceitar ou conceder qualquer acesso. */
export const AVISO_AUTORIZACAO_INTERNA =
  'Este acesso vale somente dentro da Vincis. Ele não é uma procuração e não substitui a autorização legal exigida pela prefeitura ou pela Receita Federal.'

export const DIAS_CONVITE_FISCAL = 7
