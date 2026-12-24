import type { ChaveRequisitoVitrine, SituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine'

export type AvisoCadastro = {
  chave: ChaveRequisitoVitrine
  tipo: 'verificacao' | 'correcao' | 'analise' | 'encerrado' | 'oculto'
  titulo: string
  texto: string
  acao?: { rotulo: string } & ({ rota: string } | { foco: 'celular' })
}

const SUPORTE = { rotulo: 'Falar com o suporte', rota: '/suporte' }

/**
 * Só o que exige atenção do dono em Meu Perfil. Quem decide o que está pendente
 * é `avaliarSituacaoVitrine`; aqui se escolhem título e ação já existente.
 *
 * Situação regular, desativação voluntária da vitrine e conta da equipe Vincis
 * não geram aviso (`exigeAcaoDoDono`).
 */
export function avisosDoCadastro(situacao: SituacaoVitrine, statusAnalise: string): AvisoCadastro[] {
  if (!situacao.exigeAcaoDoDono) return []
  return situacao.pendencias.flatMap(({ chave, orientacao }): AvisoCadastro[] => {
    if (chave === 'conta')
      return [
        {
          chave,
          tipo: 'verificacao',
          titulo: 'Verificação pendente',
          texto: orientacao,
          acao: { rotulo: 'Verificar celular', foco: 'celular' },
        },
      ]
    if (chave === 'cadastro' && statusAnalise === 'correcao_solicitada')
      return [
        {
          chave,
          tipo: 'correcao',
          titulo: 'Cadastro necessita de correção',
          texto: 'Revise os dados apresentados e reenvie para uma nova análise.',
          acao: { rotulo: 'Revisar cadastro', rota: '/cadastro-profissional' },
        },
      ]
    if (chave === 'cadastro' && statusAnalise === 'rejeitado')
      return [
        {
          chave,
          tipo: 'encerrado',
          titulo: 'Cadastro não aprovado',
          texto: 'Este cadastro foi encerrado. Consulte o suporte para orientação.',
          acao: SUPORTE,
        },
      ]
    if (chave === 'cadastro') return [{ chave, tipo: 'analise', titulo: 'Cadastro aguardando aprovação', texto: orientacao }]
    if (chave === 'liberacao_gestao')
      return [{ chave, tipo: 'oculto', titulo: 'Perfil não publicado', texto: orientacao, acao: SUPORTE }]
    return []
  })
}

/** Quem está vendo: a identidade pública só é trocada por um Gestor, na Gestão. */
type DonoDoPerfil = { usuarioId: string; ehGestor: boolean }

/**
 * Por que o perfil não aparece na busca pública, para o cartão de qualidade.
 *
 * A resposta vem de `avaliarSituacaoVitrine`, a versão explicada da condição que
 * a própria busca aplica. Difere de `avisosDoCadastro` num ponto: conta também
 * a identidade "equipe Vincis", que não é erro mas tira o perfil da busca.
 *
 * Colaborador que preferiu não aparecer não recebe aviso: é escolha dele.
 */
export function motivosForaDaBusca(
  situacao: SituacaoVitrine,
  statusAnalise: string,
  dono: DonoDoPerfil,
): AvisoCadastro[] {
  if (situacao.naVitrine || situacao.foraPorEscolha) return []
  const motivos = avisosDoCadastro({ ...situacao, exigeAcaoDoDono: true }, statusAnalise).map((aviso) =>
    aviso.chave === 'liberacao_gestao'
      ? {
          ...aviso,
          titulo: 'Perfil retirado da busca pela equipe Vincis',
          texto: 'Fale com o suporte para saber o motivo ou pedir uma revisão.',
        }
      : aviso,
  )
  if (!situacao.equipeVincis) return motivos
  return [
    ...motivos,
    {
      chave: 'identidade_pessoal',
      tipo: 'oculto',
      titulo: 'Sua conta está identificada como equipe Vincis',
      texto: dono.ehGestor
        ? 'Contas da equipe não aparecem na busca de profissionais. Para aparecer, altere a identidade pública na Gestão. Suas permissões não mudam.'
        : 'Contas da equipe não aparecem na busca de profissionais. Para alterar a identidade pública, fale com o suporte.',
      acao: dono.ehGestor ? { rotulo: 'Ver identidade pública', rota: `/admin/usuarios/${dono.usuarioId}` } : SUPORTE,
    },
  ]
}
