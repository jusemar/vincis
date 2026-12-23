import { describe, expect, it } from 'vitest'
import { PerfilColaboradorSchema } from '@/features/usuarios/schemas/perfil-colaborador'
import { PerfilProfissionalSchema } from '@/features/usuarios/schemas/perfil-profissional'
import { VitrineProfissionalSchema } from '@/features/usuarios/schemas/vitrine-profissional'
import { LIMITES_TEXTO_PERFIL, MENSAGENS_LIMITE_PERFIL } from '@/features/usuarios/constants/limites-texto-perfil'

/** Os mesmos schemas validam o formulário e as actions de servidor. */
type Schema = { safeParse: (v: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }
const erroDe = (schema: Schema, campo: string, valor: string) =>
  schema.safeParse({ [campo]: valor }).error?.issues.find((i) => i.path[0] === campo)?.message

describe('limites dos textos do perfil', () => {
  it('são 150, 60 e 500', () => {
    expect(LIMITES_TEXTO_PERFIL).toEqual({ apresentacao: 150, sobreTitulo: 60, sobreTexto: 500 })
  })

  it.each([
    ['cadastro profissional', PerfilProfissionalSchema, 'apresentacao'],
    ['cadastro do colaborador', PerfilColaboradorSchema, 'apresentacao'],
    ['edição do perfil público', VitrineProfissionalSchema, 'apresentacao'],
    ['edição do perfil público', VitrineProfissionalSchema, 'sobreTitulo'],
    ['edição do perfil público', VitrineProfissionalSchema, 'sobreTexto'],
  ] as const)('%s: %#', (_, schema, campo) => {
    const limite = LIMITES_TEXTO_PERFIL[campo]
    const s = schema as unknown as Schema
    expect(erroDe(s, campo, 'á'.repeat(limite))).toBeUndefined()
    expect(erroDe(s, campo, `  ${'a'.repeat(limite)}\n`)).toBeUndefined()
    expect(erroDe(s, campo, 'a'.repeat(limite + 1))).toBe(MENSAGENS_LIMITE_PERFIL[campo])
    expect(erroDe(s, campo, '')).toBeUndefined()
  })
})
