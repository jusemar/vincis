import type { LoginDTO } from '../schemas/login'

/**
 * Tipo da pessoa, gravado em `usuarios_perfis`.
 *
 * `contador` e `advogado` são nomes legados do catálogo — o cadastro atual grava
 * `profissional` para qualquer profissional regulamentado. `colaborador` é o
 * prestador com conhecimento técnico sem habilitação regulamentada.
 */
export type PerfilTipo =
  | 'cliente'
  | 'contador'
  | 'advogado'
  | 'profissional'
  | 'colaborador'
  | 'gestor_vincis'

export type UsuarioStatus = 'pendente_email' | 'ativo' | 'bloqueado'

export type ResultadoPadrao = {
  sucesso: boolean
  mensagem: string
}

export type DadosUsuario = {
  id: string
  nome: string
  /** Nulo nas contas criadas só com celular. */
  email: string | null
  whatsapp: string | null
  status: UsuarioStatus
  perfilTipo: PerfilTipo
  createdAt: Date
}

export type TokenTipo = 'confirmacao_email' | 'recuperacao_senha' | 'convite_empresa'

export type DadosToken = {
  token: string
  expiraEm: Date
}

export type DadosUsuarioAutenticado = {
  id: string
  nome: string
  /** Nulo nas contas criadas só com celular. */
  email: string | null
  whatsapp: string | null
  status: UsuarioStatus
  perfilTipo: PerfilTipo
  /**
   * A conta administra a plataforma. É uma capacidade somada ao `perfilTipo`,
   * e não um valor dele — Gestor continua sendo Profissional ou Cliente.
   */
  ehGestor: boolean
  /**
   * A conta exerce atividade contábil (ou administra a plataforma) — o que
   * decide se a Central Fiscal aparece no menu. Nunca autoriza nada: cada rota
   * e cada action conferem no servidor.
   */
  elegivelCentralFiscal: boolean
  /**
   * Contador parceiro da Vincis (contabilidade, `modelo_contratacao = vincis`)
   * — decide o item "Meus clientes Vincis" no menu. Nunca autoriza nada: a
   * rota confere no servidor.
   */
  contadorParceiroVincis: boolean
  /**
   * O emissor de NFS-e já está liberado para esta conta — decide o item
   * "Emitir nota fiscal" no cabeçalho antes da abertura ao público. Nunca
   * autoriza nada: o emissor confere a conta a cada pedido.
   */
  emissorFiscalLiberado: boolean
}

export type ResultadoLogin = ResultadoPadrao & {
  usuario?: DadosUsuarioAutenticado
  destino?: string
}

export type DadosSessao = {
  token: string
  expiraEm: Date
}

export type ResultadoSessao = ResultadoPadrao & {
  sessao?: DadosSessao
}

export type AuthContextType = {
  usuario: DadosUsuarioAutenticado | null
  estaCarregando: boolean
  estaAutenticado: boolean
  /**
   * A conferência da sessão não pôde ser feita — rede fora, servidor sem
   * resposta. Não é o mesmo que sessão inválida: o token continua guardado e
   * a tela pode oferecer "tentar novamente" em vez de deslogar quem estava
   * legitimamente autenticado.
   */
  erroSessao: boolean
  login: (dados: LoginDTO) => Promise<ResultadoLogin>
  logout: () => Promise<ResultadoPadrao>
  refreshSession: () => Promise<void>
}

export type { LoginDTO }
