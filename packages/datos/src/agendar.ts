import {
  EditarCita,
  EstadoCita,
  NuevaCita,
  ReagendarCita,
  estadoAlReagendar,
  puedeEditar,
  ZONA_LA_PAZ,
  esFechaValida,
  inicioDelDia,
  rangoDeLaCita,
  sumarDias,
  telefonoParaWhatsApp,
  type Fecha,
  type Horario,
} from '@dental/core'
import { ES_UUID, type Supabase } from './cliente'
import {
  ERROR_GENERICO,
  NO_ENCONTRADA,
  describirChoque,
  leerCita,
  type ResultadoCita,
} from './citas'

// ---------------------------------------------------------------------------
// Opciones del formulario de «Agendar»
// ---------------------------------------------------------------------------

export interface OpcionesAgendar {
  profesionales: {
    id: string
    nombre: string
    especialidad: string | null
    margenTrasladoMin: number
  }[]
  lugares: { id: string; nombre: string; controlaSillon: boolean }[]
  tiposCita: { id: string; nombre: string; duracionMin: number }[]
  /** Horarios de atención de todas las profesionales (0004). */
  horarios: Horario[]
  /** Profesional de la usuaria que entró, para elegirla por defecto. */
  profesionalPropia: string | null
}

/**
 * Lo que necesita el formulario de "Agendar" y el detalle de una cita. RLS
 * deja ver solo la organización propia. La lista de pacientes no va aquí: se
 * pide al abrir "Agendar" (pacientesParaAgendar), para no mandarla con cada
 * semana de la agenda.
 */
export async function opcionesParaAgendar(supabase: Supabase): Promise<OpcionesAgendar> {
  const { data: sesion } = await supabase.auth.getClaims()

  const [profesionales, lugares, tipos, horarios, miembro] = await Promise.all([
    supabase
      .from('profesionales')
      .select('id, nombre, especialidad, margen_traslado_min')
      .is('deleted_at', null)
      .order('nombre'),
    supabase
      .from('lugares')
      .select('id, nombre, controla_sillon')
      .is('deleted_at', null)
      .order('nombre'),
    supabase
      .from('tipos_cita')
      .select('id, nombre, duracion_min')
      .is('deleted_at', null)
      .order('nombre'),
    supabase
      .from('horarios')
      .select(
        'profesional_id, lugar_id, dia_semana, hora_inicio, hora_fin, vigente_desde, vigente_hasta',
      )
      .is('deleted_at', null),
    supabase
      .from('miembros')
      .select('profesional_id')
      .eq('user_id', sesion?.claims.sub ?? '')
      .is('deleted_at', null)
      .maybeSingle(),
  ])

  for (const r of [profesionales, lugares, tipos, horarios]) {
    if (r.error) throw new Error(`No se pudieron leer los datos para agendar: ${r.error.message}`)
  }

  return {
    profesionales: (profesionales.data ?? []).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      especialidad: p.especialidad,
      margenTrasladoMin: p.margen_traslado_min,
    })),
    lugares: (lugares.data ?? []).map((l) => ({
      id: l.id,
      nombre: l.nombre,
      controlaSillon: l.controla_sillon,
    })),
    tiposCita: (tipos.data ?? []).map((t) => ({
      id: t.id,
      nombre: t.nombre,
      duracionMin: t.duracion_min,
    })),
    horarios: (horarios.data ?? []).map((h) => ({
      profesionalId: h.profesional_id,
      lugarId: h.lugar_id,
      diaSemana: h.dia_semana,
      horaInicio: h.hora_inicio,
      horaFin: h.hora_fin,
      vigenteDesde: h.vigente_desde,
      vigenteHasta: h.vigente_hasta,
    })),
    profesionalPropia: miembro.data?.profesional_id ?? null,
  }
}

// ---------------------------------------------------------------------------
// Ocupación del día y pacientes para elegir
// ---------------------------------------------------------------------------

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
export async function ocupacionDelDia(supabase: Supabase, fecha: string): Promise<CitaDelDia[]> {
  if (!esFechaValida(fecha)) return []
  const { data, error } = await supabase
    .from('citas')
    .select('id, profesional_id, lugar_id, inicio, fin, estado')
    .is('deleted_at', null)
    .lt('inicio', inicioDelDia(sumarDias(fecha, 1), ZONA_LA_PAZ).toISOString())
    .gt('fin', inicioDelDia(fecha, ZONA_LA_PAZ).toISOString())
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

export interface PacienteParaAgendar {
  id: string
  nombre: string
}

/**
 * La lista de pacientes para buscar al agendar. Se pide al abrir el
 * formulario y no con cada semana de la agenda: es la lista que más crece.
 */
export async function pacientesParaAgendar(supabase: Supabase): Promise<PacienteParaAgendar[]> {
  const { data, error } = await supabase
    .from('pacientes')
    .select('id, nombre')
    .is('deleted_at', null)
    .order('nombre')
  if (error) throw new Error(`No se pudieron leer los pacientes: ${error.message}`)
  return data
}

// ---------------------------------------------------------------------------
// Agendar
// ---------------------------------------------------------------------------

export type ResultadoAgendar = { ok: true; fecha: Fecha } | { ok: false; error: string }

export const SIN_AGENDA = 'Tu usuario no tiene acceso a ninguna agenda.'
export const DATO_QUE_YA_NO_EXISTE =
  'Algún dato ya no existe. Recarga la página e inténtalo de nuevo.'

/** La organización de la usuaria que entró. null si no tiene ninguna. */
export async function organizacionDelUsuario(supabase: Supabase): Promise<string | null> {
  const { data } = await supabase.rpc('org_ids_del_usuario')
  return Array.isArray(data) && typeof data[0] === 'string' ? data[0] : null
}

/**
 * El id del tipo de la cita. Si escribió uno nuevo en «Otro…» (0035), se
 * agrega al catálogo con la duración de esta cita y queda en la lista.
 * undefined si no se pudo guardar.
 */
export async function tipoDeLaCita(
  supabase: Supabase,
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

/** Agenda una cita o un bloqueo. Si el paciente es nuevo, lo crea antes. */
export async function agendarCita(supabase: Supabase, datos: unknown): Promise<ResultadoAgendar> {
  const validacion = NuevaCita.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const cita = validacion.data

  const organizacion = await organizacionDelUsuario(supabase)
  if (!organizacion) return { ok: false, error: SIN_AGENDA }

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

  const { inicio, fin } = rangoDeLaCita(cita, ZONA_LA_PAZ)
  const esBloqueo = cita.paciente.tipo === 'bloqueo'
  const tipoCitaId = esBloqueo ? null : await tipoDeLaCita(supabase, organizacion, cita)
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
      if (error.code === '23503') return { ok: false, error: DATO_QUE_YA_NO_EXISTE }
      console.error(`[agendar] cita código=${error.code}: ${error.message}`)
      return { ok: false, error: ERROR_GENERICO }
    }
  }

  return { ok: true, fecha: cita.fecha }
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
export async function reagendarCita(
  supabase: Supabase,
  datos: unknown,
): Promise<ResultadoReagendar> {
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
  const { inicio, fin } = rangoDeLaCita(nueva, ZONA_LA_PAZ)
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
    // Sin tipo o sin nota, el parámetro no se manda (la función usa null).
    ...(tipoCitaId ? { p_tipo_cita: tipoCitaId } : {}),
    ...(nueva.nota ? { p_nota: nueva.nota } : {}),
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
export async function editarCita(supabase: Supabase, datos: unknown): Promise<ResultadoReagendar> {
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

  const { inicio, fin } = rangoDeLaCita(cambios, ZONA_LA_PAZ)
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

  return { ok: true, fecha: cambios.fecha, id: cambios.id }
}

// ---------------------------------------------------------------------------
// Teléfono del paciente (0005)
// ---------------------------------------------------------------------------

/** Guarda el teléfono de un paciente, para poder enviarle recordatorios. */
export async function guardarTelefono(
  supabase: Supabase,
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
  return { ok: true }
}
