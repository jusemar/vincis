import { dataLocalDoInstante } from './tempo'

/**
 * Consultorias de hoje, no fuso de cada uma. Conta também as que já passaram ou
 * foram concluídas no dia; cancelada não é agendamento.
 */
export function contarConsultoriasDeHoje(
  consultorias: { data: string; timezone: string; status: string }[],
  agora = new Date(),
): number {
  return consultorias.filter(
    ({ data, timezone, status }) => status !== 'cancelada' && data === dataLocalDoInstante(agora, timezone),
  ).length
}
