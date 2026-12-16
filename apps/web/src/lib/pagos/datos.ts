import { pagosDePaciente } from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

export { datosDeRecibo } from '@dental/datos'
export type { Movimiento, PagosDelPaciente, Presupuesto } from '@dental/datos'

/** Presupuestos y movimientos de un paciente (0026). */
export function consultaPagos(pacienteId: string) {
  return {
    queryKey: ['pagos', pacienteId],
    queryFn: () => pagosDePaciente(supabase, pacienteId),
  }
}
