// A versão anterior gravava uma cópia do cookie. Ela nunca autentica,
// nem mesmo quando o cookie expira ou o navegador bloqueia o armazenamento.
export function removerSessaoLegada() {
  try {
    localStorage.removeItem('vincis_sessao')
  } catch {
    // Armazenamento indisponível não impede o uso do cookie HttpOnly.
  }
}
