import * as datos from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

// Las consultas viven en @dental/datos, compartidas con la app Android (0038).
export type { CitaDelPaciente, FichaPaciente, PacienteLista } from '@dental/datos'

export const listaDePacientes = () => datos.listaDePacientes(supabase)

/** Ficha con todas sus citas, de la más nueva a la más vieja. null si no existe. */
export const fichaDePaciente = (id: string) => datos.fichaDePaciente(supabase, id)
