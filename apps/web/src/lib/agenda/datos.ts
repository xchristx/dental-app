import * as datos from '@dental/datos'
import type { Fecha } from '@dental/core'
import { supabase } from '@/lib/supabase/cliente'
import { ZONA } from './zona'

// Las consultas viven en @dental/datos, compartidas con la app Android (0038).
// Aquí solo se les pasa el cliente de la web.
export { ZONA }
export type { ColorLugar } from '@dental/core'
export type { CitaAgenda, EnlacesReagenda } from '@dental/datos'

/** Todas las citas que tocan la semana, de todas las profesionales de la organización. */
export const citasDeLaSemana = (lunes: Fecha) => datos.citasDeLaSemana(supabase, lunes)

/** Los enlaces de reagenda de todas las citas de la semana, en una sola consulta. */
export const enlacesDeLaSemana = (citas: Pick<datos.CitaAgenda, 'id' | 'reagendadaDesde'>[]) =>
  datos.enlacesDeLaSemana(supabase, citas)
