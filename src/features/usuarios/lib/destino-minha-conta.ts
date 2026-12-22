/** Onde fica "Minha conta" de quem entra em `destino`. */
export function destinoMinhaConta(destino: string): string {
  if (destino.startsWith('/cliente')) return '/cliente/conta'
  if (destino.startsWith('/admin')) return '/admin?pagina=profile'
  // Cadastro profissional ainda em análise: não há "Minha conta" para abrir.
  return destino
}
