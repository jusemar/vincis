import { prestadorHabilitado } from '@/features/usuarios/lib/tipos-pessoa'
import { contaVerificada } from '@/features/usuarios/lib/verificacao-conta'
import type { RequisitoVitrine, SituacaoVitrine } from '../types/situacao-vitrine'
import { ehFotoPublicaValida } from './vitrine-publica'

export type DadosParaVitrine = {
  statusConta: string
  emailVerificado: boolean
  whatsappVerificado: boolean
  identidadePublica: string
  /** Nulo: a pessoa ainda não preencheu o cadastro de prestador. */
  perfil: {
    tipoPrestador: string
    statusAnalise: string
    vitrinePublica: boolean
    avatarUrl: string | null
    fotoDestaqueUrl: string | null
    ocultoVitrineEm: Date | string | null
  } | null
}

const MOTIVO_CADASTRO: Record<string, string> = {
  rascunho: 'Cadastro ainda em rascunho',
  aguardando_analise: 'Cadastro aguardando análise',
  correcao_solicitada: 'Correção do cadastro solicitada',
  rejeitado: 'Cadastro rejeitado',
}

/**
 * Por que um perfil está (ou não) na vitrine pública.
 *
 * É a versão explicada de `condicaoVitrinePublica` + conta ativa e verificada,
 * os critérios que a busca de `/profissionais` aplica no SQL. Painel, Meu
 * Perfil e Gestão leem daqui, para não contarem três histórias diferentes;
 * `tests/situacao-vitrine.test.ts` garante que esta função e a busca concordam
 * em todas as combinações. Mudou um critério lá, muda aqui.
 */
export function avaliarSituacaoVitrine(dados: DadosParaVitrine): SituacaoVitrine {
  const { perfil } = dados
  const colaborador = perfil?.tipoPrestador === 'colaborador'
  const equipeVincis = dados.identidadePublica !== 'pessoal'
  const contaAtiva = dados.statusConta === 'ativo'
  const verificada = contaVerificada(dados)

  const requisitos: RequisitoVitrine[] = [
    {
      chave: 'conta',
      rotulo: 'Conta ativa e verificada',
      atendido: contaAtiva && verificada,
      orientacao: 'Confirme seu e-mail ou celular para ativar a conta.',
      motivoGestao: !verificada
        ? 'Conta não verificada'
        : dados.statusConta === 'bloqueado'
          ? 'Conta desativada'
          : 'Conta pendente de ativação',
    },
    {
      chave: 'cadastro',
      rotulo: colaborador ? 'Cadastro preenchido' : 'Cadastro aprovado pela Vincis',
      atendido: prestadorHabilitado(perfil),
      orientacao: colaborador
        ? 'Preencha seu cadastro de colaborador.'
        : 'Seu cadastro precisa ser aprovado pela equipe Vincis.',
      motivoGestao: perfil
        ? (MOTIVO_CADASTRO[perfil.statusAnalise] ?? 'Cadastro não habilitado')
        : 'Cadastro não preenchido',
    },
  ]

  if (perfil) {
    // Só o colaborador escolhe: o profissional aprovado é público por padrão.
    if (colaborador)
      requisitos.push({
        chave: 'opcao_vitrine',
        rotulo: 'Exibição na vitrine pública ativada',
        atendido: perfil.vitrinePublica,
        orientacao: 'Marque "Exibir meu perfil na vitrine pública" e salve o perfil.',
        motivoGestao: 'Exibição pública não ativada pelo colaborador',
      })
    requisitos.push({
      chave: 'foto',
      rotulo: 'Foto de perfil',
      atendido: ehFotoPublicaValida(perfil.avatarUrl) || ehFotoPublicaValida(perfil.fotoDestaqueUrl),
      orientacao: 'Adicione sua foto (ou o logotipo do escritório).',
      motivoGestao: 'Sem foto de perfil',
    })
    // Os dois últimos são exceções: só viram linha da lista quando se aplicam.
    if (perfil.ocultoVitrineEm)
      requisitos.push({
        chave: 'liberacao_gestao',
        rotulo: 'Liberação da equipe Vincis',
        atendido: false,
        orientacao: 'Seu perfil foi retirado da vitrine pela equipe Vincis. Fale com o suporte.',
        motivoGestao: 'Ocultado pela Gestão',
      })
  }
  if (equipeVincis)
    requisitos.push({
      chave: 'identidade_pessoal',
      rotulo: 'Identidade profissional pessoal',
      atendido: false,
      orientacao: 'Sua conta se apresenta como equipe Vincis e não participa da vitrine.',
      motivoGestao: 'Identidade pública "equipe Vincis"',
    })

  const pendencias = requisitos.filter((requisito) => !requisito.atendido)
  const foraPorEscolha = Boolean(
    colaborador && perfil && prestadorHabilitado(perfil) && !perfil.vitrinePublica,
  )
  return {
    naVitrine: pendencias.length === 0,
    requisitos,
    pendencias,
    foraPorEscolha,
    equipeVincis,
    // Quem preferiu trabalhar só nos escritórios, ou responde pela Vincis, não
    // tem nada a corrigir: cobrar essas pessoas seria um aviso eterno.
    exigeAcaoDoDono: pendencias.length > 0 && !foraPorEscolha && !equipeVincis,
  }
}
