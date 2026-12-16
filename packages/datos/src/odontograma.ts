import {
  CARAS,
  DatosExamenBucal,
  DatosRegistroOdontograma,
  DatosRxOdontograma,
  INDICES_CODIGO,
  SIMBOLOS_CODIGO,
  ZONA_LA_PAZ,
  fechaEnZona,
  type Cara,
  type CodigoOdontograma,
  type RadiografiaOdontograma,
  type RegistroOdontograma,
} from '@dental/core'
import type { Supabase } from './cliente'

// Odontograma (0020 a 0025): lo leen y lo cargan la web y la app Android
// (0038). El catálogo se edita solo en Ajustes de la web.

export interface Codigo extends CodigoOdontograma {
  /** Dado de baja del catálogo: sus registros se siguen viendo, pero no se usa para agregar. */
  activo: boolean
}

export const COLUMNAS_CODIGO =
  'id, abreviatura, nombre, tipo, simbolo, por_caras, usa_grado, indice, deleted_at'

interface FilaCodigo {
  id: string
  abreviatura: string
  nombre: string
  tipo: string
  simbolo: string
  por_caras: boolean
  usa_grado: boolean
  indice: string | null
  deleted_at: string | null
}

export function codigoDeFila(c: FilaCodigo): Codigo {
  return {
    id: c.id,
    abreviatura: c.abreviatura,
    nombre: c.nombre,
    tipo: c.tipo === 'realizado' ? 'realizado' : 'hallazgo',
    simbolo: SIMBOLOS_CODIGO.find((s) => s === c.simbolo) ?? 'texto',
    porCaras: c.por_caras,
    usaGrado: c.usa_grado,
    indice: INDICES_CODIGO.find((i) => i === c.indice) ?? null,
    activo: c.deleted_at === null,
  }
}

export interface Odontograma {
  organizacionId: string
  /** Todo el catálogo, en su orden. */
  codigos: Codigo[]
  /** Registros vigentes, del más nuevo al más viejo. */
  registros: RegistroCargado[]
  /** Radiografías tomadas (0023), de la más nueva a la más vieja. */
  rx: RadiografiaOdontograma[]
  /** Versiones del examen bucal (0024), de la más nueva a la más vieja. */
  examenes: ExamenBucal[]
}

/** Un registro con quién y cuándo lo cargó: su nota se corrige solo ese día (0025). */
export interface RegistroCargado extends RegistroOdontograma {
  autorId: string | null
  creadoEn: Date
}

export interface ExamenBucal extends Omit<DatosExamenBucal, 'pacienteId'> {
  /** Día (en La Paz) en que se guardó esta versión. */
  fecha: string
  actualizado: Date
  profesional: string | null
}

const esCara = (c: string): c is Cara => (CARAS as readonly string[]).includes(c)

/** Catálogo, registros vigentes, Rx y examen bucal de un paciente (0020). */
export async function odontogramaDePaciente(
  supabase: Supabase,
  pacienteId: string,
): Promise<Odontograma | null> {
  const [paciente, codigos, registros, rx, examenes] = await Promise.all([
    supabase.from('pacientes').select('organization_id').eq('id', pacienteId).maybeSingle(),
    supabase
      .from('odontograma_codigos')
      .select(COLUMNAS_CODIGO)
      .order('orden')
      .order('abreviatura'),
    supabase
      .from('odontograma_registros')
      .select('id, pieza, codigo_id, resuelve_id, caras, grado, nota, fecha, autor_id, created_at')
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('odontograma_rx')
      .select('id, pieza, fecha, nota')
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('examen_bucal')
      .select(
        `id, usa_mondadientes, cepilla_lengua, tartaro, halitosis, placa_bacteriana, materia_alba,
         oclusion, observaciones, created_at, profesional:profesionales(nombre)`,
      )
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
  ])
  if (paciente.error) throw new Error(`No se pudo leer el paciente: ${paciente.error.message}`)
  if (codigos.error) throw new Error(`No se pudo leer el catálogo: ${codigos.error.message}`)
  if (examenes.error) {
    throw new Error(`No se pudo leer el examen bucal: ${examenes.error.message}`)
  }
  for (const r of [registros, rx]) {
    if (r.error) throw new Error(`No se pudo leer el odontograma: ${r.error.message}`)
  }
  if (!paciente.data) return null

  return {
    organizacionId: paciente.data.organization_id,
    codigos: codigos.data.map(codigoDeFila),
    rx: rx.data ?? [],
    examenes: examenes.data.map((e) => ({
      id: e.id,
      usaMondadientes: e.usa_mondadientes,
      cepillaLengua: e.cepilla_lengua,
      tartaro: e.tartaro,
      halitosis: e.halitosis,
      placaBacteriana: e.placa_bacteriana,
      materiaAlba: e.materia_alba,
      oclusion: e.oclusion,
      observaciones: e.observaciones,
      fecha: fechaEnZona(new Date(e.created_at), ZONA_LA_PAZ),
      actualizado: new Date(e.created_at),
      profesional: e.profesional?.nombre ?? null,
    })),
    registros: (registros.data ?? []).map((r) => ({
      id: r.id,
      pieza: r.pieza,
      codigoId: r.codigo_id,
      resuelveId: r.resuelve_id,
      caras: r.caras?.filter(esCara) ?? null,
      grado: r.grado,
      nota: r.nota,
      fecha: r.fecha,
      autorId: r.autor_id,
      creadoEn: new Date(r.created_at),
    })),
  }
}

export type ResultadoOdontograma = { ok: true } | { ok: false; error: string }

export const ERROR_ODONTOGRAMA = 'No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.'

// Reglas de las migraciones odontograma (0020) y odontograma_tratar (0021).
const MENSAJES: Record<string, string> = {
  OD001: 'Elige al menos una cara.',
  OD002: 'Este código no lleva grado.',
  OD003: 'La fecha no puede ser futura.',
  OD004: 'Para marcar un hallazgo como tratado, elige algo realizado.',
  OD005: 'Solo se trata un hallazgo vigente de la misma pieza.',
  // 0022: el código se dio de baja mientras el panel estaba abierto.
  OD007: 'Ese código ya no se usa. Elige otro.',
  '23514': 'Esa pieza no existe.',
}

function fallo(accion: string, error: { code?: string; message: string }): ResultadoOdontograma {
  // Un hallazgo se trata una sola vez (índice único sobre resuelve_id).
  if (error.code === '23505' && error.message.includes('resuelve_unico')) {
    return { ok: false, error: 'Ese hallazgo ya está tratado.' }
  }
  const mensaje = error.code ? MENSAJES[error.code] : undefined
  if (!mensaje) {
    console.error(`[odontograma:${accion}] código=${error.code ?? '-'}: ${error.message}`)
  }
  return { ok: false, error: mensaje ?? ERROR_ODONTOGRAMA }
}

/** Agrega un registro; con `resuelveId`, marca ese hallazgo como tratado (0021). */
export async function agregarRegistro(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoOdontograma> {
  const validacion = DatosRegistroOdontograma.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const r = validacion.data
  const { error } = await supabase.from('odontograma_registros').insert({
    id: r.id,
    organization_id: organizacionId,
    paciente_id: r.pacienteId,
    codigo_id: r.codigoId,
    resuelve_id: r.resuelveId,
    pieza: r.pieza,
    caras: r.caras,
    grado: r.grado,
    nota: r.nota,
    fecha: r.fecha,
  })
  // Reintento de algo que ya se guardó: no es un error.
  if (error && !(error.code === '23505' && error.message.includes('odontograma_registros_pkey'))) {
    return fallo('agregar', error)
  }
  return { ok: true }
}

/**
 * Anula un registro cargado por error (borrado suave, 0003). Si era un
 * tratamiento, el hallazgo que trataba vuelve a quedar pendiente (0021).
 */
export async function anularRegistro(
  supabase: Supabase,
  id: string,
): Promise<ResultadoOdontograma> {
  const { error } = await supabase
    .from('odontograma_registros')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return fallo('anular', error)
  return { ok: true }
}

const NOTA_VACIA = 'Una nota sola no puede quedar vacía. Para quitarla, anúlala.'

/**
 * Corrige la nota de un registro: solo quien lo cargó y solo el mismo día
 * (0025). Postgres lo controla (OD008 y OD009).
 */
export async function editarNota(
  supabase: Supabase,
  id: string,
  nota: string,
  sinCodigo: boolean,
): Promise<ResultadoOdontograma> {
  const texto = nota.trim()
  if (texto.length > 500) return { ok: false, error: 'Máximo 500 caracteres.' }
  if (sinCodigo && !texto) return { ok: false, error: NOTA_VACIA }
  const { data, error } = await supabase
    .from('odontograma_registros')
    .update({ nota: texto || null })
    .eq('id', id)
    .select('id')
  if (error) {
    if (error.code === 'OD008' || error.code === 'OD009') return { ok: false, error: error.message }
    if (error.code === '23514') return { ok: false, error: NOTA_VACIA }
    return fallo('editar-nota', error)
  }
  if (!data.length) return { ok: false, error: 'No encontramos ese registro. Recarga la página.' }
  return { ok: true }
}

/** Registra que se tomó una radiografía de una pieza (0023). */
export async function agregarRx(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoOdontograma> {
  const validacion = DatosRxOdontograma.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const rx = validacion.data
  const { error } = await supabase.from('odontograma_rx').insert({
    id: rx.id,
    organization_id: organizacionId,
    paciente_id: rx.pacienteId,
    pieza: rx.pieza,
    fecha: rx.fecha,
    nota: rx.nota,
  })
  // Reintento de algo que ya se guardó: no es un error.
  if (error && !(error.code === '23505' && error.message.includes('odontograma_rx_pkey'))) {
    return fallo('agregar-rx', error)
  }
  return { ok: true }
}

/** Anula una radiografía cargada por error (borrado suave, 0003). */
export async function anularRx(supabase: Supabase, id: string): Promise<ResultadoOdontograma> {
  const { error } = await supabase
    .from('odontograma_rx')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return fallo('anular-rx', error)
  return { ok: true }
}

/** Guarda una versión nueva del examen bucal; la anterior no se borra (0024). */
export async function guardarExamenBucal(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoOdontograma> {
  const validacion = DatosExamenBucal.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const e = validacion.data
  const { error } = await supabase.from('examen_bucal').insert({
    id: e.id,
    organization_id: organizacionId,
    paciente_id: e.pacienteId,
    usa_mondadientes: e.usaMondadientes,
    cepilla_lengua: e.cepillaLengua,
    tartaro: e.tartaro,
    halitosis: e.halitosis,
    placa_bacteriana: e.placaBacteriana,
    materia_alba: e.materiaAlba,
    oclusion: e.oclusion,
    observaciones: e.observaciones,
  })
  // Reintento de algo que ya se guardó: no es un error.
  if (error && !(error.code === '23505' && error.message.includes('examen_bucal_pkey'))) {
    return fallo('examen', error)
  }
  return { ok: true }
}
