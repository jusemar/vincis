import {
  BadgeCheck,
  CalendarClock,
  Camera,
  GraduationCap,
  IdCard,
  Package,
  Tags,
  User,
  type LucideIcon,
} from 'lucide-react'
import type { CriterioQualidade } from '../types/qualidade-perfil'

/**
 * Textos e ícones de cada melhoria. Só apresentação: quem decide o que está
 * pendente, e quanto vale, é `lib/qualidade-perfil.ts`.
 */
export const MELHORIAS_PERFIL: Record<CriterioQualidade, { icone: LucideIcon; titulo: string; beneficio: string }> = {
  foto: {
    icone: Camera,
    titulo: 'Adicione sua foto profissional',
    beneficio: 'Transmita confiança desde o primeiro contato.',
  },
  sobre: { icone: User, titulo: 'Conte mais sobre você', beneficio: 'Crie uma conexão com potenciais clientes.' },
  servicos: {
    icone: Package,
    titulo: 'Apresente seus serviços',
    beneficio: 'Mostre quais necessidades você pode atender.',
  },
  formacao: {
    icone: GraduationCap,
    titulo: 'Informe sua formação',
    beneficio: 'Valorize seus conhecimentos e sua trajetória.',
  },
  especialidades: {
    icone: Tags,
    titulo: 'Informe suas especialidades',
    beneficio: 'Mostre aos clientes suas áreas de atuação.',
  },
  identificacao: {
    icone: IdCard,
    titulo: 'Complete sua identificação',
    beneficio: 'Mostre quem você é e onde atende.',
  },
  registro: {
    icone: BadgeCheck,
    titulo: 'Informe seu registro profissional',
    beneficio: 'Dê segurança a quem procura um profissional habilitado.',
  },
  agenda: { icone: CalendarClock, titulo: 'Configure sua agenda', beneficio: 'Facilite o agendamento de atendimentos.' },
}

/** Ordem aprovada da lista; não é a ordem de desempate dos pesos. */
export const ORDEM_MELHORIAS: CriterioQualidade[] = [
  'foto',
  'sobre',
  'servicos',
  'formacao',
  'especialidades',
  'identificacao',
  'registro',
  'agenda',
]

/** "Melhorar meu perfil": abre Meu Perfil já com as melhorias expandidas. */
export const ROTA_MELHORAR_PERFIL = '/admin?pagina=profile&melhorar=1'
export const ROTA_CONFIGURAR_AGENDA = '/admin?pagina=appointments&vista=configuracao'
