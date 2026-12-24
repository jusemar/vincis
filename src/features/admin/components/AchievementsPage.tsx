import { motion } from 'framer-motion';
import {
  Trophy,
  Medal,
  Crown,
  Zap,
  Target,
  Star,
  Rocket,
  Flame,
  Gift,
  TrendingUp,
  Check,
  Lock,
} from 'lucide-react';

/**
 * As conquistas existem como proposta, mas ainda não são calculadas: enquanto
 * não houver cálculo, a tela mostra a estrutura e diz que faltam dados, sem
 * progresso, pontos ou posição inventados.
 */
const SEM_DADOS = 'Sem dados suficientes';

const achievements = [
  {
    id: 1,
    title: 'Resposta Rápida',
    description: 'Responda 10 tickets em menos de 1 hora',
    icon: Zap,
    color: 'from-yellow-500/20 to-orange-500/20',
    iconColor: 'text-yellow-500',
    reward: 50,
    unlocked: false,
  },
  {
    id: 2,
    title: 'Meta do Mês',
    description: 'Atingir R$ 12.000 em serviços',
    icon: Target,
    color: 'from-blue-500/20 to-purple-500/20',
    iconColor: 'text-blue-500',
    reward: 100,
    unlocked: false,
  },
  {
    id: 3,
    title: 'Avaliação Perfeita',
    description: 'Receba 20 avaliações com 5 estrelas',
    icon: Star,
    color: 'from-amber-500/20 to-yellow-500/20',
    iconColor: 'text-amber-500',
    reward: 75,
    unlocked: false,
  },
  {
    id: 4,
    title: 'Primeiro Cliente',
    description: 'Atenda seu primeiro cliente',
    icon: Trophy,
    color: 'from-green-500/20 to-emerald-500/20',
    iconColor: 'text-green-500',
    reward: 25,
    unlocked: true,
  },
  {
    id: 5,
    title: 'Veterano',
    description: 'Atenda 50 clientes',
    icon: Medal,
    color: 'from-purple-500/20 to-pink-500/20',
    iconColor: 'text-purple-500',
    reward: 150,
    unlocked: false,
  },
  {
    id: 6,
    title: 'Super Profissional',
    description: 'Complete 100 serviços',
    icon: Crown,
    color: 'from-amber-500/20 to-amber-600/20',
    iconColor: 'text-amber-500',
    reward: 200,
    unlocked: false,
  },
  {
    id: 7,
    title: 'Estrela em Alta',
    description: 'Mantenha 4.8+ de média por 30 dias',
    icon: Rocket,
    color: 'from-red-500/20 to-orange-500/20',
    iconColor: 'text-red-500',
    reward: 125,
    unlocked: false,
  },
  {
    id: 8,
    title: 'Em Chamas',
    description: 'Complete 10 serviços em uma semana',
    icon: Flame,
    color: 'from-orange-500/20 to-red-500/20',
    iconColor: 'text-orange-500',
    reward: 100,
    unlocked: true,
  },
];

const completedAchievements = achievements.filter(a => a.unlocked);
const inProgressAchievements = achievements.filter(a => !a.unlocked);

export default function AchievementsPage() {
  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between flex-wrap gap-4"
      >
        <div>
          <h2 className="text-2xl font-bold">Conquistas</h2>
          <p className="text-muted-foreground">Acompanhe seu progresso e desbloqueie recompensas.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="bg-gradient-gold rounded-xl px-5 py-3 flex items-center gap-3">
            <Gift className="w-5 h-5 text-on-gradient" />
            <div>
              <p className="text-xs opacity-70">Total conquistado</p>
              <p className="text-lg font-bold text-on-gradient">—</p>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card border rounded-xl p-5 flex items-center gap-4"
        >
          <div className="h-14 w-14 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Trophy className="w-7 h-7 text-amber-500" />
          </div>
          <div>
            <p className="text-2xl font-bold">—</p>
            <p className="text-sm text-muted-foreground">Conquistas desbloqueadas</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-card border rounded-xl p-5 flex items-center gap-4"
        >
          <div className="h-14 w-14 rounded-xl bg-blue-500/10 flex items-center justify-center">
            <TrendingUp className="w-7 h-7 text-blue-500" />
          </div>
          <div>
            <p className="text-2xl font-bold">—</p>
            <p className="text-sm text-muted-foreground">Em andamento</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-amber-500/10 to-primary/10 border border-amber-500/20 rounded-xl p-5 flex items-center gap-4"
        >
          <div className="h-14 w-14 rounded-xl bg-gradient-gold flex items-center justify-center shadow-glow">
            <Crown className="w-7 h-7 text-on-gradient" />
          </div>
          <div>
            <p className="text-sm font-medium">Ranking do mês</p>
            <p className="text-2xl font-bold text-primary">—</p>
            <p className="text-xs text-muted-foreground">{SEM_DADOS}</p>
          </div>
        </motion.div>
      </div>

      {completedAchievements.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Check className="w-5 h-5 text-muted-foreground" />
            Conquistas Desbloqueadas
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {completedAchievements.map((achievement, index) => {
              const Icon = achievement.icon;
              return (
                <motion.div
                  key={achievement.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 + index * 0.05 }}
                  className={`bg-gradient-to-br ${achievement.color} border border-green-500/20 rounded-xl p-5 relative overflow-hidden`}
                >
                  <div className={`h-12 w-12 rounded-xl bg-gradient-to-br ${achievement.color} flex items-center justify-center mb-3`}>
                    <Icon className={`w-6 h-6 ${achievement.iconColor}`} />
                  </div>
                  <h4 className="font-semibold">{achievement.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1">{achievement.description}</p>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-green-500/20">
                    <span className="text-xs text-muted-foreground font-medium">{SEM_DADOS}</span>
                    <span className="text-xs bg-green-500/20 text-green-500 px-2 py-1 rounded-full">
                      +{achievement.reward} pontos
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
      >
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Target className="w-5 h-5 text-primary" />
          Em Progresso
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {inProgressAchievements.map((achievement, index) => {
            const Icon = achievement.icon;
            return (
              <motion.div
                key={achievement.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + index * 0.05 }}
                className="bg-card border rounded-xl p-5 hover:shadow-lg transition-all"
              >
                <div className={`h-12 w-12 rounded-xl bg-gradient-to-br ${achievement.color} flex items-center justify-center mb-3`}>
                  <Icon className={`w-6 h-6 ${achievement.iconColor}`} />
                </div>
                <h4 className="font-semibold">{achievement.title}</h4>
                <p className="text-sm text-muted-foreground mt-1">{achievement.description}</p>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-muted-foreground">Progresso</span>
                    <span className="font-medium">{SEM_DADOS}</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2.5">
                  </div>
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <span className="text-xs text-muted-foreground">Recompensa</span>
                  <span className="text-sm bg-primary/10 text-primary px-3 py-1 rounded-full">
                    +{achievement.reward} pontos
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="bg-muted/50 rounded-xl p-6 border border-dashed"
      >
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
            <Lock className="w-5 h-5 text-muted-foreground" />
          </div>
          <div>
            <h4 className="font-semibold">Mais conquistas estão por vir!</h4>
            <p className="text-sm text-muted-foreground">Continue atendendo clientes para desbloquear novas conquistas.</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}