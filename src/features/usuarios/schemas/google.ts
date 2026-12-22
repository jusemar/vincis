import { z } from 'zod'
import { emailSchema, nomeSchema, whatsappSchema } from './base'

/** Os mesmos tipos de conta das telas de cadastro. Gestor nunca é uma opção. */
const perfilTipo = z.enum(['cliente', 'profissional', 'colaborador'])

export const CadastroGoogleSchema = z
  .object({
    nome: z.string().trim().max(255).pipe(nomeSchema),
    whatsapp: whatsappSchema,
    perfilTipo,
  })
  .strict()

/**
 * Tipo escolhido antes de ir ao Google. Só adianta a tela seguinte: quem cria a
 * conta é o formulário final, validado de novo. Valor desconhecido é ignorado.
 */
export const lerTipoConta = (valor: unknown) => perfilTipo.safeParse(valor).data ?? null

const canal = z.enum(['sms', 'email'])

/** `identificador` só LOCALIZA a conta. O código vai para o canal já verificado. */
export const PedidoCodigoGoogleSchema = z
  .object({
    canal,
    identificador: z
      .union([
        emailSchema.transform((valor) => ({ tipo: 'email' as const, valor: valor.toLowerCase() })),
        whatsappSchema.transform((valor) => ({ tipo: 'celular' as const, valor })),
      ])
      .optional(),
  })
  .strict()

export const CodigoGoogleSchema = z.object({ codigo: z.string().regex(/^\d{6}$/) }).strict()

export type CanalGoogle = z.infer<typeof canal>
export type PedidoCodigoGoogle = z.infer<typeof PedidoCodigoGoogleSchema>
export type CadastroGoogle = z.infer<typeof CadastroGoogleSchema>
