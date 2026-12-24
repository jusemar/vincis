import { z } from "zod";
import { LIMITES_TEXTO_PERFIL, MENSAGENS_LIMITE_PERFIL } from "../constants/limites-texto-perfil";
import { REGIMES_TRIBUTARIOS, apresentacaoDoPerfil } from "./perfil-profissional";

/**
 * Whitelist da edição inline do perfil público (vitrine).
 *
 * Deliberadamente menor que `PerfilProfissionalSchema`: aqui não existe
 * `tipoProfissional`, `numeroRegistro`, `telefoneContato` nem qualquer campo
 * do cadastro regulamentado — só o que aparece na página pública e pertence ao
 * próprio profissional editar sem reabrir análise. Qualquer chave fora deste
 * schema é descartada pelo `safeParse`, nunca chega perto do `update`.
 */

const listaDeStrings = (maxItens: number, maxCadaItem: number) =>
  z
    .array(z.string().trim().min(1).max(maxCadaItem))
    .max(maxItens)
    .default([]);

const anoAtual = new Date().getFullYear();

export const VitrineProfissionalSchema = z.object({
  /**
   * A descrição para buscadores é editada em Meu Perfil, não na página pública.
   * Ausente = não mexer: quem salva a vitrine nunca apaga o texto gravado.
   */
  apresentacao: apresentacaoDoPerfil.optional(),
  especialidades: listaDeStrings(30, 80),
  certificacoes: listaDeStrings(30, 120),
  formacao: z.string().trim().max(255).optional().default(""),
  instituicaoEnsino: z.string().trim().max(255).optional().default(""),
  anoFormacao: z.preprocess(
    (valor) => (valor === "" || valor === undefined ? null : valor),
    z
      .union([
        z.null(),
        z.coerce
          .number()
          .int("Informe um ano válido.")
          .min(1900, "Informe um ano válido.")
          .max(anoAtual, "O ano não pode estar no futuro."),
      ])
      .default(null),
  ),
  areasAtuacao: listaDeStrings(30, 80),
  cidade: z.string().trim().max(120).optional().default(""),
  estado: z
    .string()
    .trim()
    .transform((valor) => valor.toUpperCase())
    .refine((valor) => valor === "" || valor.length === 2, {
      message: "Informe o estado com 2 letras.",
    })
    .optional()
    .default(""),
  disponivelAtendimento: z.boolean().default(true),
  regimesAtendidos: z.array(z.enum(REGIMES_TRIBUTARIOS)).max(10).default([]),
  /**
   * Conteúdo do bloco "Sobre". O kicker ("Sobre o Contador/Advogado/...") não
   * é gravado — deriva de `tipoProfissional` na apresentação, um campo
   * protegido que esta whitelist nem aceita.
   */
  sobreTitulo: z
    .string()
    .trim()
    .max(LIMITES_TEXTO_PERFIL.sobreTitulo, MENSAGENS_LIMITE_PERFIL.sobreTitulo)
    .optional().default(""),
  sobreTexto: z
    .string()
    .trim()
    .max(LIMITES_TEXTO_PERFIL.sobreTexto, MENSAGENS_LIMITE_PERFIL.sobreTexto)
    .optional().default(""),
});

export type VitrineProfissionalDTO = z.input<typeof VitrineProfissionalSchema>;
