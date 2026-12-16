import { historiaDePaciente } from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

export type { Anamnesis, Derivacion, Evolucion, HistoriaClinica } from '@dental/datos'

/**
 * Anamnesis vigente y evolución de un paciente (0018). La usan la ficha del
 * paciente y el detalle de la cita, con la misma clave de caché.
 */
export function consultaHistoria(pacienteId: string) {
  return {
    queryKey: ['historia', pacienteId],
    queryFn: () => historiaDePaciente(supabase, pacienteId),
  }
}

/** Id de quien entró: para saber qué evoluciones puede corregir. */
export function consultaUsuario() {
  return {
    queryKey: ['usuario'],
    queryFn: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
    staleTime: Infinity,
  }
}
