import { separarNomeDeTratamento } from '@/features/usuarios/lib/nome-de-tratamento'
import { CATEGORIA_OPORTUNIDADE, type CategoriaOportunidade } from '../constants/oportunidade'

/** Teto do trecho da descrição que sai por e-mail; o resto fica na Vincis. */
export const LIMITE_DESCRICAO_EMAIL = 400

const OCULTO = '[dado oculto]'

/*
  O que o Cliente pode ter digitado e não deve sair da plataforma. Reconhece os
  formatos usuais, com ou sem pontuação; não é garantia sobre texto livre.
  A ordem importa: e-mail antes de link, documento antes de telefone.
*/
const PADROES = [
  /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>(),;]+/g,
  /\b(?:https?:\/\/|www\.)\S+/gi,
  /\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|br|me|app|io)\b(?:\/\S*)?/gi,
  // CNPJ, inclusive o alfanumérico.
  /\b[A-Z\d]{2}\.?[A-Z\d]{3}\.?[A-Z\d]{3}\/[A-Z\d]{4}-?\d{2}\b/gi,
  // Qualquer sequência de 8 ou mais dígitos com separadores: CPF, CNPJ, RG,
  // telefone, conta, cartão, número de processo.
  /(?:\+|\()?\d(?:[\s().\-/]*\d){7,}/g,
  /(?:^|(?<=\s))@[\w.]{3,}/g,
]

export function ocultarDadosPessoais(texto: string) {
  return PADROES.reduce((atual, padrao) => atual.replace(padrao, OCULTO), texto)
}

/** Corta na palavra e preserva as quebras de linha do Cliente. */
function cortar(texto: string, limite: number) {
  if (texto.length <= limite) return texto
  const corte = texto.slice(0, limite)
  const fim = Math.max(corte.lastIndexOf(' '), corte.lastIndexOf('\n'))
  return `${corte.slice(0, fim > limite / 2 ? fim : limite).trimEnd()}…`
}

const UFS: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná',
  PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo',
  SE: 'Sergipe', TO: 'Tocantins',
}

/** O serviço pedido em poucas palavras, sem nada do que o Cliente escreveu. */
export function nomearServico({ categoria, especialidades }: { categoria: string; especialidades: string[] }) {
  const [primeira, ...outras] = especialidades
  if (primeira) return `${primeira}${outras.length ? ` e mais ${outras.length}` : ''}`
  return `Atendimento em ${CATEGORIA_OPORTUNIDADE[categoria as CategoriaOportunidade].rotulo}`
}

/**
 * O recorte da solicitação que pode sair por e-mail.
 *
 * Do Cliente, só o primeiro nome. A oportunidade não tem um "nome do serviço":
 * vale a especialidade escolhida e, sem ela, a categoria — o título não serve
 * porque é o começo do texto livre.
 *
 * Do pedido **jurídico** saem só a categoria e a especialidade: o relato, o nome
 * e a localidade, juntos, poderiam expor a causa de alguém.
 */
export function resumirParaEmail(oportunidade: {
  categoria: string
  especialidades: string[]
  descricao: string
  abrangencia: string
  clienteNome: string
}) {
  const [primeira] = oportunidade.especialidades
  const definicao = CATEGORIA_OPORTUNIDADE[oportunidade.categoria as CategoriaOportunidade]
  const servico = nomearServico(oportunidade)
  const uf = UFS[oportunidade.abrangencia]
  const primeiroNome = separarNomeDeTratamento(oportunidade.clienteNome).primeiroNome

  if (oportunidade.categoria === 'advocacia') {
    return {
      servico: primeira ? servico : definicao.rotulo,
      itens: [
        { rotulo: 'Categoria', valor: definicao.rotulo, destaque: !primeira },
        ...(primeira ? [{ rotulo: 'Especialidade', valor: servico, destaque: true }] : []),
      ],
      descricao: null,
    }
  }

  // Quem se cadastrou com o e-mail ou o telefone no lugar do nome fica sem nome.
  const cliente = primeiroNome && !/[@\d]/.test(primeiroNome) ? primeiroNome : null
  return {
    servico,
    itens: [
      { rotulo: 'Serviço solicitado', valor: servico, destaque: true },
      ...(cliente ? [{ rotulo: 'Cliente', valor: cliente }] : []),
      { rotulo: 'Localidade', valor: uf ? `${uf} – ${oportunidade.abrangencia}` : 'Todo o Brasil' },
    ],
    descricao: cortar(ocultarDadosPessoais(oportunidade.descricao.trim()), LIMITE_DESCRICAO_EMAIL),
  }
}
