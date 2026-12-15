import { refrescar } from '@/lib/consultas'
import { esHoraValida, fechaEnZona, finSiSeAtiendeCompleta, instanteLocal } from '@dental/core'
import {
  ERROR_GENERICO,
  NO_ENCONTRADA,
  agendarCita as agendarCitaEn,
  editarCita as editarCitaEn,
  reagendarCita as reagendarCitaEn,
  cambiarEstadoCita as cambiarEstadoCitaEn,
  describirChoque,
  guardarTelefono as guardarTelefonoEn,
  leerCita,
  marcarRecordatorioEnviado as marcarRecordatorioEnviadoEn,
  ocupacionDelDia as ocupacionDelDiaEn,
  pacientesParaAgendar as pacientesParaAgendarEn,
  type ResultadoAgendar,
  type ResultadoReagendar,
  type ResultadoCita,
} from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'
import { ZONA } from './zona'

export type { CitaDelDia, ResultadoAgendar, PacienteParaAgendar } from '@dental/datos'

/**
 * Citas de un día, de todas las profesionales, para calcular huecos libres y
 * avisos en el formulario (0004). Se pide al cambiar la fecha.
 */
export const ocupacionDelDia = (fecha: string) => ocupacionDelDiaEn(supabase, fecha)

export async function agendarCita(datos: unknown): Promise<ResultadoAgendar> {
  const resultado = await agendarCitaEn(supabase, datos)
  // La agenda se vuelve a leer con la cita nueva.
  if (resultado.ok) refrescar()
  return resultado
}

// ---------------------------------------------------------------------------
// Detalle de una cita: estado, llegada, recordatorio y teléfono (0005)
// ---------------------------------------------------------------------------

export type { ResultadoCita } from '@dental/datos'

/**
 * Cambia el estado de una cita. "Llegó" (atendida) guarda la hora actual;
 * volver a agendada borra la llegada. Reactivar una cita puede chocar con otra.
 */
export async function cambiarEstadoCita(id: string, estado: string): Promise<ResultadoCita> {
  const resultado = await cambiarEstadoCitaEn(supabase, id, estado)
  if (resultado.ok) refrescar()
  return resultado
}

/** Corrige la hora real de llegada ("HH:MM", hora local del día de la cita). */
export async function corregirLlegada(id: string, hora: string): Promise<ResultadoCita> {
  if (!esHoraValida(hora)) return { ok: false, error: 'Elige una hora válida.' }
  const cita = await leerCita(supabase, id)
  if (!cita) return NO_ENCONTRADA
  if (cita.estado !== 'atendida') return { ok: false, error: 'Primero marca que llegó.' }

  const llegada = instanteLocal(fechaEnZona(new Date(cita.inicio), ZONA), hora, ZONA)
  if (llegada > new Date()) {
    return { ok: false, error: 'La hora de llegada no puede ser más tarde que ahora.' }
  }
  const { error } = await supabase
    .from('citas')
    .update({ llegada_at: llegada.toISOString() })
    .eq('id', id)
  if (error) {
    console.error(`[llegada] código=${error.code}: ${error.message}`)
    return { ok: false, error: ERROR_GENERICO }
  }
  refrescar()
  return { ok: true }
}

/**
 * Extiende una cita a la que el paciente llegó tarde, para que dure lo
 * acordado desde que llegó (0013). El fin se calcula aquí, así que repetir el
 * pedido no la alarga otra vez. Si pisa otra cita, Postgres lo impide.
 */
export async function extenderCita(id: string): Promise<ResultadoCita> {
  const cita = await leerCita(supabase, id)
  if (!cita) return NO_ENCONTRADA
  if (cita.estado !== 'atendida' || !cita.llegada_at) {
    return { ok: false, error: 'Primero marca que llegó.' }
  }

  const inicio = new Date(cita.inicio)
  const fin = new Date(cita.fin)
  const finPrevisto = cita.fin_previsto ? new Date(cita.fin_previsto) : null
  const finCompleto = finSiSeAtiendeCompleta({
    inicio,
    fin,
    finPrevisto,
    llegada: new Date(cita.llegada_at),
  })
  if (finCompleto <= fin) {
    refrescar()
    return { ok: true }
  }

  const { error } = await supabase
    .from('citas')
    .update({ fin: finCompleto.toISOString(), fin_previsto: (finPrevisto ?? fin).toISOString() })
    .eq('id', id)
  if (error) {
    if (error.code === '23P01') {
      const mensaje = await describirChoque(
        supabase,
        error.message,
        { profesionalId: cita.profesional_id, lugarId: cita.lugar_id },
        fin,
        finCompleto,
        cita.id,
      )
      return { ok: false, error: `No se puede extender: ${mensaje}` }
    }
    console.error(`[extender] código=${error.code}: ${error.message}`)
    return { ok: false, error: ERROR_GENERICO }
  }
  refrescar()
  return { ok: true }
}

/** Marca que se envió el recordatorio por WhatsApp (0005). */
export async function marcarRecordatorioEnviado(id: string): Promise<ResultadoCita> {
  const resultado = await marcarRecordatorioEnviadoEn(supabase, id)
  if (resultado.ok) refrescar()
  return resultado
}

/** Guarda el teléfono de un paciente, para poder enviarle recordatorios. */
export async function guardarTelefono(
  pacienteId: string,
  telefono: string,
): Promise<ResultadoCita> {
  const resultado = await guardarTelefonoEn(supabase, pacienteId, telefono)
  if (resultado.ok) refrescar()
  return resultado
}

// ---------------------------------------------------------------------------
// Reagendar (0005 y 0012) y editar (0036)
// ---------------------------------------------------------------------------

export type { ResultadoReagendar } from '@dental/datos'

/**
 * Crea la cita nueva y deja la original cancelada o como "no asistió", en una
 * sola transacción de Postgres (reagendar_cita).
 */
export async function reagendarCita(datos: unknown): Promise<ResultadoReagendar> {
  const resultado = await reagendarCitaEn(supabase, datos)
  if (resultado.ok) refrescar()
  return resultado
}

/** Corrige una cita agendada o confirmada (0036). */
export async function editarCita(datos: unknown): Promise<ResultadoReagendar> {
  const resultado = await editarCitaEn(supabase, datos)
  if (resultado.ok) refrescar()
  return resultado
}

/** La lista de pacientes para buscar al agendar (se pide al abrir el formulario). */
export const pacientesParaAgendar = () => pacientesParaAgendarEn(supabase)
