/** O Drizzle embrulha o erro do PostgreSQL em `cause`. */
export function violouUnicidade(erro: unknown): boolean {
  for (let atual = erro, i = 0; atual && typeof atual === 'object' && i < 4; i++) {
    if ('code' in atual && atual.code === '23505') return true
    atual = 'cause' in atual ? atual.cause : null
  }
  return false
}
