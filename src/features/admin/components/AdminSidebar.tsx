"use client";

import { moduloDemonstracaoOculto } from "../constants/modulos-demonstracao";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  Ticket,
  Calendar,
  DollarSign,
  Star,
  User,
  Award,
  Settings,
  Headphones,
  Target,
  UsersRound,
  Megaphone,
  CalendarClock,
  BadgeDollarSign,
  Landmark,
  BookOpen,
  FileText,
  type LucideIcon,
  Handshake,
  PenLine,
} from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  modulosDaCentral,
  recursosPermitidos,
  ROTA_ADMIN,
} from "../constants/recursos";
import { ROTA_MEUS_PRECOS } from "@/features/precificacao-profissional/constants/precificacao-profissional";
import {
  ROTA_MEUS_CLIENTES_VINCIS,
  ROTULO_MEUS_CLIENTES_VINCIS,
} from "@/features/assinaturas/constants/contador-responsavel";
import {
  ROTA_DOCUMENTOS_FISCAIS,
  ROTULO_DOCUMENTOS_FISCAIS,
} from "@/features/documentos-fiscais/constants/rotas";
import { ROTA_MEUS_ARTIGOS, ROTULO_MEUS_ARTIGOS } from "@/features/conhecimento/constants/rotas";
import { LogoVincis } from "@/components/shared/LogoVincis";

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  nomeUsuario: string;
  /**
   * Reputação real do prestador, para o rodapé.
   *
   * Antes o rodapé trazia "★ 4.8 · 124 avaliações" escrito à mão. O formato
   * continua o mesmo — nota, ponto médio e quantidade —, mas os dois números
   * agora vêm da mesma agregação que o card público usa. Ausente (carregamento
   * ou perfil sem reputação) cai no traço, nunca num número inventado.
   */
  reputacao?: { media: number | null; total: number };
  /**
   * A sessão administra a plataforma.
   *
   * Vem do acesso autenticado, resolvido pelo `AdminShell` — não da rota
   * aberta. É o mesmo valor que decide o menu mobile, para que um item nunca
   * apareça num e falte no outro. O que ele acrescenta é um **grupo a mais**:
   * o menu do painel continua inteiro por baixo dele.
   */
  ehGestor?: boolean;
  /**
   * O perfil da conta enxerga documentos fiscais.
   *
   * Vem da mesma tabela de permissões que o servidor consulta. A rota confere
   * tudo de novo — isto só evita oferecer uma porta fechada.
   */
  podeVerDocumentosFiscais?: boolean;
  /** Contador parceiro Vincis — mostra "Meus clientes Vincis". Vem da sessão. */
  contadorParceiroVincis?: boolean;
  /**
   * A conta exerce operação profissional.
   *
   * O menu do painel leva a telas do prestador; sem cadastro de prestador elas
   * abririam vazias. Quem administra a plataforma e ainda não presta serviço vê
   * só o Início e a Gestão da Plataforma — e passa a ver o painel inteiro no dia
   * em que completar o cadastro, sem nenhuma mudança de código.
   */
  ehPrestador?: boolean;
  /** Prestador Profissional: oferece "Meus preços" (mensalidade). Colaborador não. */
  ofereceMensalidade?: boolean;
}

/**
 * Navegação do painel.
 *
 * `Serviços` saiu daqui: o catálogo do prestador passou a viver em
 * `Meu Perfil → Serviços`, e o trabalho contratado é executado em
 * `Atendimentos`. A rota `?pagina=services` continua existindo — só deixou de
 * ser um destino do menu operacional.
 */
const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "clients", label: "Clientes", icon: Users },
  // Rota própria, como Meus preços: a lista é filtrada e paginada no banco a
  // cada visita, e virar seção faria `/admin` carregar documentos fiscais para
  // quem só foi ver a Agenda.
  {
    id: "documentos-fiscais",
    label: ROTULO_DOCUMENTOS_FISCAIS,
    icon: FileText,
    rota: ROTA_DOCUMENTOS_FISCAIS,
    exigeFiscal: true,
  },
  { id: "team", label: "Equipe", icon: UsersRound },
  { id: "tickets", label: "Mensagens", icon: Ticket, badge: 3 },
  { id: "appointments", label: "Agenda", icon: Calendar },
  { id: "atendimentos", label: "Atendimentos", icon: Headphones },
  // Oportunidade é a etapa anterior à contratação: entra como destino próprio,
  // vizinho de Atendimentos, e nunca dentro deles.
  { id: "oportunidades", label: "Oportunidades", icon: Target },
  // Só contador parceiro Vincis: planos recorrentes da Vincis sob a
  // responsabilidade dele. Rota própria, carregada no servidor.
  {
    id: "meus-clientes-vincis",
    label: ROTULO_MEUS_CLIENTES_VINCIS,
    icon: Handshake,
    rota: ROTA_MEUS_CLIENTES_VINCIS,
    exigeParceiroVincis: true,
  },
  { id: "financial", label: "Financeiro", icon: DollarSign },
  { id: "reviews", label: "Avaliações", icon: Star },
  // Rota própria, e não uma seção de `?pagina=`: a tela lê a grade de
  // referência e a configuração no servidor, e transformá-la numa seção do
  // painel faria `/admin` carregar as duas em toda visita — inclusive para
  // quem foi ver a Agenda.
  { id: "meus-precos", label: "Meus preços", icon: BadgeDollarSign, rota: ROTA_MEUS_PRECOS, exigeMensalidade: true },
  // Central de Conhecimento: os artigos do próprio prestador. Rota própria
  // (lista e editor carregados no servidor), como Meus preços.
  { id: "meus-artigos", label: ROTULO_MEUS_ARTIGOS, icon: PenLine, rota: ROTA_MEUS_ARTIGOS },
  { id: "profile", label: "Meu Perfil", icon: User },
  { id: "achievements", label: "Conquistas", icon: Award },
];

/**
 * Ícone de cada recurso administrativo que é rota própria.
 *
 * A lista de recursos e a regra de quem os vê ficam no registro central
 * (`constants/recursos`); aqui mora só o desenho. Recurso novo sem ícone cai
 * num padrão em vez de sumir do menu.
 */
const ICONE_DO_RECURSO: Record<string, LucideIcon> = {
  central: Landmark,
  manual: BookOpen,
  usuarios: Users,
  comunicados: Megaphone,
  consultorias: CalendarClock,
  precificacao: BadgeDollarSign,
};

export default function AdminSidebar({
  isCollapsed,
  onToggle,
  nomeUsuario,
  reputacao,
  ehGestor = false,
  ehPrestador = true,
  podeVerDocumentosFiscais = false,
  contadorParceiroVincis = false,
  ofereceMensalidade = false,
}: SidebarProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  // Fora da raiz do painel a pessoa está num recurso com rota própria: nenhum
  // item de `?pagina=` pode ficar aceso, ou "Dashboard" marcaria presença onde
  // não está.
  const noPainel = pathname === ROTA_ADMIN;
  const currentPage = noPainel ? searchParams.get("pagina") || "dashboard" : "";
  // Uma só lista, filtrada pela autorização real — e não pela tela em que a
  // pessoa está. O menu mobile lê exatamente esta função.
  const recursos = recursosPermitidos({ ehGestor });
  // Qualquer módulo da Central conta como "estar na Central" para a barra.
  const emModuloDaCentral = modulosDaCentral().some(
    ({ rota }) => pathname === rota || pathname.startsWith(`${rota}/`),
  );

  return (
    <aside className={`sidebar ${isCollapsed ? "" : "expanded"}`}>
      {/* Logo */}
      <div className="logo-wrap">
        {/* Recolhida: só o V. Expandida: a logo completa (troca em CSS). */}
        <LogoVincis variante="simbolo" tamanho="sm" className="logo-mark" />
        <LogoVincis tamanho="sm" rotulo="" className="logo-text" />
      </div>

      {/* Nav Items */}
      <nav
        style={{
          flex: 1,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        {!ehPrestador ? (
          <Link href={ROTA_ADMIN} style={{ textDecoration: "none" }}>
            <motion.button
              className={`nav-btn ${noPainel ? "active" : ""}`}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={onToggle}
            >
              <LayoutDashboard size={18} className="nav-icon" />
              <span className="nav-label">Início</span>
            </motion.button>
          </Link>
        ) : null}

        {ehPrestador &&
          navItems
            .filter((item) => !("exigeFiscal" in item) || podeVerDocumentosFiscais)
            .filter((item) => !("exigeParceiroVincis" in item) || contadorParceiroVincis)
            .filter((item) => !("exigeMensalidade" in item) || ofereceMensalidade)
            // Módulos com dados fictícios ficam fora do menu em produção.
            .filter((item) => !moduloDemonstracaoOculto(item.id))
            .map((item) => {
          // Um item pode ser uma seção do painel (`?pagina=`) ou uma rota
          // própria. Quem tem `rota` acende pelo caminho aberto; os demais
          // continuam acendendo pela seção, exatamente como antes.
          const rota = "rota" in item ? item.rota : undefined;
          const isActive = rota
            ? pathname === rota || pathname.startsWith(`${rota}/`)
            : currentPage === item.id;
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={
                rota ?? (item.id === "dashboard" ? "/admin" : `/admin?pagina=${item.id}`)
              }
              style={{ textDecoration: "none" }}
            >
              <motion.button
                className={`nav-btn ${isActive ? "active" : ""}`}
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.98 }}
                onClick={onToggle}
              >
                <Icon size={18} className="nav-icon" />
                <span className="nav-label">{item.label}</span>
                {item.badge && (
                  <span
                    style={{
                      marginLeft: "auto",
                      height: 20,
                      minWidth: 20,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: "999px",
                      background: "hsl(var(--primary))",
                      color: "hsl(var(--primary-foreground))",
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "0 6px",
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </motion.button>
            </Link>
          );
        })}

        {/*
          A porta da plataforma, para quem administra a Vincis.

          É **um** item ao lado dos demais, e não um grupo com cinco linhas: os
          módulos (Usuários, Comunicados, Consultorias, Precificação) vivem
          dentro da Central. Quem opera o próprio escritório o dia inteiro não
          precisa de cinco linhas de administração competindo com o trabalho
          dele na mesma barra.
        */}
        {recursos.map((recurso) => {
          const Icon = ICONE_DO_RECURSO[recurso.id] ?? LayoutDashboard;
          const isActive =
            pathname === recurso.rota ||
            pathname.startsWith(`${recurso.rota}/`) ||
            // Estar num módulo da Central mantém a Central acesa: é o nível
            // acima dele, e a barra precisa dizer onde a pessoa está.
            (recurso.id === "central" && emModuloDaCentral);
          return (
            <Link
              key={recurso.id}
              href={recurso.rota}
              style={{ textDecoration: "none" }}
            >
              <motion.button
                className={`nav-btn ${isActive ? "active" : ""}`}
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.98 }}
                onClick={onToggle}
              >
                <Icon size={18} className="nav-icon" />
                <span className="nav-label">{recurso.rotulo}</span>
              </motion.button>
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <button className="nav-btn" onClick={() => {}}>
        <Settings size={18} className="nav-icon" />
        <span className="nav-label">Configurações</span>
      </button>

      {/* Footer: Avatar + Nome */}
      <div className="sidebar-footer">
        <div className="sidebar-avatar">
          {nomeUsuario
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((parte) => parte[0])
            .join("")
            .toUpperCase()}
        </div>
        <div className="nav-label" style={{ opacity: 1, width: "auto" }}>
          <p style={{ fontSize: 12, fontWeight: 600 }}>{nomeUsuario}</p>
          {/* Reputação é coisa de quem presta serviço: na Gestão não há nota a
              exibir, e um "★ — · 0 avaliações" ali seria um dado inventado. */}
          {ehGestor ? (
            <p style={{ fontSize: 10, color: "hsl(var(--primary))" }}>
              Central Vincis
            </p>
          ) : (
            <p style={{ fontSize: 10, color: "hsl(var(--primary))" }}>
              ★{' '}
              {reputacao?.media != null
                ? reputacao.media.toFixed(1)
                : '—'}{' '}
              · {reputacao?.total ?? 0} avaliações
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
