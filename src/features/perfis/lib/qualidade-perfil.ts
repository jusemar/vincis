import { fotoDoCard } from '@/features/profissionais/lib/vitrine-publica'
import {
  ESTAGIOS_QUALIDADE_PERFIL,
  MINIMO_SOBRE_PARA_PONTUAR,
  NOTA_MAXIMA_DECIMOS,
  PESOS_QUALIDADE_PERFIL,
} from '../constants/qualidade-perfil'
import type {
  CriterioQualidade,
  DadosQualidadePerfil,
  EstagioQualidade,
  QualidadePerfil,
} from '../types/qualidade-perfil'
import { contarCaracteresValidos, textoValido } from './caracteres-validos'

export { contarCaracteresValidos }

/** Ao menos duas letras ou números: "TI" conta; "-", "." e "aaaa" não. */
function preenchido(texto: string | null | undefined): boolean {
  return (textoValido(texto).match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2
}

/**
 * Quais critérios valem para esta pessoa. Só entra o que ela consegue resolver
 * sozinha com as telas que já existem — por isso todos alcançam a nota 10.
 */
function criterioSeAplica(chave: CriterioQualidade, dados: DadosQualidadePerfil): boolean {
  const colaborador = dados.tipoPrestador === 'colaborador'
  switch (chave) {
    // Especialista fiscal e colaborador não têm registro a informar.
    case 'registro':
      return !colaborador && ['contabilidade', 'advocacia'].includes(dados.tipoProfissional)
    case 'sobre':
      return !colaborador || dados.vitrinePublica
    // O colaborador não tem tela de catálogo.
    case 'servicos':
      return !colaborador
    // A agenda é opcional: só conta para quem escolheu trabalhar com ela.
    case 'agenda':
      return dados.temServicoPorHora || dados.temAgendaCriada
    default:
      return true
  }
}

function criterioAtendido(chave: CriterioQualidade, dados: DadosQualidadePerfil): boolean {
  switch (chave) {
    case 'identificacao':
      return [dados.nome, dados.tipoProfissional, dados.cidade, dados.estado].every(preenchido)
    // Só a presença do número; quem confere o registro é a análise da Vincis.
    case 'registro':
      return /\d/.test(dados.numeroRegistro ?? '')
    case 'especialidades':
      return dados.especialidades.some(preenchido)
    case 'formacao':
      return preenchido(dados.formacao)
    // Mesma regra da vitrine. As iniciais são desenhadas pela tela quando não
    // há foto e nunca viram URL, então não pontuam.
    case 'foto':
      return fotoDoCard(dados.avatarUrl, dados.fotoDestaqueUrl) !== null
    case 'sobre':
      return contarCaracteresValidos(dados.sobreTexto) >= MINIMO_SOBRE_PARA_PONTUAR
    case 'servicos':
      return dados.temServicoPublicado
    case 'agenda':
      return dados.temAgendaDisponivel
  }
}

/**
 * Reparte os 100 décimos entre os critérios aplicáveis, na proporção dos pesos.
 *
 * Cada critério recebe um valor inteiro (maiores restos ficam com a sobra), em
 * vez de arredondar só a nota final. Assim a tela nunca se contradiz: os
 * pendentes somam exatamente o que falta, e concluir um item aumenta a nota
 * exatamente no valor anunciado.
 */
function repartirPontos(chaves: CriterioQualidade[]): Map<CriterioQualidade, number> {
  const total = chaves.reduce((soma, chave) => soma + PESOS_QUALIDADE_PERFIL[chave], 0)
  const partes = chaves.map((chave) => {
    const bruto = PESOS_QUALIDADE_PERFIL[chave] * NOTA_MAXIMA_DECIMOS
    return { chave, decimos: Math.floor(bruto / total), resto: bruto % total }
  })
  const sobra = NOTA_MAXIMA_DECIMOS - partes.reduce((soma, { decimos }) => soma + decimos, 0)
  // `sort` é estável: em empate vale a ordem da tabela de pesos.
  for (const parte of [...partes].sort((a, b) => b.resto - a.resto).slice(0, sobra)) parte.decimos += 1
  return new Map(partes.map(({ chave, decimos }) => [chave, decimos]))
}

export function estagioDaNota(notaDecimos: number): EstagioQualidade {
  return (ESTAGIOS_QUALIDADE_PERFIL.find(({ aPartirDe }) => notaDecimos >= aPartirDe) ?? ESTAGIOS_QUALIDADE_PERFIL[3]).chave
}

/**
 * Regra única da qualidade do perfil. Toda interface lê daqui.
 *
 * Função pura, sem gravação: a nota é sempre calculada do cadastro atual e não
 * envelhece. Não participa da vitrine, da busca nem da publicação.
 */
export function avaliarQualidadePerfil(dados: DadosQualidadePerfil): QualidadePerfil {
  const chaves = (Object.keys(PESOS_QUALIDADE_PERFIL) as CriterioQualidade[]).filter((chave) =>
    criterioSeAplica(chave, dados),
  )
  const pontos = repartirPontos(chaves)
  const avaliados = chaves.map((chave) => ({
    chave,
    decimos: pontos.get(chave) ?? 0,
    atendido: criterioAtendido(chave, dados),
  }))
  const notaDecimos = avaliados.reduce((soma, { atendido, decimos }) => soma + (atendido ? decimos : 0), 0)

  return {
    nota: notaDecimos / 10,
    pontosRestantes: (NOTA_MAXIMA_DECIMOS - notaDecimos) / 10,
    estagio: estagioDaNota(notaDecimos),
    criterios: avaliados.map(({ chave, decimos, atendido }) => ({ chave, pontos: decimos / 10, atendido })),
  }
}
