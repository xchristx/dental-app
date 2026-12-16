import {
  anularArchivo as anularArchivoEn,
  subirArchivo as subirArchivoEn,
  type ResultadoArchivos,
} from '@dental/datos'
import { refrescar } from '@/lib/consultas'
import { supabase } from '@/lib/supabase/cliente'
import { prepararArchivo } from './achicar'

export type { ResultadoArchivos } from '@dental/datos'

/**
 * Sube una radiografía, una foto o un comprobante (0027, 0029). La foto se
 * achica antes en el navegador.
 */
export async function subirArchivo(
  archivo: File,
  datos: Parameters<typeof subirArchivoEn>[2],
  organizacionId: string,
): Promise<ResultadoArchivos> {
  const preparado = await prepararArchivo(archivo)
  if (!preparado) {
    return { ok: false, error: 'Ese formato no se puede subir. Usa una foto (JPG o PNG) o un PDF.' }
  }
  const resultado = await subirArchivoEn(supabase, preparado, datos, organizacionId)
  if (resultado.ok) refrescar()
  return resultado
}

/** Anula un archivo subido por error (borrado suave). El objeto queda en Storage. */
export async function anularArchivo(id: string): Promise<ResultadoArchivos> {
  const resultado = await anularArchivoEn(supabase, id)
  if (resultado.ok) refrescar()
  return resultado
}
