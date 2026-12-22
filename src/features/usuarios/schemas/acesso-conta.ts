import { z } from 'zod'
import { senhaSchema } from './base'

export const PedidoCodigoSenhaSchema = z.object({ canal: z.enum(['sms', 'email']) }).strict()

export const CriarSenhaSchema = z
  .object({
    codigo: z.string().regex(/^\d{6}$/, 'Digite os 6 números do código.'),
    // O bcrypt ignora o que passa de 72 bytes: melhor recusar do que cortar.
    novaSenha: senhaSchema.refine((s) => Buffer.byteLength(s) <= 72, 'Use uma senha mais curta.'),
  })
  .strict()

export const DesvincularGoogleSchema = z.object({ senha: z.string().min(1, 'Informe sua senha.').max(200) }).strict()
