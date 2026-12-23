export type ChaveRequisitoVitrine =
  | 'conta'
  | 'cadastro'
  | 'opcao_vitrine'
  | 'liberacao_gestao'
  | 'identidade_pessoal'

export type RequisitoVitrine = {
  chave: ChaveRequisitoVitrine
  /** O requisito, para a lista de conferência do dono do perfil. */
  rotulo: string
  atendido: boolean
  /** O que o dono faz para cumprir. */
  orientacao: string
  /** Por que o perfil está fora, na linguagem da Gestão. */
  motivoGestao: string
}

export type SituacaoVitrine = {
  /** O perfil aparece na busca pública agora? */
  naVitrine: boolean
  requisitos: RequisitoVitrine[]
  /** Só os não atendidos, na mesma ordem. */
  pendencias: RequisitoVitrine[]
  /** Colaborador que não marcou a exibição pública: é escolha, não esquecimento. */
  foraPorEscolha: boolean
  /** Conta que se apresenta como equipe Vincis: fora da vitrine por regra. */
  equipeVincis: boolean
  /** Sem foto, o perfil é publicado com as iniciais. É sugestão, nunca pendência. */
  semFoto: boolean
  /** Há algo que o dono precisa resolver — é o que liga o aviso do painel. */
  exigeAcaoDoDono: boolean
}

/** Situação do perfil da própria pessoa, com o endereço público dele. */
export type MinhaSituacaoVitrine = SituacaoVitrine & { perfilUrl: string }
