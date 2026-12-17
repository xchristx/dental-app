import {
  DatosAnamnesis,
  DatosDerivacion,
  DatosEvolucion,
  nombreConEspecialidad,
} from '@dental/core'
import type { Supabase } from './cliente'

// Historia clínica (MVP 2): la leen y la escriben la web y la app Android (0038).

/** La versión vigente de la anamnesis (la última que se guardó). */
export interface Anamnesis {
  antecedentesPersonales: string | null
  antecedentesFamiliares: string | null
  alergias: string | null
  sinAlergias: boolean
  medicamentos: string | null
  actualizada: Date
  profesional: string | null
}

export interface Evolucion {
  id: string
  citaId: string | null
  fecha: string
  texto: string
  autorId: string | null
  profesional: string | null
  creadaEn: Date
}

/** Derivación recibida o enviada (0019). */
export interface Derivacion {
  id: string
  sentido: 'recibida' | 'enviada'
  profesionalId: string | null
  /** Nombre de la profesional (con especialidad) o de alguien de afuera. */
  quien: string
  contacto: string | null
  motivo: string | null
  fecha: string
}

export interface HistoriaClinica {
  organizacionId: string
  anamnesis: Anamnesis | null
  /** De la más nueva a la más vieja. */
  evoluciones: Evolucion[]
  /** De la más nueva a la más vieja. */
  derivaciones: Derivacion[]
}

/**
 * Anamnesis vigente, evolución y derivaciones de un paciente (0018, 0019).
 * null si el paciente no existe o no se puede ver.
 */
export async function historiaDePaciente(
  supabase: Supabase,
  pacienteId: string,
): Promise<HistoriaClinica | null> {
  const [paciente, anamnesis, evoluciones, derivaciones] = await Promise.all([
    supabase.from('pacientes').select('organization_id').eq('id', pacienteId).maybeSingle(),
    supabase
      .from('anamnesis')
      .select(
        `antecedentes_personales, antecedentes_familiares, alergias, sin_alergias, medicamentos,
         created_at, profesional:profesionales(nombre)`,
      )
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('evoluciones')
      .select('id, cita_id, fecha, texto, autor_id, created_at, profesional:profesionales(nombre)')
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('derivaciones')
      .select(
        'id, sentido, profesional_id, contacto, motivo, fecha, profesional:profesionales(nombre, especialidad)',
      )
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
  ])
  if (paciente.error) throw new Error(`No se pudo leer el paciente: ${paciente.error.message}`)
  if (anamnesis.error) throw new Error(`No se pudo leer la anamnesis: ${anamnesis.error.message}`)
  if (evoluciones.error) {
    throw new Error(`No se pudo leer la evolución: ${evoluciones.error.message}`)
  }
  if (derivaciones.error) {
    throw new Error(`No se pudieron leer las derivaciones: ${derivaciones.error.message}`)
  }
  if (!paciente.data) return null

  const a = anamnesis.data
  return {
    organizacionId: paciente.data.organization_id,
    anamnesis: a && {
      antecedentesPersonales: a.antecedentes_personales,
      antecedentesFamiliares: a.antecedentes_familiares,
      alergias: a.alergias,
      sinAlergias: a.sin_alergias,
      medicamentos: a.medicamentos,
      actualizada: new Date(a.created_at),
      profesional: a.profesional?.nombre ?? null,
    },
    evoluciones: evoluciones.data.map((e) => ({
      id: e.id,
      citaId: e.cita_id,
      fecha: e.fecha,
      texto: e.texto,
      autorId: e.autor_id,
      profesional: e.profesional?.nombre ?? null,
      creadaEn: new Date(e.created_at),
    })),
    derivaciones: derivaciones.data.map((d) => ({
      id: d.id,
      sentido: d.sentido === 'recibida' ? 'recibida' : 'enviada',
      profesionalId: d.profesional_id,
      quien: d.profesional
        ? nombreConEspecialidad({
            nombre: d.profesional.nombre,
            especialidad: d.profesional.especialidad,
          })
        : (d.contacto ?? ''),
      contacto: d.contacto,
      motivo: d.motivo,
      fecha: d.fecha,
    })),
  }
}

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

export type ResultadoHistoria = { ok: true } | { ok: false; error: string }

const NO_SE_GUARDO = 'No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.'

// Reglas de evoluciones_reglas (migración historia_clinica, 0018).
const MENSAJES: Record<string, string> = {
  EV001: 'Solo quien escribió la evolución la puede cambiar.',
  EV002: 'Una evolución solo se corrige el mismo día. Agrega una nueva para aclararla.',
  EV003: 'La fecha no puede ser futura.',
  EV004: 'La cita es de otro paciente.',
  // derivaciones_reglas (0019).
  DR001: 'La fecha no puede ser futura.',
}

function fallo(accion: string, error: { code?: string; message: string }): ResultadoHistoria {
  const mensaje = error.code ? MENSAJES[error.code] : undefined
  if (!mensaje) console.error(`[historia:${accion}] código=${error.code ?? '-'}: ${error.message}`)
  return { ok: false, error: mensaje ?? NO_SE_GUARDO }
}

/** Guarda una versión nueva de la anamnesis: nunca se edita la anterior. */
export async function guardarAnamnesis(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoHistoria> {
  const validacion = DatosAnamnesis.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const a = validacion.data
  const { error } = await supabase.from('anamnesis').insert({
    id: a.id,
    organization_id: organizacionId,
    paciente_id: a.pacienteId,
    antecedentes_personales: a.antecedentesPersonales,
    antecedentes_familiares: a.antecedentesFamiliares,
    alergias: a.alergias,
    sin_alergias: a.sinAlergias,
    medicamentos: a.medicamentos,
  })
  // Reintento de algo que ya se guardó: no es un error.
  if (error && !(error.code === '23505' && error.message.includes('anamnesis_pkey'))) {
    return fallo('anamnesis', error)
  }
  return { ok: true }
}

/** Escribe una evolución nueva o corrige una del mismo día. */
export async function guardarEvolucion(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
  esNueva: boolean,
): Promise<ResultadoHistoria> {
  const validacion = DatosEvolucion.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const e = validacion.data
  const campos = { fecha: e.fecha, texto: e.texto, cita_id: e.citaId }

  if (esNueva) {
    const { error } = await supabase.from('evoluciones').insert({
      id: e.id,
      organization_id: organizacionId,
      paciente_id: e.pacienteId,
      ...campos,
    })
    if (error && !(error.code === '23505' && error.message.includes('evoluciones_pkey'))) {
      return fallo('evolucion:crear', error)
    }
  } else {
    const { error } = await supabase.from('evoluciones').update(campos).eq('id', e.id)
    if (error) return fallo('evolucion:editar', error)
  }
  return { ok: true }
}

/** Borrado suave (0003). Solo el mismo día y por quien la escribió (0018). */
export async function borrarEvolucion(supabase: Supabase, id: string): Promise<ResultadoHistoria> {
  const { error } = await supabase
    .from('evoluciones')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return fallo('evolucion:borrar', error)
  return { ok: true }
}

/** Anota una derivación nueva o corrige una existente (0019). */
export async function guardarDerivacion(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
  esNueva: boolean,
): Promise<ResultadoHistoria> {
  const validacion = DatosDerivacion.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const d = validacion.data
  const campos = {
    sentido: d.sentido,
    profesional_id: d.profesionalId,
    contacto: d.contacto,
    motivo: d.motivo,
    fecha: d.fecha,
  }

  if (esNueva) {
    const { error } = await supabase.from('derivaciones').insert({
      id: d.id,
      organization_id: organizacionId,
      paciente_id: d.pacienteId,
      ...campos,
    })
    if (error && !(error.code === '23505' && error.message.includes('derivaciones_pkey'))) {
      return fallo('derivacion:crear', error)
    }
  } else {
    const { error } = await supabase.from('derivaciones').update(campos).eq('id', d.id)
    if (error) return fallo('derivacion:editar', error)
  }
  return { ok: true }
}

/** Borrado suave (0003). */
export async function borrarDerivacion(supabase: Supabase, id: string): Promise<ResultadoHistoria> {
  const { error } = await supabase
    .from('derivaciones')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return fallo('derivacion:borrar', error)
  return { ok: true }
}
