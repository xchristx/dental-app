import { DatosPaciente, EstadoCita } from '@dental/core'
import { ES_UUID, SIN_AGENDA, organizacionDelUsuario, type Supabase } from './cliente'

export interface PacienteLista {
  id: string
  nombre: string
  telefono: string | null
  fechaNacimiento: string | null
}

export interface CitaDelPaciente {
  id: string
  inicio: Date
  fin: Date
  estado: EstadoCita
  llegada: Date | null
  tipo: string | null
  lugar: string
  profesional: string
  /** Si se reagendó: la nueva cita es otra de esta misma lista (0012). */
  reagendada: boolean
}

export interface FichaPaciente extends PacienteLista {
  citas: CitaDelPaciente[]
}

export async function listaDePacientes(supabase: Supabase): Promise<PacienteLista[]> {
  const { data, error } = await supabase
    .from('pacientes')
    .select('id, nombre, telefono, fecha_nacimiento')
    .is('deleted_at', null)
    .order('nombre')
  if (error) throw new Error(`No se pudieron leer los pacientes: ${error.message}`)
  return data.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    telefono: p.telefono,
    fechaNacimiento: p.fecha_nacimiento,
  }))
}

/** Ficha con todas sus citas, de la más nueva a la más vieja. null si no existe. */
export async function fichaDePaciente(
  supabase: Supabase,
  id: string,
): Promise<FichaPaciente | null> {
  if (!ES_UUID.test(id)) return null
  const [paciente, citas] = await Promise.all([
    supabase
      .from('pacientes')
      .select('id, nombre, telefono, fecha_nacimiento')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('citas')
      .select(
        `id, inicio, fin, estado, llegada_at, reagendada_desde,
         tipo:tipos_cita(nombre), lugar:lugares(nombre), profesional:profesionales(nombre)`,
      )
      .eq('paciente_id', id)
      .is('deleted_at', null)
      .order('inicio', { ascending: false }),
  ])
  if (paciente.error) throw new Error(`No se pudo leer el paciente: ${paciente.error.message}`)
  if (citas.error) throw new Error(`No se pudieron leer sus citas: ${citas.error.message}`)
  if (!paciente.data) return null

  const p = paciente.data
  // Una cita reagendada y su reemplazo son del mismo paciente.
  const reagendadas = new Set(citas.data.map((c) => c.reagendada_desde))
  return {
    id: p.id,
    nombre: p.nombre,
    telefono: p.telefono,
    fechaNacimiento: p.fecha_nacimiento,
    citas: citas.data.map((c) => ({
      id: c.id,
      inicio: new Date(c.inicio),
      fin: new Date(c.fin),
      estado: EstadoCita.parse(c.estado),
      llegada: c.llegada_at ? new Date(c.llegada_at) : null,
      tipo: c.tipo?.nombre ?? null,
      lugar: c.lugar.nombre,
      profesional: c.profesional.nombre,
      reagendada: reagendadas.has(c.id),
    })),
  }
}

export type ResultadoPaciente = { ok: true; id: string } | { ok: false; error: string }

const NO_SE_GUARDO_EL_PACIENTE =
  'No pudimos guardar el paciente. Revisa tu conexión e inténtalo de nuevo.'

/** Crea o edita la ficha básica de un paciente (el id lo genera el cliente, 0003). */
export async function guardarPaciente(
  supabase: Supabase,
  datos: unknown,
): Promise<ResultadoPaciente> {
  const validacion = DatosPaciente.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const p = validacion.data
  const campos = { nombre: p.nombre, telefono: p.telefono, fecha_nacimiento: p.fechaNacimiento }

  // Primero se intenta editar; si no existe, se crea.
  const editado = await supabase.from('pacientes').update(campos).eq('id', p.id).select('id')
  if (editado.error) {
    console.error(`[pacientes:editar] código=${editado.error.code}: ${editado.error.message}`)
    return { ok: false, error: NO_SE_GUARDO_EL_PACIENTE }
  }

  if (!editado.data?.length) {
    const organizacion = await organizacionDelUsuario(supabase)
    if (!organizacion) return { ok: false, error: SIN_AGENDA }

    const { error } = await supabase
      .from('pacientes')
      .insert({ id: p.id, organization_id: organizacion, ...campos })
    // Reintento de algo que ya se guardó: no es un error.
    if (error && !(error.code === '23505' && error.message.includes('pacientes_pkey'))) {
      console.error(`[pacientes:crear] código=${error.code}: ${error.message}`)
      return { ok: false, error: NO_SE_GUARDO_EL_PACIENTE }
    }
  }
  return { ok: true, id: p.id }
}
