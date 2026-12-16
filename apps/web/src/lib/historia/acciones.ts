import {
  borrarDerivacion as borrarDerivacionEn,
  borrarEvolucion as borrarEvolucionEn,
  guardarAnamnesis as guardarAnamnesisEn,
  guardarDerivacion as guardarDerivacionEn,
  guardarEvolucion as guardarEvolucionEn,
  type ResultadoHistoria,
} from '@dental/datos'
import { refrescar } from '@/lib/consultas'
import { supabase } from '@/lib/supabase/cliente'

export type { ResultadoHistoria } from '@dental/datos'

/** Después de guardar, la página vuelve a leer lo que cambió. */
function refrescarSiSalio(resultado: ResultadoHistoria): ResultadoHistoria {
  if (resultado.ok) refrescar()
  return resultado
}

/** Guarda una versión nueva de la anamnesis: nunca se edita la anterior. */
export const guardarAnamnesis = async (datos: unknown, organizacionId: string) =>
  refrescarSiSalio(await guardarAnamnesisEn(supabase, datos, organizacionId))

/** Escribe una evolución nueva o corrige una del mismo día. */
export const guardarEvolucion = async (datos: unknown, organizacionId: string, esNueva: boolean) =>
  refrescarSiSalio(await guardarEvolucionEn(supabase, datos, organizacionId, esNueva))

/** Borrado suave (0003). Solo el mismo día y por quien la escribió (0018). */
export const borrarEvolucion = async (id: string) =>
  refrescarSiSalio(await borrarEvolucionEn(supabase, id))

/** Anota una derivación nueva o corrige una existente (0019). */
export const guardarDerivacion = async (datos: unknown, organizacionId: string, esNueva: boolean) =>
  refrescarSiSalio(await guardarDerivacionEn(supabase, datos, organizacionId, esNueva))

/** Borrado suave (0003). */
export const borrarDerivacion = async (id: string) =>
  refrescarSiSalio(await borrarDerivacionEn(supabase, id))
