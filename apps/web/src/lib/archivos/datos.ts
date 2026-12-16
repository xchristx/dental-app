import { archivosDePaciente } from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

export type { Archivo, ArchivosDelPaciente } from '@dental/datos'

/**
 * Radiografías, fotos y comprobantes de un paciente (0027, 0029), con URLs
 * firmadas para verlas. La ficha, el panel de la pieza y el recibo comparten esta consulta.
 */
export function consultaArchivos(pacienteId: string) {
  return {
    queryKey: ['archivos', pacienteId],
    queryFn: () => archivosDePaciente(supabase, pacienteId),
    // Las URLs vencen en una hora: se renuevan antes.
    staleTime: 30 * 60 * 1000,
  }
}
