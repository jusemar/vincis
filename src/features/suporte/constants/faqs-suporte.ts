export interface FAQ {
  question: string
  answer: string
}

interface Category {
  name: string
  faqs: FAQ[]
}

/**
 * Perguntas frequentes.
 *
 * As respostas descrevem o que a plataforma faz hoje — pagamento por Pix pela
 * Efí nos serviços elegíveis, mensalidade paga mês a mês, nenhum estorno
 * automático. Antes havia promessas que o sistema não cumpria (cartão, boleto,
 * cobrança recorrente automática, reembolso em 7 dias, "criptografia de ponta a
 * ponta", conformidade com a LGPD declarada sem verificação); saíram.
 */
export const CATEGORIAS_SUPORTE: Category[] = [
  {
    name: 'Plataforma',
    faqs: [
      {
        question: 'O que é a Vincis?',
        answer: 'A Vincis é uma plataforma digital que conecta clientes a profissionais independentes das áreas contábil e jurídica. Você encontra profissionais, conhece os serviços disponíveis, solicita orçamentos, contrata e acompanha seus atendimentos. A execução e a responsabilidade técnica pelo serviço cabem ao profissional contratado.',
      },
      {
        question: 'Como funciona a plataforma?',
        answer: 'Você pode buscar um profissional e contratar um serviço do perfil dele, agendar uma consulta, contratar um plano contábil ou descrever sua necessidade em "Solicitar orçamento" para receber propostas. Depois da contratação, o atendimento é acompanhado pela própria plataforma, com mensagens e envio de documentos.',
      },
      {
        question: 'A plataforma é segura?',
        answer: 'O acesso à Vincis é feito por conexão segura (HTTPS), cada usuário vê apenas o que lhe diz respeito e as senhas não são guardadas em texto. Os pagamentos por Pix são processados pela Efí e confirmados junto a ela antes de qualquer liberação. Veja os detalhes na Política de Privacidade.',
      },
      {
        question: 'Posso usar a plataforma pelo celular?',
        answer: 'Sim. A Vincis funciona no navegador do computador, do tablet e do celular.',
      },
    ],
  },
  {
    name: 'Planos',
    faqs: [
      {
        question: 'Quais são as formas de contratação?',
        answer: 'Serviços avulsos do perfil do profissional, consultas agendadas, orçamentos sob medida (você descreve a necessidade e recebe propostas) e planos contábeis com acompanhamento mensal. Os planos disponíveis e seus valores estão em Planos e Preços.',
      },
      {
        question: 'Posso cancelar um plano?',
        answer: 'Sim. O cliente pode cancelar o próprio plano pela plataforma. Valores já pagos e eventuais devoluções são tratados conforme as condições da contratação e a legislação aplicável; fale com a Vincis se precisar.',
      },
      {
        question: 'Posso trocar de plano?',
        answer: 'Para mudar de plano, fale com a Vincis pelos canais de contato e informe o que precisa.',
      },
      {
        question: 'Como funciona um serviço avulso?',
        answer: 'Você contrata um profissional para uma demanda específica, sem compromisso mensal. As condições — valor, escopo e forma de pagamento — aparecem antes da contratação.',
      },
    ],
  },
  {
    name: 'Profissionais',
    faqs: [
      {
        question: 'Como os profissionais entram na Vincis?',
        answer: 'O profissional cria a conta, preenche o perfil — com área de atuação, formação e registro profissional, como CRC ou OAB — e o cadastro passa por análise da Vincis antes de ser publicado. Cada profissional é responsável pela veracidade das informações e pela regularidade da sua habilitação.',
      },
      {
        question: 'Posso escolher o profissional que vai me atender?',
        answer: 'Sim. Você pode navegar pelos perfis, ver áreas de atuação, serviços e avaliações e escolher quem melhor atende à sua necessidade.',
      },
      {
        question: 'E se eu tiver um problema com o atendimento?',
        answer: 'Converse primeiro com o profissional pela plataforma. Se não resolver, fale com a Vincis pelos canais de contato para que a situação seja analisada.',
      },
    ],
  },
  {
    name: 'Pagamentos',
    faqs: [
      {
        question: 'Quais formas de pagamento são aceitas?',
        answer: 'Nos serviços pagos pela Vincis, o pagamento é feito por Pix, processado pela Efí. Alguns serviços — como honorários advocatícios e contratos firmados diretamente com o profissional — são pagos diretamente ao profissional, conforme a modalidade apresentada antes da contratação.',
      },
      {
        question: 'Como funciona a cobrança dos planos?',
        answer: 'Planos mensais são pagos mês a mês, por um novo Pix a cada mensalidade; não há débito automático. Planos semestrais e anuais são pagos de uma vez, também por Pix.',
      },
      {
        question: 'Posso solicitar reembolso?',
        answer: 'Pedidos de reembolso são analisados conforme as condições da contratação e a legislação aplicável — não há estorno automático. Nos serviços pagos pela Vincis, faça a solicitação pelos canais de contato.',
      },
    ],
  },
  {
    name: 'Conta',
    faqs: [
      {
        question: 'Como crio minha conta?',
        answer: 'Clique em "Criar Conta", preencha seus dados e confirme a conta pelo link enviado ao seu e-mail.',
      },
      {
        question: 'Esqueci minha senha, o que faço?',
        answer: 'Na tela de login, clique em "Esqueci minha senha". Enviaremos um e-mail com um link para redefinir sua senha.',
      },
      {
        question: 'Como excluo minha conta?',
        answer: 'Solicite a exclusão pelos canais de contato da Vincis. Alguns dados podem ser mantidos pelo tempo exigido por lei, conforme a Política de Privacidade.',
      },
    ],
  },
]

