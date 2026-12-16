import { COLUMNAS_CODIGO, codigoDeFila, odontogramaDePaciente, type Codigo } from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

export type { Codigo, ExamenBucal, Odontograma, RegistroCargado } from '@dental/datos'

export interface CodigoCatalogo extends Codigo {
  /** Si ya hay registros con este código: no cambia de tipo, caras ni grado (0022). */
  usado: boolean
}

/** El catálogo de la organización para editarlo en Ajustes (0022). */
export const consultaCatalogo = {
  queryKey: ['odontograma', 'catalogo'],
  queryFn: async (): Promise<CodigoCatalogo[]> => {
    const [codigos, usados] = await Promise.all([
      supabase
        .from('odontograma_codigos')
        .select(COLUMNAS_CODIGO)
        .order('orden')
        .order('abreviatura'),
      supabase.rpc('odontograma_codigos_usados'),
    ])
    if (codigos.error) throw new Error(`No se pudo leer el catálogo: ${codigos.error.message}`)
    if (usados.error) throw new Error(`No se pudo leer el catálogo: ${usados.error.message}`)
    const enUso = new Set(usados.data)
    return codigos.data.map((c) => ({ ...codigoDeFila(c), usado: enUso.has(c.id) }))
  },
}

/** Catálogo y registros vigentes de un paciente (0020). */
export function consultaOdontograma(pacienteId: string) {
  return {
    queryKey: ['odontograma', pacienteId],
    queryFn: () => odontogramaDePaciente(supabase, pacienteId),
  }
}
