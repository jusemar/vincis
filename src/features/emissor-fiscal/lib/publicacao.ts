import { configuracaoPonte } from './ponte'

/**
 * Etapas da publicação, decididas só por variáveis do servidor:
 * 1. sem a ponte configurada, o emissor não existe fora do computador de desenvolvimento;
 * 2. com a ponte, entram apenas as contas de `NFSE_CONVIDADOS`, e o site não mostra o emissor;
 * 3. com `NFSE_PUBLICO=sim`, qualquer conta Vincis ativa usa o emissor da própria empresa.
 */
const desenvolvimento = () => process.env.NODE_ENV === 'development'
const publico = () => process.env.NFSE_PUBLICO === 'sim'

/** Menu, rodapé e indicações no site. */
export const emissorAnunciado = () => desenvolvimento() || (publico() && configuracaoPonte() !== null)

/** Página de apresentação. Antes da abertura ao público, só abre por quem conhece o endereço. */
export const emissorInstalado = () => desenvolvimento() || configuracaoPonte() !== null

/** Conferido a cada pedido: retirar alguém da lista ou fechar a abertura vale na publicação seguinte. */
export function contaLiberada(email: string | null | undefined): boolean {
  if (publico()) return true
  const convidados = (process.env.NFSE_CONVIDADOS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  return Boolean(email) && convidados.includes(email!.toLowerCase())
}

/** Item do menu para a conta convidada, antes da abertura. Decide o que aparece; cada pedido confere de novo. */
export const emissorNoMenuDaConta = (email: string | null | undefined): boolean =>
  configuracaoPonte() !== null && contaLiberada(email)

/**
 * Acesso de outras pessoas à empresa (contador, funcionário, equipe). Pronto no
 * servidor e desligado na primeira versão, que é só de autoatendimento.
 */
export const acessosDeTerceirosLigados = () => process.env.NFSE_ACESSOS_TERCEIROS === 'sim'
