import type { ItemCatalogo } from '../lib/schema';
/** Conteúdo inicial revisável na Gestão do CMS; sem preços ou promessas de resultado. */
export const CONTEUDOS_INICIAIS: ItemCatalogo[] = [
    {
        "slug": "servico-abertura",
        "titulo": "Abertura de empresa",
        "descricao": "Comece seu negócio com orientação contábil.",
        "categoria": "Empresas",
        "tipo": "servico",
        "icone": "building",
        "ordem": 0,
        "destaque": true,
        "introducao": "Encontre orientação para formalizar sua empresa, escolher o enquadramento adequado e organizar as primeiras obrigações contábeis.",
        "etapas": [
            "Entenda o tipo de empresa e a atividade",
            "Conheça documentos, registros e obrigações",
            "Encontre um contador para acompanhar a abertura"
        ],
        "perguntas": [
            {
                "pergunta": "Preciso de um contador para abrir uma empresa?",
                "resposta": "Depende do tipo de empresa e das exigências aplicáveis. Um contador pode orientar sobre formalização, regime tributário e obrigações."
            },
            {
                "pergunta": "A Vincis abre a empresa diretamente?",
                "resposta": "A Vincis conecta você a profissionais independentes que podem prestar o serviço."
            }
        ]
    },
    {
        "slug": "servico-mensal",
        "titulo": "Contabilidade mensal",
        "descricao": "Rotina contábil para sua empresa seguir em dia.",
        "categoria": "Empresas",
        "tipo": "servico",
        "icone": "calculator",
        "ordem": 1,
        "destaque": true,
        "introducao": "Tenha acompanhamento recorrente para organizar registros contábeis, apuração de tributos e obrigações que se aplicam à sua empresa.",
        "etapas": [
            "Apresente seu tipo de empresa e sua rotina",
            "Compare profissionais e o escopo de atendimento",
            "Combine diretamente as condições do serviço"
        ],
        "perguntas": [
            {
                "pergunta": "A mensalidade é igual para todas as empresas?",
                "resposta": "Não. Os valores e as condições dependem do profissional, da empresa e dos serviços contratados."
            }
        ]
    },
    {
        "slug": "servico-mei",
        "titulo": "Regularização de MEI",
        "descricao": "Pendências, obrigações e situação do CNPJ.",
        "categoria": "MEI",
        "tipo": "servico",
        "icone": "shield",
        "ordem": 2,
        "destaque": true,
        "introducao": "Procure apoio para identificar pendências e regularizar obrigações do microempreendedor individual.",
        "etapas": [
            "Identifique o problema ou a pendência",
            "Entenda quais documentos e declarações são necessários",
            "Encontre o profissional para executar o serviço"
        ],
        "perguntas": [
            {
                "pergunta": "Posso contratar apenas uma regularização?",
                "resposta": "Sim, a proposta da Vincis inclui contratações pontuais conforme o profissional e a demanda."
            }
        ]
    },
    {
        "slug": "servico-avulsos",
        "titulo": "Serviços contábeis avulsos",
        "descricao": "Resolva uma demanda sem contratar mensalidade.",
        "categoria": "Avulsos",
        "tipo": "servico",
        "icone": "file",
        "ordem": 3,
        "destaque": true,
        "introducao": "Contrate somente o que precisar: uma declaração, um ajuste cadastral, apoio em obrigações ou outra demanda contábil específica.",
        "etapas": [
            "Descreva a demanda que precisa resolver",
            "Encontre profissionais que possam atendê-la",
            "Solicite condições e contrate o serviço específico"
        ],
        "perguntas": [
            {
                "pergunta": "Preciso contratar um plano mensal?",
                "resposta": "Não necessariamente. A contratação pode ser pontual, de acordo com a demanda e a proposta do profissional."
            }
        ]
    },
    {
        "slug": "servico-ir",
        "titulo": "Declaração de Imposto de Renda",
        "descricao": "Apoio para declarar com atenção aos detalhes.",
        "categoria": "Pessoas físicas",
        "tipo": "servico",
        "icone": "receipt",
        "ordem": 4,
        "destaque": true,
        "introducao": "Encontre profissionais para elaborar, revisar ou retificar declarações de Imposto de Renda, de acordo com a sua situação.",
        "etapas": [
            "Informe o tipo de declaração desejada",
            "Organize os documentos necessários",
            "Escolha um profissional e combine o atendimento"
        ],
        "perguntas": [
            {
                "pergunta": "Posso solicitar apenas a declaração anual?",
                "resposta": "Sim. É possível procurar atendimento específico para a declaração, conforme a oferta dos profissionais."
            }
        ]
    },
    {
        "slug": "servico-tributario",
        "titulo": "Planejamento tributário",
        "descricao": "Entenda regimes, tributos e oportunidades legais.",
        "categoria": "Tributário",
        "tipo": "servico",
        "icone": "chart",
        "ordem": 5,
        "destaque": true,
        "introducao": "Busque apoio especializado para avaliar o enquadramento tributário, os riscos e os efeitos de mudanças nas normas aplicáveis ao seu negócio.",
        "etapas": [
            "Apresente atividade, porte e regime atual",
            "Avalie o escopo de análise com um contador",
            "Receba uma proposta de atendimento especializado"
        ],
        "perguntas": [
            {
                "pergunta": "Planejamento tributário garante reduzir impostos?",
                "resposta": "Não. O objetivo é analisar opções legais adequadas ao caso; não há economia garantida."
            }
        ]
    },
    {
        "slug": "servico-lucro-real",
        "titulo": "Contabilidade para empresas do Lucro Real",
        "descricao": "Rotinas e obrigações de maior complexidade.",
        "categoria": "Empresas",
        "tipo": "servico",
        "icone": "landmark",
        "ordem": 6,
        "destaque": true,
        "introducao": "Encontre contadores que possam atender empresas no regime do Lucro Real, com acompanhamento contábil, fiscal e tributário compatível com suas necessidades.",
        "etapas": [
            "Explique o setor, o porte e a rotina da empresa",
            "Avalie experiência e escopo proposto",
            "Escolha o profissional adequado ao seu negócio"
        ],
        "perguntas": [
            {
                "pergunta": "Todo contador atende Lucro Real?",
                "resposta": "Profissionais habilitados podem avaliar sua demanda e informar se assumem o atendimento, considerando experiência e capacidade operacional."
            }
        ]
    },
    {
        "slug": "servico-folha",
        "titulo": "Folha de pagamento e eSocial",
        "descricao": "Apoio em rotinas trabalhistas e declarações.",
        "categoria": "Empresas",
        "tipo": "servico",
        "icone": "users",
        "ordem": 7,
        "destaque": true,
        "introducao": "Procure profissionais para rotinas de folha de pagamento, eventos do eSocial e obrigações relacionadas.",
        "etapas": [
            "Informe quantos vínculos e qual a demanda",
            "Defina a rotina ou o serviço avulso",
            "Solicite atendimento de um profissional"
        ],
        "perguntas": [
            {
                "pergunta": "Posso contratar só a folha de pagamento?",
                "resposta": "É possível contratar um escopo específico se o profissional oferecer essa modalidade."
            }
        ]
    },
    {
        "slug": "diferencial-trocar-interno",
        "titulo": "Troque de contador sem sair da Vincis",
        "descricao": "Mais liberdade para mudar de profissional dentro da mesma plataforma.",
        "categoria": "Diferenciais",
        "tipo": "diferencial",
        "icone": "repeat",
        "ordem": 0,
        "destaque": true,
        "introducao": "Se o atendimento atual não atende mais às suas expectativas, você poderá procurar outro contador participante da Vincis, mantendo a liberdade de escolha dentro da plataforma.",
        "etapas": [
            "Avalie sua necessidade de mudança",
            "Encontre outras opções de contadores na Vincis",
            "Converse com o novo profissional e organize a transição"
        ],
        "perguntas": [
            {
                "pergunta": "Trocar de contador é automático?",
                "resposta": "Não. A mudança depende de contratação, procedimentos e continuidade das obrigações com os envolvidos."
            }
        ]
    },
    {
        "slug": "diferencial-vir-vincis",
        "titulo": "Traga sua contabilidade para a Vincis",
        "descricao": "Encontre outra opção para substituir seu escritório atual.",
        "categoria": "Diferenciais",
        "tipo": "diferencial",
        "icone": "hand",
        "ordem": 1,
        "destaque": true,
        "introducao": "Quem utiliza serviços contábeis fora da Vincis pode comparar profissionais independentes disponíveis na plataforma e escolher uma nova opção.",
        "etapas": [
            "Pesquise perfis e modalidades de atendimento",
            "Converse sobre necessidades e valores",
            "Planeje a transição de forma organizada"
        ],
        "perguntas": [
            {
                "pergunta": "Preciso cancelar antes de encontrar outro contador?",
                "resposta": "É recomendável alinhar a transição e as responsabilidades com os profissionais envolvidos, respeitando os contratos existentes."
            }
        ]
    },
    {
        "slug": "diferencial-escolha",
        "titulo": "Diferentes contadores, mais liberdade de escolha",
        "descricao": "Não fique limitado à opção de um único escritório.",
        "categoria": "Diferenciais",
        "tipo": "diferencial",
        "icone": "choice",
        "ordem": 2,
        "destaque": true,
        "introducao": "A Vincis reúne diferentes profissionais e escritórios independentes. Assim, você pode pesquisar alternativas e escolher com quem deseja trabalhar.",
        "etapas": [
            "Explore os perfis disponíveis",
            "Compare formas de atendimento e condições",
            "Escolha o profissional que preferir"
        ],
        "perguntas": [
            {
                "pergunta": "Os contadores são funcionários da Vincis?",
                "resposta": "A plataforma conecta clientes a profissionais e escritórios independentes."
            }
        ]
    },
    {
        "slug": "diferencial-pontual",
        "titulo": "Contrate somente o serviço que precisa",
        "descricao": "Contratações específicas, sem obrigatoriedade de plano mensal.",
        "categoria": "Diferenciais",
        "tipo": "diferencial",
        "icone": "spark",
        "ordem": 3,
        "destaque": true,
        "introducao": "Nem toda necessidade exige contratar uma contabilidade recorrente. Pela Vincis, você pode procurar atendimento para demandas contábeis pontuais.",
        "etapas": [
            "Identifique a demanda",
            "Consulte profissionais e propostas",
            "Contrate apenas o serviço desejado"
        ],
        "perguntas": [
            {
                "pergunta": "Posso contratar mais de um serviço avulso?",
                "resposta": "Sim, conforme as condições oferecidas pelos profissionais."
            }
        ]
    }
];
