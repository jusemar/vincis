import { motion } from 'framer-motion';
import type { ResumoDoPainelDTO } from '@/features/atendimentos/queries/painel-do-prestador';
import { VISUAL_TIPO_COMUNICADO } from '@/features/comunicados/constants/comunicado';
import type { ComunicadoDTO } from '@/features/comunicados/types/comunicado';
import { AvisoPendenciasVitrine } from '@/features/perfis/components/AvisoPendenciasVitrine';
import { CartaoQualidadePainel } from '@/features/perfis/components/qualidade/CartaoQualidadePainel';
import { OportunidadesCrescimento } from '@/features/perfis/components/qualidade/OportunidadesCrescimento';
import type { CondicoesOportunidades } from '@/features/perfis/lib/oportunidades-crescimento';
import type { QualidadePerfil } from '@/features/perfis/types/qualidade-perfil';
import type { SituacaoVitrine } from '@/features/profissionais/types/situacao-vitrine';
import { BannerConvites } from '@/features/atendimentos/components/prestador/BannerConvites';
import { BannerOportunidades } from '@/features/oportunidades/components/prestador/BannerOportunidades';
import { saudacaoDeBoasVindas } from '@/features/usuarios/lib/nome-de-tratamento';
import {
  Users,
  DollarSign,
  Target,
  Activity,
  Ticket,
  Calendar,
  Star,
  ArrowUpRight,
  ArrowDownRight,
  Rocket,
  Sparkles,
  Zap,
  Crown,
  type LucideIcon,
} from 'lucide-react';

/** O traço ocupa o lugar do número quando não existe fonte real para ele. */
const SEM_VALOR = '—';
const SEM_DADOS = 'Sem dados suficientes';

type Metrica = {
  title: string;
  value: number | null;
  change: string;
  trend: 'up' | 'down' | 'neutral';
  icon: LucideIcon;
  color: string;
  iconColor: string;
};

/**
 * Eixo do gráfico de receita. Ainda não existe fonte de faturamento por mês, e
 * a tela diz isso em vez de desenhar barras inventadas.
 */
const MESES_DO_GRAFICO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'];

const AnimatedNumber = ({ value }: { value: number | null }) => (
  <motion.span
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, ease: 'easeOut' }}
  >
    {value === null ? SEM_VALOR : value.toLocaleString()}
  </motion.span>
);

function tempoRelativo(iso: string, agora = Date.now()) {
  const minutos = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 60000))
  if (minutos < 60) return `${Math.max(1, minutos)} min atrás`
  const horas = Math.round(minutos / 60)
  if (horas < 24) return `${horas} ${horas === 1 ? 'hora' : 'horas'} atrás`
  const dias = Math.round(horas / 24)
  return `${dias} ${dias === 1 ? 'dia' : 'dias'} atrás`
}

export default function DashboardHome({
  clientesAtivos,
  nomeUsuario,
  resumo,
  comunicados = [],
  reputacao,
  oportunidadesDisponiveis = 0,
  solicitacoesDiretas = 0,
  situacaoVitrine,
  qualidadePerfil,
  condicoesOportunidades,
  agendamentosHoje,
}: {
  /** Publicação do perfil: com pendência, o aviso aparece no topo. */
  situacaoVitrine?: SituacaoVitrine | null
  /** Nota privada do dono, calculada no servidor. A tela só exibe. */
  qualidadePerfil?: QualidadePerfil | null
  condicoesOportunidades?: CondicoesOportunidades | null
  agendamentosHoje?: number
  clientesAtivos: number
  nomeUsuario: string
  /**
   * Oportunidades públicas esperando resposta deste prestador.
   *
   * Decide o assunto do banner do topo: com pendências ele fala de
   * oportunidades, sem pendências volta a falar da meta. Individual por
   * prestador — desconta o que ele já respondeu e o que ele dispensou.
   */
  oportunidadesDisponiveis?: number
  /**
   * Quantas das pendentes vieram do perfil deste Profissional, dirigidas a ele.
   *
   * Subconjunto de `oportunidadesDisponiveis`: o banner é o mesmo, o estado é o
   * mesmo, e a prioridade continua convite → oportunidade → meta. Só a frase
   * muda, para que "alguém escolheu você" não se confunda com "apareceu
   * trabalho na sua área".
   */
  solicitacoesDiretas?: number
  /**
   * Reputação real do prestador.
   *
   * Entra apenas nos dois cards de avaliação que o Dashboard aprovado já tem —
   * nenhum card novo é adicionado. Eram os últimos números de avaliação
   * escritos à mão no produto; agora saem da mesma agregação do card público,
   * do perfil público e de Meu Perfil.
   */
  reputacao?: { media: number | null; total: number }
  /**
   * Números reais da operação, carregados no servidor.
   *
   * Faturamento, meta, ranking e tempo de resposta ainda não têm fonte no
   * banco: os cards continuam no lugar e dizem que não há dados.
   */
  resumo?: ResumoDoPainelDTO
  /**
   * Mural institucional da Vincis.
   *
   * Não é resumo de operação: nenhum protocolo, Cliente ou Atendimento entra
   * aqui. Quem quiser a trilha de um Atendimento tem o Histórico dele; quem
   * quiser o que pede atenção pessoal tem o sino.
   */
  comunicados?: ComunicadoDTO[]
}) {
  // "Dr. Ricardo Mendes" vira "Olá, Dr. Ricardo!" — o tratamento vem do nome
  // cadastrado, nunca de dedução. Sem nome utilizável, a saudação é só "Olá!".
  const saudacao = saudacaoDeBoasVindas(nomeUsuario)
  /**
   * Convites recebidos que esta pessoa ainda nem abriu.
   *
   * Vem do mesmo resumo que alimenta os indicadores — nenhuma consulta nova, e
   * nenhum estado local: se viesse do React, um F5 depois de visualizar traria
   * o destaque de volta como se o convite fosse novo outra vez.
   */
  const convitesNovos = resumo?.convitesNovos ?? 0
  const perfilCompleto = qualidadePerfil?.estagio === 'completo'

  /**
   * Sem avaliação nenhuma a média vira traço — "0.0" afirmaria a pior reputação
   * possível a quem nunca foi avaliado. Zero só aparece quando foi contado.
   */
  const indicadoresRapidos = [
    {
      label: 'Avaliação Média',
      value: reputacao?.media != null ? reputacao.media.toFixed(1) : SEM_VALOR,
      icon: Star,
      color: 'text-amber-500',
    },
    {
      label: 'Total de Avaliações',
      value: reputacao ? String(reputacao.total) : SEM_VALOR,
      icon: Crown,
      color: 'text-amber-500',
    },
    // A plataforma não tem "tickets": sem fonte, sem número.
    { label: 'Tickets Abertos', value: SEM_VALOR, icon: Ticket, color: 'text-red-500' },
    {
      label: 'Agendamentos Hoje',
      value: agendamentosHoje === undefined ? SEM_VALOR : String(agendamentosHoje),
      icon: Calendar,
      color: 'text-green-500',
    },
  ]

  const metricas: Metrica[] = [
    {
      title: 'Clientes Ativos',
      value: clientesAtivos,
      change: 'Sua carteira',
      trend: 'up',
      icon: Users,
      color: 'badge-info',
      iconColor: 'text-info',
    },
    {
      title: 'Atendimentos Mês',
      value: resumo ? resumo.atendimentosAtivos : null,
      change: resumo ? `${resumo.atendimentosNovos} novos` : SEM_DADOS,
      trend: 'neutral',
      icon: Activity,
      color: 'badge-success',
      iconColor: 'text-success',
    },
    {
      title: 'Ganhos do Mês',
      value: null,
      change: SEM_DADOS,
      trend: 'neutral',
      icon: DollarSign,
      color: 'bg-warning/20',
      iconColor: 'text-warning',
    },
    {
      title: 'Meta Mensal',
      value: null,
      change: 'Meta não configurada',
      trend: 'neutral',
      icon: Target,
      color: 'bg-purple-500/20',
      iconColor: 'text-purple-500',
    },
  ]

  /**
   * Segunda fileira, só com contagens reais da operação. Não tem equivalente na
   * fileira de cima, por isso é adicional e usa o mesmo desenho.
   */
  const indicadoresReais = resumo
    ? [
        {
          label: 'Mensagens não lidas',
          value: String(resumo.mensagensNaoLidas),
          icon: Ticket,
          color: 'text-red-500',
        },
        {
          label: 'Convites pendentes',
          value: String(resumo.convitesPendentes),
          icon: Crown,
          color: 'text-purple-500',
        },
        {
          label: 'Aguardando ação',
          value: String(resumo.protocolosAguardandoAcao),
          icon: Activity,
          color: 'text-amber-500',
        },
        {
          label: 'Prazos vencidos',
          value: String(resumo.prazosVencidos),
          icon: Calendar,
          color: resumo.prazosVencidos > 0 ? 'text-red-500' : 'text-green-500',
        },
      ]
    : []

  const linhasDoMural = comunicados.map((comunicado) => {
      const visual = VISUAL_TIPO_COMUNICADO[comunicado.tipo]
      return {
        id: `real-${comunicado.id}`,
        type: comunicado.tipo,
        icon: visual.icone,
        color: visual.fundo,
        title: comunicado.titulo,
        description: comunicado.resumo,
        time: comunicado.publicadoEm
          ? tempoRelativo(comunicado.publicadoEm)
          : '',
      }
    })

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="mb-1 text-2xl font-bold">{saudacao}</h2>
        <p className="text-muted-foreground">
          Veja o resumo da sua atividade e mantenha o controle do seu negócio.
        </p>
      </motion.div>

      {/* Pendência da própria conta, não destaque: não disputa o banner abaixo. */}
      {situacaoVitrine && <AvisoPendenciasVitrine situacao={situacaoVitrine} />}

      {/*
        Um banner só, com três assuntos e uma ordem.

        O espaço de destaque é um: dois blocos empilhados não são destaque
        nenhum. Quem fala nele é decidido por prioridade, e a prioridade é de
        produto, não de tela:

        1. convite novo — é dirigido a **esta** pessoa, tem prazo de validade e
           alguém do outro lado esperando resposta;
        2. oportunidade pendente — aberta ao mercado, continua disponível
           enquanto ninguém responde. As solicitações **diretas** entram neste
           mesmo estado, e não num quarto banner: o que muda é a frase, que
           deixa claro que o Cliente escolheu esta pessoa;
        3. meta mensal — o aviso dourado que o Dashboard sempre teve, inclusive
           **sem** o botão "Ver Oportunidades", que ali levaria a uma tela
           vazia.

        Nada se perde na troca: o convite continua no sino e na caixa de
        Convites, e a oportunidade continua na tela de Oportunidades. O banner
        é destaque, não é a lista.

        Não existe fonte real de meta no banco, então o aviso da meta diz que
        ela não está configurada.
      */}
      {convitesNovos > 0 ? (
        <BannerConvites
          novos={convitesNovos}
          primeiroConviteId={resumo?.primeiroConviteNovoId ?? null}
        />
      ) : oportunidadesDisponiveis > 0 ? (
        <BannerOportunidades
          pendentes={oportunidadesDisponiveis}
          diretas={solicitacoesDiretas}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="bg-gradient-to-r from-amber-500/20 via-amber-500/15 to-amber-500/20 rounded-xl p-5 border border-amber-500/30"
          style={{ boxShadow: '0 0 30px rgba(240, 165, 0, 0.15)' }}
        >
          <div className="flex items-center gap-4 flex-wrap">
            <div className="h-14 w-14 rounded-2xl bg-gradient-gold flex items-center justify-center shadow-glow">
              <Rocket className="h-7 w-7 text-on-gradient" />
            </div>
            <div>
              <p className="font-semibold text-lg">
                Meta mensal não configurada
              </p>
              <p className="text-sm text-muted-foreground">
                Quando houver uma meta, seu progresso aparecerá aqui.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricas.map((metric, index) => {
          const Icon = metric.icon;
          return (
            <motion.div
              key={metric.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 + index * 0.05 }}
              whileHover={{ y: -4 }}
              className="bg-card border rounded-xl p-5 hover:shadow-lg transition-all"
            >
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">{metric.title}</p>
                  <h3 className="text-2xl font-bold">
                    <AnimatedNumber value={metric.value} />
                  </h3>
                  <div className="flex items-center gap-1">
                    {metric.trend === 'up' ? (
                      <ArrowUpRight className="w-4 h-4 text-success" />
                    ) : metric.trend === 'down' ? (
                      <ArrowDownRight className="w-4 h-4 text-destructive" />
                    ) : null}
                    <span className={`text-xs font-medium ${metric.trend === 'up' ? 'text-green-500' : metric.trend === 'down' ? 'text-red-500' : 'text-muted-foreground'}`}>
                      {metric.change}
                    </span>
                  </div>
                </div>
                <div className={`h-12 w-12 rounded-xl ${metric.color} flex items-center justify-center`}>
                  <Icon className={`w-6 h-6 ${metric.iconColor}`} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Em uma coluna só: depois dos indicadores principais e antes da receita.
          No computador, o mesmo cartão abre a coluna direita. */}
      {qualidadePerfil && (
        <div className="lg:hidden">
          <CartaoQualidadePainel qualidade={qualidadePerfil} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card border rounded-xl p-5">
            <div className="mb-4">
              <h3 className="font-semibold">Receita Mensal</h3>
            </div>
            <div className="relative flex h-64 items-end justify-between gap-2">
              {MESES_DO_GRAFICO.map((mes) => (
                <div key={mes} className="flex h-full flex-1 flex-col items-center gap-2">
                  <div className="relative h-full w-full">
                    <div className="absolute bottom-0 h-1 w-full rounded-t-lg bg-muted" />
                  </div>
                  <span className="text-xs text-muted-foreground">{mes}</span>
                </div>
              ))}
              <p className="absolute inset-x-0 bottom-6 top-0 flex items-center justify-center text-sm text-muted-foreground">
                {SEM_DADOS}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {indicadoresRapidos.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.3 + index * 0.05 }}
                  className="bg-card border rounded-xl p-4 text-center"
                >
                  <Icon className={`w-6 h-6 mx-auto mb-2 ${stat.color}`} />
                  <h4 className="text-xl font-bold">{stat.value}</h4>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </motion.div>
              );
            })}
          </div>

          {indicadoresReais.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {indicadoresReais.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.5 + index * 0.05 }}
                    className="bg-card border rounded-xl p-4 text-center"
                  >
                    <Icon className={`w-6 h-6 mx-auto mb-2 ${stat.color}`} />
                    <h4 className="text-xl font-bold">{stat.value}</h4>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-6">
          {qualidadePerfil && (
            <div className="hidden lg:block">
              <CartaoQualidadePainel qualidade={qualidadePerfil} />
            </div>
          )}
          {perfilCompleto && condicoesOportunidades && (
            <OportunidadesCrescimento condicoes={condicoesOportunidades} completo />
          )}
          <div className="bg-card border rounded-xl">
            <div className="p-5 border-b">
              <h3 className="font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Atividade Recente
              </h3>
            </div>
            {/*
              Altura fixa com rolagem interna.

              O mural cresce com o tempo — três comunicados hoje, trinta em um
              mês — e sem teto o card empurraria a coluna inteira para baixo,
              esticando a página a cada aviso novo. `max-h` com rolagem própria
              mantém o Dashboard do tamanho aprovado sem encolher fonte nem
              espaçamento: o que muda é quanto se vê de uma vez, não o desenho.
            */}
            <div className="max-h-[26rem] overflow-y-auto p-4 space-y-4">
              {linhasDoMural.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma atividade recente</p>
              )}
              {linhasDoMural.map((activity, index) => (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 + index * 0.1 }}
                  className="flex items-start gap-3 group"
                >
                  <div className={`h-10 w-10 rounded-xl ${activity.color} flex items-center justify-center text-lg flex-shrink-0`}>
                    {activity.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium group-hover:text-primary transition-colors">{activity.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{activity.description}</p>
                    <p className="text-xs text-muted-foreground mt-1">{activity.time}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-500/10 to-primary/10 border border-amber-500/20 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Zap className="w-5 h-5 text-amber-500" />
              <h3 className="font-semibold">Dica do Dia</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Clientes valorizam respostas rápidas! Seu tempo de resposta: sem dados suficientes.
            </p>
            <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
              <Crown className="w-4 h-4" />
              <span className="text-muted-foreground">Ranking: sem dados suficientes</span>
            </div>
          </div>
        </div>
      </div>

      {!perfilCompleto && condicoesOportunidades && (
        <OportunidadesCrescimento condicoes={condicoesOportunidades} completo={false} />
      )}
    </div>
  );
}
