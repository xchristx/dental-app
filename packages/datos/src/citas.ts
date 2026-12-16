import {
  ESTADOS_QUE_OCUPAN,
  EstadoCita,
  ZONA_LA_PAZ,
  esHoraValida,
  fechaEnZona,
  finSiSeAtiendeCompleta,
  formatearHora,
  instanteLocal,
  motivoPorHora,
  puedeCambiarA,
  puedeEnviarRecordatorio,
  type NuevaCita,
} from '@dental/core'
import { ES_UUID, profesionalDelUsuario, type Supabase } from './cliente'

export type ResultadoCita = { ok: true } | { ok: false; error: string }

export const ERROR_GENERICO = 'No pudimos guardar la cita. Revisa tu conexión e inténtalo de nuevo.'

export const NO_ENCONTRADA = {
  ok: false,
  error: 'No encontramos esa cita. Recarga la página.',
} as const satisfies ResultadoCita

/** Lo que hace falta de una cita para cambiarla. null si no existe o el id no es válido. */
export async function leerCita(supabase: Supabase, id: string) {
  if (!ES_UUID.test(id)) return null
  const { data } = await supabase
    .from('citas')
    .select(
      'id, estado, paciente_id, profesional_id, lugar_id, inicio, fin, fin_previsto, llegada_at',
    )
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  return data
}

/** Si ya hay una cita nueva que viene de esta (0012). */
export async function yaSeReagendo(supabase: Supabase, id: string): Promise<boolean> {
  const { count } = await supabase
    .from('citas')
    .select('id', { count: 'exact', head: true })
    .eq('reagendada_desde', id)
    .is('deleted_at', null)
  return (count ?? 0) > 0
}

/**
 * Postgres rechazó la cita por una restricción de exclusión (0002). Se busca
 * la cita con la que choca para decir cuál es, en vez de un error genérico.
 */
export async function describirChoque(
  supabase: Supabase,
  mensaje: string,
  cita: Pick<NuevaCita, 'profesionalId' | 'lugarId'>,
  inicio: Date,
  fin: Date,
  /** Al reagendar, la original vuelve a estar activa tras el rechazo: no es ella. */
  excluirId?: string,
): Promise<string> {
  const porSillon = mensaje.includes('citas_sin_choque_sillon')

  let consulta = supabase
    .from('citas')
    .select(
      'inicio, fin, nota, paciente:pacientes(nombre), lugar:lugares(nombre), profesional:profesionales(nombre)',
    )
    .is('deleted_at', null)
    .in('estado', [...ESTADOS_QUE_OCUPAN])
    .lt('inicio', fin.toISOString())
    .gt('fin', inicio.toISOString())
    .order('inicio')
    .limit(1)
  if (excluirId) consulta = consulta.neq('id', excluirId)
  consulta = porSillon
    ? consulta.eq('lugar_id', cita.lugarId)
    : consulta.eq('profesional_id', cita.profesionalId)

  const { data } = await consulta.maybeSingle()
  if (!data) return 'Ese horario choca con otra cita.'

  const horario = `de ${formatearHora(new Date(data.inicio), ZONA_LA_PAZ)} a ${formatearHora(new Date(data.fin), ZONA_LA_PAZ)}`
  const quien = data.paciente?.nombre ?? data.nota ?? 'un bloqueo'

  if (porSillon) {
    return `${data.lugar.nombre} ya está ocupado ${horario} (${data.profesional.nombre}, ${quien}).`
  }
  const sujeto =
    cita.profesionalId === (await profesionalDelUsuario(supabase))
      ? 'Ya tienes'
      : `${data.profesional.nombre} ya tiene`
  return `${sujeto} una cita ${horario} en ${data.lugar.nombre} (${quien}).`
}

/**
 * Cambia el estado de una cita. "Llegó" (atendida) guarda la hora actual;
 * volver a agendada borra la llegada. Reactivar una cita puede chocar con otra.
 */
export async function cambiarEstadoCita(
  supabase: Supabase,
  id: string,
  estado: string,
): Promise<ResultadoCita> {
  const nuevo = EstadoCita.safeParse(estado)
  if (!nuevo.success) return { ok: false, error: 'Estado no válido.' }
  const cita = await leerCita(supabase, id)
  if (!cita) return NO_ENCONTRADA

  const actual = EstadoCita.parse(cita.estado)
  const momento = { inicio: new Date(cita.inicio), ahora: new Date(), zona: ZONA_LA_PAZ }
  // Las reglas de tiempo (0013): por ejemplo, no se marca "No asistió" antes de la hora.
  const motivo = motivoPorHora(nuevo.data, momento)
  if (motivo) return { ok: false, error: motivo }
  if (!puedeCambiarA(actual, nuevo.data, cita.paciente_id === null, momento)) {
    return { ok: false, error: 'La cita ya cambió. Recarga la página.' }
  }
  // Reactivar una cita que ya se reagendó dejaría al paciente con dos citas (0012).
  if (nuevo.data === 'agendada' && (await yaSeReagendo(supabase, id))) {
    return {
      ok: false,
      error: 'Esta cita ya se reagendó. Si hace falta, cambia o cancela la cita nueva.',
    }
  }

  const llegada =
    nuevo.data === 'atendida'
      ? (cita.llegada_at ?? new Date().toISOString())
      : nuevo.data === 'agendada'
        ? null
        : cita.llegada_at

  // Deshacer "Llegó" también deshace la extensión por llegada tarde (0013).
  const fin = nuevo.data === 'agendada' && cita.fin_previsto ? cita.fin_previsto : cita.fin
  const { error } = await supabase
    .from('citas')
    .update({
      estado: nuevo.data,
      llegada_at: llegada,
      fin,
      fin_previsto: fin === cita.fin ? cita.fin_previsto : null,
    })
    .eq('id', id)

  if (error) {
    if (error.code === '23P01') {
      const mensaje = await describirChoque(
        supabase,
        error.message,
        { profesionalId: cita.profesional_id, lugarId: cita.lugar_id },
        new Date(cita.inicio),
        new Date(cita.fin),
      )
      return { ok: false, error: `No se puede volver a agendar: ${mensaje}` }
    }
    console.error(`[estado] código=${error.code}: ${error.message}`)
    return { ok: false, error: ERROR_GENERICO }
  }
  return { ok: true }
}

/** Marca que se envió el recordatorio por WhatsApp (0005). */
export async function marcarRecordatorioEnviado(
  supabase: Supabase,
  id: string,
): Promise<ResultadoCita> {
  const cita = await leerCita(supabase, id)
  if (!cita) return NO_ENCONTRADA
  if (!puedeEnviarRecordatorio(EstadoCita.parse(cita.estado), new Date(cita.inicio), new Date())) {
    return { ok: false, error: 'Esta cita ya empezó o no está activa.' }
  }
  const { error } = await supabase
    .from('citas')
    .update({ recordatorio_enviado_at: new Date().toISOString() })
    .eq('id', id)
  if (error) {
    console.error(`[recordatorio] código=${error.code}: ${error.message}`)
    return { ok: false, error: ERROR_GENERICO }
  }
  return { ok: true }
}

/** Corrige la hora real de llegada ("HH:MM", hora local del día de la cita). */
export async function corregirLlegada(
  supabase: Supabase,
  id: string,
  hora: string,
): Promise<ResultadoCita> {
  if (!esHoraValida(hora)) return { ok: false, error: 'Elige una hora válida.' }
  const cita = await leerCita(supabase, id)
  if (!cita) return NO_ENCONTRADA
  if (cita.estado !== 'atendida') return { ok: false, error: 'Primero marca que llegó.' }

  const llegada = instanteLocal(fechaEnZona(new Date(cita.inicio), ZONA_LA_PAZ), hora, ZONA_LA_PAZ)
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
  return { ok: true }
}

/**
 * Extiende una cita a la que el paciente llegó tarde, para que dure lo
 * acordado desde que llegó (0013). El fin se calcula aquí, así que repetir el
 * pedido no la alarga otra vez. Si pisa otra cita, Postgres lo impide.
 */
export async function extenderCita(supabase: Supabase, id: string): Promise<ResultadoCita> {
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
  if (finCompleto <= fin) return { ok: true }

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
  return { ok: true }
}
