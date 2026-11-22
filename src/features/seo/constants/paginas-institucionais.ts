/**
 * Título e descrição das páginas institucionais fixas, num lugar só.
 *
 * Regras de redação (auditoria SEO/GEO, Etapa 1):
 * - a Vincis é a plataforma que **conecta** clientes a profissionais
 *   independentes — nunca "SaaS", escritório ou prestadora direta dos serviços;
 * - atendimento sempre online, em todo o Brasil;
 * - cita só as áreas que existem hoje na plataforma (contabilidade, jurídico e
 *   assistência contábil), sem prometer serviço que ainda não está disponível;
 * - títulos até ~60 caracteres e descrições até ~160, para não serem cortados.
 */

export type TextosSeoPagina = { titulo: string; descricao: string }

/** Padrão do layout: só aparece em página que não declara os próprios textos. */
export const SEO_PADRAO_SITE: TextosSeoPagina = {
  titulo: 'Vincis | Profissionais independentes com atendimento online',
  descricao:
    'A Vincis conecta clientes a profissionais independentes, como contadores e advogados, com atendimento online em todo o Brasil.',
}

export const SEO_PAGINAS_INSTITUCIONAIS = {
  '/': {
    // Mantém o tema do título anterior e do H1 visível da Home.
    titulo: 'Vincis | Orientação contábil e jurídica online',
    descricao:
      'A Vincis conecta você a profissionais independentes, como contadores e advogados, com atendimento online em todo o Brasil. Compare perfis e peça orçamento.',
  },
  '/profissionais': {
    titulo: 'Encontre contadores e advogados online | Vincis',
    descricao:
      'Busque profissionais independentes por área, especialidade e localização, veja perfis e serviços e peça orçamento. Atendimento online em todo o Brasil.',
  },
  '/precos': {
    titulo: 'Planos de contabilidade online e preços | Vincis',
    descricao:
      'Simule o plano de contabilidade mensal para a sua empresa e veja os valores vigentes. Os serviços são executados por contadores parceiros, com atendimento online.',
  },
  '/como-funciona': {
    titulo: 'Como funciona a Vincis | Profissionais online',
    descricao:
      'Veja como encontrar, escolher, contratar, acompanhar e avaliar profissionais independentes pela Vincis, com atendimento online em todo o Brasil.',
  },
  '/suporte': {
    titulo: 'Central de Ajuda | Vincis',
    descricao:
      'Respostas para as dúvidas frequentes sobre a plataforma, os planos, os profissionais, os pagamentos e a sua conta na Vincis.',
  },
  '/contato': {
    titulo: 'Fale com a Vincis | Contato',
    descricao:
      'Fale com a Vincis pelo Jaaa para tirar dúvidas sobre cadastro, contratação, pagamento ou atendimento.',
  },
  '/parceiros': {
    titulo: 'Programa de Parceiros Indicadores | Vincis',
    descricao:
      'Indique a Vincis e receba comissão quando seus indicados contratarem planos contábeis ou serviços pela plataforma. Participação gratuita, níveis, simulador e regras do programa.',
  },
} as const satisfies Record<string, TextosSeoPagina>

export type CaminhoInstitucional = keyof typeof SEO_PAGINAS_INSTITUCIONAIS
