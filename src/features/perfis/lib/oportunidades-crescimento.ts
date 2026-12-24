/** O que decide se cada oportunidade já pode ser usada. Tudo vem do servidor. */
export type CondicoesOportunidades = {
  /** Resposta da própria Central de Conhecimento sobre quem pode publicar. */
  artigos: 'liberado' | 'falta_foto' | 'perfil_nao_publicado'
  temAtendimentoConcluido: boolean
  /** Oferta gratuita de advogado depende de validação específica. */
  advocacia: boolean
  /** O colaborador ainda não tem tela de catálogo de serviços. */
  temCatalogo: boolean
}

export type ChaveOportunidade = 'artigos' | 'avaliacoes' | 'servico_gratuito'
export type OportunidadeCrescimento = {
  chave: ChaveOportunidade
  titulo: string
  texto: string
  rota: string
  /** Preenchido = ainda indisponível, e por quê. */
  aviso: string | null
}

/**
 * As três oportunidades de "Vá ainda mais longe". Não dão pontos e não mexem na
 * nota: só levam a recursos que já existem, com as condições deles.
 */
export function oportunidadesDeCrescimento(condicoes: CondicoesOportunidades): OportunidadeCrescimento[] {
  return [
    {
      chave: 'artigos',
      titulo: 'Seja uma referência na sua área',
      texto: 'Publique artigos.',
      rota: '/admin/artigos',
      aviso:
        condicoes.artigos === 'liberado'
          ? null
          : condicoes.artigos === 'falta_foto'
            ? 'Para publicar, adicione antes a sua foto.'
            : 'Disponível quando seu perfil estiver publicado.',
    },
    {
      chave: 'avaliacoes',
      titulo: 'Construa sua reputação',
      texto: 'Solicite avaliações.',
      rota: '/admin?pagina=reviews',
      aviso: condicoes.temAtendimentoConcluido ? null : 'Disponível após o seu primeiro atendimento concluído.',
    },
    {
      chave: 'servico_gratuito',
      titulo: 'Abra portas para novos clientes',
      texto: 'Ofereça um serviço gratuito.',
      rota: '/admin?pagina=profile&aba=servicos',
      aviso: condicoes.advocacia
        ? 'Ainda não disponível para advocacia.'
        : condicoes.temCatalogo
          ? null
          : 'Ainda não disponível para o seu tipo de perfil.',
    },
  ]
}
