/** Botão de adicionar/trocar foto, em `GerenciadorAvatarProfissional`. */
export const SELETOR_FOTO_PERFIL = '[data-acao="foto-perfil"]'

/**
 * Leva a pessoa ao campo e o põe em foco (só navegador).
 *
 * Espera o próximo quadro porque a aba ou etapa de destino pode ter sido aberta
 * no mesmo clique. Devolve pelo callback se o campo existe e aceita edição.
 */
export function levarAoCampo(seletor: string, aoTerminar?: (editavel: boolean) => void) {
  requestAnimationFrame(() => {
    const alvo = document.querySelector<HTMLElement>(seletor)
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    alvo?.scrollIntoView({ block: 'center', behavior: reduzido ? 'auto' : 'smooth' })
    alvo?.focus({ preventScroll: true })
    aoTerminar?.(Boolean(alvo) && !alvo!.matches(':disabled'))
  })
}
