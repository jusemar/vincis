import bcrypt from 'bcryptjs'

const SALT_ROUNDS = 10

export async function gerarHash(senha: string): Promise<string> {
  return bcrypt.hash(senha, SALT_ROUNDS)
}

export async function compararHash(senha: string, hash: string | null): Promise<boolean> {
  // Um vínculo externo não é uma senha local. Nunca envie NULL ao bcrypt.
  if (!hash) return false
  return bcrypt.compare(senha, hash)
}
