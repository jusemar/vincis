import type { ESTAGIOS_QUALIDADE_PERFIL, PESOS_QUALIDADE_PERFIL } from '../constants/qualidade-perfil'

export type CriterioQualidade = keyof typeof PESOS_QUALIDADE_PERFIL
/** O formulário de Meu Perfil sabe abrir o lugar onde cada pendência se resolve. */
export type AtalhoPerfil = { irPara: (chave: CriterioQualidade) => void; verificarCelular?: () => void }
export type EstagioQualidade = (typeof ESTAGIOS_QUALIDADE_PERFIL)[number]['chave']

/** O que a regra precisa saber. Tudo já existe no cadastro. */
export type DadosQualidadePerfil = {
  nome: string
  tipoPrestador: string
  tipoProfissional: string
  cidade: string
  estado: string
  numeroRegistro: string | null
  especialidades: string[]
  formacao: string | null
  avatarUrl: string | null
  fotoDestaqueUrl: string | null
  sobreTexto: string | null
  /** Colaborador só tem página pública, onde o Sobre é editado, com a vitrine ligada. */
  vitrinePublica: boolean
  /** Ativo e público. */
  temServicoPublicado: boolean
  /** Ativo, público e cobrado por hora: é contratado pela agenda. */
  temServicoPorHora: boolean
  /** Já configurou a consultoria alguma vez, mesmo desligada. */
  temAgendaCriada: boolean
  /** Consultoria ligada e com ao menos uma faixa de horário ativa. */
  temAgendaDisponivel: boolean
}

export type CriterioAvaliado = {
  chave: CriterioQualidade
  /** Quanto o critério vale para esta pessoa, de 0 a 10. */
  pontos: number
  atendido: boolean
}

/**
 * Qualidade do **preenchimento** do perfil. Informação privada do dono: não é
 * competência, reputação nem autoridade, e não participa da publicação.
 */
export type QualidadePerfil = {
  /** 0 a 10, com uma casa. */
  nota: number
  /** Sempre `10 - nota`, e sempre a soma dos critérios pendentes. */
  pontosRestantes: number
  estagio: EstagioQualidade
  /** Só os critérios que se aplicam a esta pessoa. */
  criterios: CriterioAvaliado[]
}
