import { opcionesParaAgendar as opcionesParaAgendarEn } from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'

export type { OpcionesAgendar } from '@dental/datos'

/** Lo que necesita el formulario de "Agendar" y el detalle de una cita. */
export const opcionesParaAgendar = () => opcionesParaAgendarEn(supabase)
