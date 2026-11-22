import { CATEGORIAS_SUPORTE } from './faqs-suporte'
import { SLUG_BLOCO_CONTATO, type ConteudoAtendimento } from '../schemas/conteudo-publico'
/** Conteúdo editorial inicial baseado nos fluxos implementados; não é fallback público. */
export const ATENDIMENTO_INICIAL: { slug: string; titulo: string; atendimento: ConteudoAtendimento }[] = [
  { slug: 'faq-o-que-e-a-vincis', titulo: 'O que é a Vincis?', atendimento: {
    tipo: 'faq', pergunta: 'O que é a Vincis?', resposta: CATEGORIAS_SUPORTE[0].faqs[0].answer, ordem: 0, naHome: true, link: '/como-funciona' } },
  { slug: 'faq-atendimento-online', titulo: 'Os serviços são online?', atendimento: {
    tipo: 'faq', pergunta: 'Os serviços são online?', resposta: 'Sim. A Vincis conecta você a profissionais com atendimento online em todo o Brasil. Você pode pesquisar pelo navegador do celular, tablet ou computador. Antes de contratar, confirme com o profissional o escopo, os documentos necessários e eventuais exigências específicas da sua demanda.', ordem: 1, naHome: true, link: '/profissionais' } },
  { slug: 'faq-como-contratar', titulo: 'Como funciona a contratação de um profissional?', atendimento: {
    tipo: 'faq', pergunta: 'Como funciona a contratação de um profissional?', resposta: CATEGORIAS_SUPORTE[0].faqs[1].answer, ordem: 2, naHome: true, link: '/como-funciona' } },
  { slug: 'faq-profissionais', titulo: 'Quem são os profissionais da plataforma?', atendimento: {
    tipo: 'faq', pergunta: 'Quem são os profissionais da plataforma?', resposta: 'A Vincis reúne profissionais e escritórios independentes das áreas contábil e jurídica, além de assistentes contábeis conforme as atividades permitidas à sua função. Você pode consultar perfis, formação, áreas de atuação e serviços. A execução e a responsabilidade técnica cabem ao profissional contratado; confirme a habilitação necessária para sua demanda.', ordem: 3, naHome: true, link: '/profissionais' } },
  { slug: 'faq-servicos-disponiveis', titulo: 'Quais tipos de serviços posso contratar?', atendimento: {
    tipo: 'faq', pergunta: 'Quais tipos de serviços posso contratar?', resposta: 'Você pode procurar serviços contábeis e jurídicos, consultas, serviços avulsos, orçamentos sob medida e planos contábeis. Entre as demandas contábeis estão abertura de empresa, acompanhamento mensal, regularização de MEI, Imposto de Renda e folha de pagamento. A oferta, o escopo e as condições dependem do profissional e da modalidade apresentada antes da contratação.', ordem: 4, naHome: true, link: '/servicos-contabeis' } },
  { slug: SLUG_BLOCO_CONTATO, titulo: 'Você tem dúvidas?', atendimento: { tipo: 'contato', titulo: 'Você tem dúvidas?', texto: 'Clique aqui e fale com a Vincis.', botao: 'Falar com a Vincis', imagem: '/images/contato/atendimento-headset-ilustrativo.webp', visivel: true } },
]
