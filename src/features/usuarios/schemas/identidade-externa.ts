import { z } from 'zod'

// Apenas o contrato de persistência. Não autentica um token nem confia em
// dados do navegador. A futura integração deverá comprovar a identidade antes.
export const IdentidadeExternaSchema = z
  .object({
    provedor: z.literal('google'),
    emissor: z
      .enum(['accounts.google.com', 'https://accounts.google.com'])
      .transform(() => 'https://accounts.google.com'),
    sub: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[!-~]+$/),
    emailProvedor: z.string().trim().toLowerCase().email().max(255).nullable(),
    emailVerificado: z.boolean(),
  })
  .strict()
  .refine((dados) => !dados.emailVerificado || dados.emailProvedor !== null)

export const FinalidadeOauthSchema = z.union([
  z.object({ finalidade: z.enum(['login', 'cadastro']) }).strict(),
  z.object({ finalidade: z.literal('vinculacao'), usuarioId: z.string().uuid() }).strict(),
])
