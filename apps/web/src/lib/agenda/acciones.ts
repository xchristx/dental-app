import { refrescar } from '@/lib/consultas'
import {
  EditarCita,
  EstadoCita,
  NuevaCita,
  ReagendarCita,
  puedeEditar,
  esFechaValida,
  estadoAlReagendar,
  esHoraValida,
  fechaEnZona,
  inicioDelDia,
  finSiSeAtiendeCompleta,
  instanteLocal,
  rangoDeLaCita,
  sumarDias,
  telefonoParaWhatsApp,
  type Fecha,
} from '@dental/core'
import {
  ERROR_GENERICO,
  ES_UUID,
  NO_ENCONTRADA,
  cambiarEstadoCita as cambiarEstadoCitaEn,
  describirChoque,
  leerCita,
  marcarRecordatorioEnviado as marcarRecordatorioEnviadoEn,
  type ResultadoCita,
  type Supabase,
} from '@dental/datos'
import { supabase } from '@/lib/supabase/cliente'
import { ZONA } from './zona'

export type ResultadoAgendar = { ok: true; fecha: Fecha } | { ok: false; error: string }

/** Una cita del día, lista para mandar al navegador (fechas como texto ISO). */
export interface CitaDelDia {
  id: string
  profesionalId: string
  lugarId: string
  inicio: string
  fin: string
  estado: EstadoCita
}

/**
 * Citas de un día, de todas las profesionales, para calcular huecos libres y
 * avisos en el formulario (0004). Se pide al cambiar la fecha.
 */
export async function ocupacionDelDia(fecha: string): Promise<CitaDelDia[]> {
  if (!esFechaValida(fecha)) return []
  const { data, error } = await supabase
    .from('citas')
    .select('id, profesional_id, lugar_id, inicio, fin, estado')
    .is('deleted_at', null)
    .lt('inicio', inicioDelDia(sumarDias(fecha, 1), ZONA).toISOString())
    .gt('fin', inicioDelDia(fecha, ZONA).toISOString())
  if (error) throw new Error(`No se pudieron leer las citas del día: ${error.message}`)

  return data.map((c) => ({
    id: c.id,
    profesionalId: c.profesional_id,
    lugarId: c.lugar_id,
    inicio: c.inicio,
    fin: c.fin,
    estado: EstadoCita.parse(c.estado),
  }))
}

export async function agendarCita(datos: unknown): Promise<ResultadoAgendar> {
  const validacion = NuevaCita.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const cita = validacion.data

  const organizacion = await organizacionDelUsuario(supabase)
  if (!organizacion) return { ok: false, error: 'Tu usuario no tiene acceso a ninguna agenda.' }

  let pacienteId: string | null = null
  if (cita.paciente.tipo === 'existente') pacienteId = cita.paciente.id
  if (cita.paciente.tipo === 'nuevo') {
    // Con el id del cliente, reintentar no duplica al paciente (0003).
    const { error } = await supabase.from('pacientes').upsert(
      {
        id: cita.paciente.id,
        organization_id: organizacion,
        nombre: cita.paciente.nombre,
        telefono: cita.paciente.telefono,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    if (error) {
      console.error(`[agendar] paciente código=${error.code}: ${error.message}`)
      return { ok: false, error: ERROR_GENERICO }
    }
    pacienteId = cita.paciente.id
  }

  const { inicio, fin } = rangoDeLaCita(cita, ZONA)
  const esBloqueo = cita.paciente.tipo === 'bloqueo'
  const tipoCitaId = esBloqueo ? null : await tipoDeLaCita(organizacion, cita)
  if (tipoCitaId === undefined) return { ok: false, error: ERROR_GENERICO }

  const { error } = await supabase.from('citas').insert({
    id: cita.id,
    organization_id: organizacion,
    profesional_id: cita.profesionalId,
    lugar_id: cita.lugarId,
    paciente_id: pacienteId,
    tipo_cita_id: tipoCitaId,
    nota: cita.nota,
    inicio: inicio.toISOString(),
    fin: fin.toISOString(),
  })

  if (error) {
    // La cita ya se había guardado (por ejemplo, se tocó dos veces): no es un error.
    const yaExistia = error.code === '23505' && error.message.includes('citas_pkey')
    if (!yaExistia) {
      if (error.code === '23P01') {
        return {
          ok: false,
          error: await describirChoque(supabase, error.message, cita, inicio, fin),
        }
      }
      if (error.code === '23503') {
        return {
          ok: false,
          error: 'Algún dato ya no existe. Recarga la página e inténtalo de nuevo.',
        }
      }
      console.error(`[agendar] cita código=${error.code}: ${error.message}`)
      return { ok: false, error: ERROR_GENERICO }
    }
  }

  // La agenda se vuelve a leer con la cita nueva.
  refrescar()
  return { ok: true, fecha: cita.fecha }
}

async function organizacionDelUsuario(supabase: Supabase): Promise<string | null> {
  const { data } = await supabase.rpc('org_ids_del_usuario')
  return Array.isArray(data) && typeof data[0] === 'string' ? data[0] : null
}

/**
 * El id del tipo de la cita. Si escribió uno nuevo en «Otro…» (0035), se
 * agrega al catálogo con la duración de esta cita y queda en la lista.
 * undefined si no se pudo guardar.
 */
async function tipoDeLaCita(
  organizacion: string,
  cita: Pick<NuevaCita, 'tipoCitaId' | 'tipoNuevo' | 'duracionMin'>,
): Promise<string | null | undefined> {
  if (!cita.tipoNuevo) return cita.tipoCitaId
  const { id, nombre } = cita.tipoNuevo
  // Con el id del cliente, reintentar no lo duplica (0003).
  const { error } = await supabase
    .from('tipos_cita')
    .upsert(
      { id, organization_id: organizacion, nombre, duracion_min: cita.duracionMin },
      { onConflict: 'id', ignoreDuplicates: true },
    )
  if (!error) return id
  // Ya hay uno con ese nombre (por ejemplo, lo creó otra pestaña): se usa ese.
  if (error.code === '23505') {
    const { data } = await supabase
      .from('tipos_cita')
      .select('id')
      .is('deleted_at', null)
      .ilike('nombre', nombre.replace(/[\\%_]/g, '\\$&'))
      .limit(1)
      .maybeSingle()
    if (data) return data.id
  }
  console.error(`[tipo de cita] código=${error.code}: ${error.message}`)
  return undefined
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
  if (!ES_UUID.test(pacienteId)) return NO_ENCONTRADA
  const limpio = telefono.trim()
  if (!telefonoParaWhatsApp(limpio)) {
    return {
      ok: false,
      error: 'Ese número no parece un celular. Escríbelo con 8 dígitos, por ejemplo 71234567.',
    }
  }
  const { data, error } = await supabase
    .from('pacientes')
    .update({ telefono: limpio })
    .eq('id', pacienteId)
    .select('id')
  if (error) {
    console.error(`[telefono] código=${error.code}: ${error.message}`)
    return { ok: false, error: ERROR_GENERICO }
  }
  if (!data?.length) return NO_ENCONTRADA
  refrescar()
  return { ok: true }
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
    if (!organizacion) return { ok: false, error: 'Tu usuario no tiene acceso a ninguna agenda.' }
    const tipo = await tipoDeLaCita(organizacion, nueva)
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
        return {
          ok: false,
          error: 'Algún dato ya no existe. Recarga la página e inténtalo de nuevo.',
        }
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
    if (!organizacion) return { ok: false, error: 'Tu usuario no tiene acceso a ninguna agenda.' }
    const tipo = await tipoDeLaCita(organizacion, cambios)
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
        return {
          ok: false,
          error: 'Algún dato ya no existe. Recarga la página e inténtalo de nuevo.',
        }
      default:
        console.error(`[editar] código=${error.code}: ${error.message}`)
        return { ok: false, error: ERROR_GENERICO }
    }
  }

  refrescar()
  return { ok: true, fecha: cambios.fecha, id: cambios.id }
}

// ---------------------------------------------------------------------------
// Pacientes para el formulario de "Agendar"
// ---------------------------------------------------------------------------

export interface PacienteParaAgendar {
  id: string
  nombre: string
}

/**
 * La lista de pacientes para buscar al agendar. Se pide al abrir el
 * formulario y no con cada semana de la agenda: es la lista que más crece.
 */
export async function pacientesParaAgendar(): Promise<PacienteParaAgendar[]> {
  const { data, error } = await supabase
    .from('pacientes')
    .select('id, nombre')
    .is('deleted_at', null)
    .order('nombre')
  if (error) throw new Error(`No se pudieron leer los pacientes: ${error.message}`)
  return data
}
