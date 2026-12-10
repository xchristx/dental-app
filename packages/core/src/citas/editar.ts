import type { z } from 'zod'
import type { EstadoCita } from './estados'
import { NuevaCita } from './nueva-cita'

/**
 * Editar una cita (0036): corregir un error al agendarla (9 pm en vez de
 * 9 am, otro lugar, otra duración). La cita es la misma y no deja historial.
 * Si el paciente cambia de hora o faltó, se reagenda (0012).
 */

/**
 * Si una cita se puede editar: mientras siga activa (agendada o confirmada),
 * aunque su hora ya haya pasado. Vale también para los bloqueos. Una cita
 * reagendada siempre quedó cancelada o "no asistió", así que no se edita.
 * Debe coincidir con la regla RT012 de citas_reglas en Postgres.
 */
export function puedeEditar(estado: EstadoCita): boolean {
  return estado === 'agendada' || estado === 'confirmada'
}

/** Datos para editar: los de una cita nueva menos el paciente. `id` es el de la cita. */
export const EditarCita = NuevaCita.omit({ paciente: true })
export type EditarCita = z.infer<typeof EditarCita>
