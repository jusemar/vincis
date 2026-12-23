"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Headset } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import {
  BotoesAuth,
  ModalEntrar,
  ModalCadastro,
  useAuth,
  useControleModais,
} from "@/features/usuarios";
import { MenuUsuarioPublico } from "@/features/usuarios/components/MenuUsuarioPublico";
import { MenuCmsDesktop, MenuCmsMobile } from "@/features/cms/components/publico/MenuCabecalhoCms";
import type { ItemMenuPublico } from "@/features/cms/nucleo/lib/arvore-navegacao";
import { LogoVincis } from "@/components/shared/LogoVincis";

/**
 * Links fixos: levam a rotas da própria aplicação, que o CMS não representa (ele
 * só aponta para páginas dele). Os itens do CMS entram depois destes.
 */
const navLinks = [
  { name: "Início", href: "/", type: "route" },
  { name: "Profissionais", href: "/profissionais", type: "route" },
  { name: "Conhecimento", href: "/conhecimento", type: "route" },
  { name: "Parceiros", href: "/parceiros", type: "route" },
  { name: "Preços", href: "/precos", type: "route" },
];

type NavigationNextProps = {
  mostrarEmissor?: boolean;
  /**
   * Itens do menu vindos do CMS, lidos no servidor pelo layout raiz. Desktop e
   * mobile usam a mesma lista. Vazio mantém só os links fixos.
   */
  menuCms?: ItemMenuPublico[];
};

export default function NavigationNext({ menuCms = [], mostrarEmissor = false }: NavigationNextProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { modalAberto, abrir, fechar, alternarPara } = useControleModais();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { usuario, estaCarregando } = useAuth();

  /**
   * `?entrar=1` abre o login em **qualquer** página pública, e não só na home.
   *
   * Quem foi mandado para cá a partir da solicitação de orçamento precisa
   * continuar em `/profissionais` depois de entrar — e o parâmetro chega por
   * navegação do lado do cliente, sem recarregar a página. Por isso o efeito
   * observa a query, e não apenas o caminho: dependendo só do `pathname`, ir de
   * `/profissionais` para `/profissionais?entrar=1` não dispararia nada.
   */
  const links = mostrarEmissor || usuario?.emissorFiscalLiberado
    ? [...navLinks, { name: "Emitir nota fiscal", href: "/emitir-nota-fiscal", type: "route" }]
    : navLinks;

  const pedidoDeEntrar = searchParams.get("entrar") === "1";

  useEffect(() => {
    if (!pedidoDeEntrar) return;

    abrir("entrar");
    const url = new URL(window.location.href);
    url.searchParams.delete("entrar");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [abrir, pathname, pedidoDeEntrar]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (href: string) => {
    if (href.startsWith("/#")) {
      const element = document.querySelector(href.substring(1));
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
    setIsMobileMenuOpen(false);
  };

  const isLinkActive = (link: (typeof navLinks)[0]) => {
    if (link.type === "route") {
      // Seções com páginas filhas (artigo, perfil amigável) seguem acesas.
      return link.href === "/" ? pathname === "/" : pathname === link.href || pathname.startsWith(`${link.href}/`);
    }
    return false; // Uma âncora não representa a página inteira como ativa.
  };

  return (
    <>
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
        // `pt-safe` mantém o cabeçalho abaixo do notch quando o viewport é `cover`.
        className={`pt-safe fixed left-0 right-0 top-0 z-50 transition-all duration-500 ${
          isScrolled ? "glass py-3" : "bg-transparent py-5"
        }`}
      >
        <div className="px-safe mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              {/* Altura igual à do selo anterior (40px): o cabeçalho não cresce. */}
              <Link href="/" aria-label="Vincis — página inicial" className="flex items-center">
                <LogoVincis tamanho="md" rotulo="" prioritaria />
              </Link>
            </motion.div>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-1">
              {links.map((link, index) => {
                const active = isLinkActive(link);
                return (
                  <motion.div
                    key={link.name}
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    {link.type === "route" ? (
                      <Link
                        href={link.href}
                        prefetch={link.href === "/emitir-nota-fiscal" ? false : undefined}
                        className="relative px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
                      >
                        {link.name}
                        <span
                          className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 bg-primary transition-all duration-300 ${
                            active ? "w-1/2" : "w-0 group-hover:w-1/2"
                          }`}
                        />
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        onClick={(e) => {
                          if (pathname === "/") {
                            e.preventDefault();
                            scrollToSection(link.href);
                          } else {
                            setIsMobileMenuOpen(false);
                          }
                        }}
                        className="relative px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
                      >
                        {link.name}
                        <span
                          className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 bg-primary transition-all duration-300 ${
                            active ? "w-1/2" : "w-0 group-hover:w-1/2"
                          }`}
                        />
                      </a>
                    )}
                  </motion.div>
                );
              })}
              <MenuCmsDesktop itens={menuCms} pathname={pathname} />
            </div>

            {/* Right side buttons */}
            <div className="hidden lg:flex items-center gap-3">
              <Link
                href="/suporte"
                className="p-2 text-foreground/70 hover:text-primary transition-colors"
                title="Suporte"
              >
                <Headset className="w-5 h-5" />
              </Link>
              <ThemeToggle />
              {/* Autenticado, o cabeçalho público mostra o estado logado em
                  vez de Entrar/Criar conta: o Cliente continua navegando pelo
                  marketplace e alcança a própria área pelo menu. */}
              {!estaCarregando && usuario ? (
                <MenuUsuarioPublico />
              ) : (
                <BotoesAuth
                  onAbrirEntrar={() => abrir("entrar")}
                  onAbrirCadastro={() => abrir("cadastro")}
                />
              )}
            </div>

            {/* Mobile Menu Button */}
            <div className="flex items-center gap-2 lg:hidden">
              <ThemeToggle />
              <motion.button
                aria-label={isMobileMenuOpen ? "Fechar menu" : "Abrir menu"}
                aria-expanded={isMobileMenuOpen}
                // 44px de alvo de toque — o `p-2` anterior dava 40px.
                className="flex h-11 w-11 items-center justify-center rounded-xl text-foreground"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                whileTap={{ scale: 0.9 }}
              >
                {isMobileMenuOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </motion.button>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-40 lg:hidden"
          >
            <div
              className="absolute inset-0 bg-background/95 backdrop-blur-xl"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            {/*
              O painel precisa de teto de altura e rolagem própria: com seis
              links mais as ações de conta ele ultrapassa a tela em celular
              deitado (375px de altura) e, sem isto, "Entrar"/"Criar conta"
              ficavam fora do alcance. `dvh` desconta as barras do navegador e
              `bottom-4` garante respiro mesmo quando o conteúdo é curto.
            */}
            <motion.div
              className="rolagem-contida absolute left-4 right-4 top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl glass-card p-4 sm:p-6"
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
            >
              <div className="flex flex-col gap-1">
                {links.map((link, index) => (
                  <motion.div
                    key={link.name}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    {link.type === "route" ? (
                      <Link
                        href={link.href}
                        prefetch={link.href === "/emitir-nota-fiscal" ? false : undefined}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex min-h-11 items-center gap-3 rounded-lg px-4 py-3 text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {link.name}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        onClick={(e) => {
                          if (pathname === "/") {
                            e.preventDefault();
                            scrollToSection(link.href);
                          } else {
                            setIsMobileMenuOpen(false);
                          }
                        }}
                        className="flex min-h-11 items-center gap-3 rounded-lg px-4 py-3 text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {link.name}
                      </a>
                    )}
                  </motion.div>
                ))}
                <MenuCmsMobile itens={menuCms} aoNavegar={() => setIsMobileMenuOpen(false)} />
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="mt-4 flex flex-col gap-2"
                >
                  {!estaCarregando && usuario ? (
                    <MenuUsuarioPublico
                      variant="mobile"
                      aoNavegar={() => setIsMobileMenuOpen(false)}
                    />
                  ) : (
                    <BotoesAuth
                      variant="mobile"
                      onAbrirEntrar={() => {
                        setIsMobileMenuOpen(false);
                        abrir("entrar");
                      }}
                      onAbrirCadastro={() => {
                        setIsMobileMenuOpen(false);
                        abrir("cadastro");
                      }}
                    />
                  )}
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ModalEntrar
        aberto={modalAberto === "entrar"}
        onFechar={fechar}
        onAbrirCadastro={() => alternarPara("cadastro")}
      />
      <ModalCadastro
        aberto={modalAberto === "cadastro"}
        onFechar={fechar}
        onAbrirEntrar={() => alternarPara("entrar")}
      />
    </>
  );
}
