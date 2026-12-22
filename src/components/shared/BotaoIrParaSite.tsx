import Link from 'next/link'
import { motion } from 'framer-motion'
import { Home } from 'lucide-react'

const LinkAnimado = motion.create(Link)

/**
 * Volta das áreas autenticadas para a página inicial pública.
 *
 * É só um link: a sessão continua valendo, e de lá o menu da conta oferece
 * "Meu painel". Mesmas medidas e animação do `ThemeToggle`, ao lado do qual
 * ele sempre aparece.
 */
export default function BotaoIrParaSite() {
  return (
    <LinkAnimado
      href="/"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card sm:h-12 sm:w-12"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      aria-label="Ir para o site"
      title="Ir para o site"
    >
      <Home className="h-4 w-4 text-amber-600 sm:h-5 sm:w-5 dark:text-primary" aria-hidden />
    </LinkAnimado>
  )
}
