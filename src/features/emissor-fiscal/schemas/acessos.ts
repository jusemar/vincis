import { z } from 'zod'
import { ACOES_FISCAIS, MATRIZ_FISCAL, PAPEIS_FISCAIS } from '../constants/permissoes'

const permissoes = {
  papel: z.enum(PAPEIS_FISCAIS),
  extras: z.array(z.enum(ACOES_FISCAIS)).max(ACOES_FISCAIS.length).default([]),
  validoAte: z.coerce.date().nullable().default(null),
}
type Permissoes = { papel: (typeof PAPEIS_FISCAIS)[number]; extras: (typeof ACOES_FISCAIS)[number][]; validoAte: Date | null }
function conferirPermissoes(dados: Permissoes, ctx: z.RefinementCtx) {
  if (dados.extras.some((acao) => !MATRIZ_FISCAL[dados.papel].opcionais.includes(acao)))
    ctx.addIssue({ code: 'custom', path: ['extras'], message: 'Permissão indisponível para este tipo de acesso.' })
  if (dados.validoAte && dados.validoAte <= new Date())
    ctx.addIssue({ code: 'custom', path: ['validoAte'], message: 'Escolha uma data futura.' })
  if (dados.validoAte && dados.papel === 'proprietario')
    ctx.addIssue({ code: 'custom', path: ['validoAte'], message: 'O acesso do proprietário não tem prazo.' })
}

export const ConvidarAcessoFiscalSchema = z
  .object({ empresaId: z.uuid(), email: z.email('Informe o e-mail da conta Vincis.').trim().toLowerCase(), ...permissoes })
  .superRefine(conferirPermissoes)
export const AlterarAcessoFiscalSchema = z.object({ acessoId: z.uuid(), ...permissoes }).superRefine(conferirPermissoes)
export const ResponderConviteFiscalSchema = z.object({ acessoId: z.uuid(), aceitar: z.boolean() })
export const RevogarAcessoFiscalSchema = z.object({ acessoId: z.uuid() })

/** O que o serviço fiscal informa depois de cada operação (cabeçalho X-Fiscal-Resumo). */
export const ResumoFiscalSchema = z.object({
  cnpj: z.string().regex(/^[0-9A-Z]{12}\d{2}$/),
  razao: z.string().min(1).max(255),
  comprovado: z.boolean(),
  marcas: z
    .array(
      z.object({
        ambiente: z.enum(['restrita', 'producao']),
        serie: z.number().int().min(0).max(49999),
        ultimo: z.number().int().positive(),
      }),
    )
    .max(50),
})
export type ResumoFiscal = z.infer<typeof ResumoFiscalSchema>
