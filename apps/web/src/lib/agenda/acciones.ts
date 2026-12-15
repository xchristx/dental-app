import { refrescar } from '@/lib/consultas'
import {
  EditarCita,
  EstadoCita,
  ReagendarCita,
  puedeEditar,
  estadoAlReagendar,
  esHoraValida,
  fechaEnZona,
  finSiSeAtiendeCompleta,
  instanteLocal,
  rangoDeLaCita,
  type Fecha,
} from '@dental/core'
import {
  DATO_QUE_YA_NO_EXISTE,
  ERROR_GENERICO,
  NO_ENCONTRADA,
  SIN_AGENDA,
  agendarCita as agendarCitaEn,
  cambiarEstadoCita as cambiarEstadoCitaEn,
  describirChoque,
  guardarTelefono as guardarTelefonoEn,
  leerCita,
  marcarRecordatorioEnviado as marcarRecordatorioEnviadoEn,
  ocupacionDelDia as ocupacionDelDiaEn,
  organizacionDelUsuario,
  pacientesParaAgendar as pacientesParaAgendarEn,
  tipoDeLaCita,
  type ResultadoAgendar,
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
// Reagendar (0005 y 0012)
// ---------------------------------------------------------------------------

export type ResultadoReagendar =
  { ok: true; fecha: Fecha; id: string } | { ok: false; error: string }

/**
 * Crea la cita nueva y deja la original cancelada o como "no asistió", en una
 * sola transacción de Postgres (reagendar_cita). El paciente es el de la original.
 */
export async function reagendarCita(datos: unknown): Promise<ResultadoReagendar> {
  const validacion = ReagendarCita.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const nueva = validacion.data
  const original = await leerCita(supabase, nueva.citaOriginalId)
  if (!original) return NO_ENCONTRADA

  const estadoOriginal = estadoAlReagendar(
    { estado: EstadoCita.parse(original.estado), inicio: new Date(original.inicio) },
    new Date(),
  )
  const { inicio, fin } = rangoDeLaCita(nueva, ZONA)
  // Reagendar a una hora que ya pasó no tiene sentido (0013).
  if (inicio <= new Date()) {
    return { ok: false, error: 'Elige un horario que todavía no haya pasado.' }
  }

  let tipoCitaId = nueva.tipoCitaId
  if (nueva.tipoNuevo) {
    const organizacion = await organizacionDelUsuario(supabase)
    if (!organizacion) return { ok: false, error: SIN_AGENDA }
    const tipo = await tipoDeLaCita(supabase, organizacion, nueva)
    if (tipo === undefined) return { ok: false, error: ERROR_GENERICO }
    tipoCitaId = tipo
  }

  const { error } = await supabase.rpc('reagendar_cita', {
    p_original: nueva.citaOriginalId,
    p_estado_original: estadoOriginal,
    p_id: nueva.id,
    p_profesional: nueva.profesionalId,
    p_lugar: nueva.lugarId,
    p_inicio: inicio.toISOString(),
    p_fin: fin.toISOString(),
    p_tipo_cita: tipoCitaId ?? undefined,
    p_nota: nueva.nota ?? undefined,
  })

  if (error) {
    switch (error.code) {
      case '23P01':
        return {
          ok: false,
          error: await describirChoque(supabase, error.message, nueva, inicio, fin, original.id),
        }
      case 'RE002':
        return { ok: false, error: 'Esta cita ya se reagendó. Recarga la página.' }
      case 'RE001':
        return { ok: false, error: 'Esta cita no se puede reagendar.' }
      case 'P0002':
        return NO_ENCONTRADA
      case '23503':
        return { ok: false, error: DATO_QUE_YA_NO_EXISTE }
      default:
        console.error(`[reagendar] código=${error.code}: ${error.message}`)
        return { ok: false, error: ERROR_GENERICO }
    }
  }

  refrescar()
  return { ok: true, fecha: nueva.fecha, id: nueva.id }
}

// ---------------------------------------------------------------------------
// Editar (0036)
// ---------------------------------------------------------------------------

const NO_SE_EDITA = 'Esta cita ya no se puede cambiar. Si hace falta, reagéndala.'

/**
 * Corrige una cita agendada o confirmada: fecha, hora, duración, lugar,
 * profesional, tipo y nota. La cita es la misma (no queda historial). Si cambia
 * la hora, Postgres borra el recordatorio enviado y la confirmación.
 */
export async function editarCita(datos: unknown): Promise<ResultadoReagendar> {
  const validacion = EditarCita.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const cambios = validacion.data
  const cita = await leerCita(supabase, cambios.id)
  if (!cita) return NO_ENCONTRADA
  if (!puedeEditar(EstadoCita.parse(cita.estado))) return { ok: false, error: NO_SE_EDITA }

  const esBloqueo = cita.paciente_id === null
  let tipoCitaId: string | null = null
  if (!esBloqueo) {
    const organizacion = await organizacionDelUsuario(supabase)
    if (!organizacion) return { ok: false, error: SIN_AGENDA }
    const tipo = await tipoDeLaCita(supabase, organizacion, cambios)
    if (tipo === undefined) return { ok: false, error: ERROR_GENERICO }
    tipoCitaId = tipo
  }

  const { inicio, fin } = rangoDeLaCita(cambios, ZONA)
  const { error } = await supabase
    .from('citas')
    .update({
      profesional_id: cambios.profesionalId,
      lugar_id: cambios.lugarId,
      tipo_cita_id: tipoCitaId,
      nota: cambios.nota,
      inicio: inicio.toISOString(),
      fin: fin.toISOString(),
    })
    .eq('id', cambios.id)

  if (error) {
    switch (error.code) {
      case '23P01':
        return {
          ok: false,
          error: await describirChoque(supabase, error.message, cambios, inicio, fin, cambios.id),
        }
      case 'RT012':
        return { ok: false, error: NO_SE_EDITA }
      case '23503':
        return { ok: false, error: DATO_QUE_YA_NO_EXISTE }
      default:
        console.error(`[editar] código=${error.code}: ${error.message}`)
        return { ok: false, error: ERROR_GENERICO }
    }
  }

  refrescar()
  return { ok: true, fecha: cambios.fecha, id: cambios.id }
}

/** La lista de pacientes para buscar al agendar (se pide al abrir el formulario). */
export const pacientesParaAgendar = () => pacientesParaAgendarEn(supabase)
