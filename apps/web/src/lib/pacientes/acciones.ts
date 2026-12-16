import { refrescar } from '@/lib/consultas'
import { guardarPaciente as guardarPacienteEn, type ResultadoPaciente } from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

export type { ResultadoPaciente } from '@dental/datos'

/** Crea o edita la ficha básica de un paciente (el id lo genera el cliente, 0003). */
export async function guardarPaciente(datos: unknown): Promise<ResultadoPaciente> {
  const resultado = await guardarPacienteEn(supabase, datos)
  if (resultado.ok) refrescar()
  return resultado
}
