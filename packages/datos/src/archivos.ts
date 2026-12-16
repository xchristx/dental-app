import {
  DatosArchivo,
  MIME_ARCHIVO,
  TIPOS_ARCHIVO,
  rutaDeArchivo,
  type MimeArchivo,
  type TipoArchivo,
} from '@dental/core'
import type { Supabase } from './cliente'

// Radiografías, fotos y comprobantes (0027, 0029): los usan la web y la app Android (0038).

export interface Archivo {
  id: string
  tipo: TipoArchivo
  mime: MimeArchivo
  bytes: number
  nota: string | null
  fecha: string
  /** La Rx de la que es la imagen, con su pieza (0029). */
  rxId: string | null
  pieza: number | null
  /** El pago del que es el comprobante (0029). */
  movimientoId: string | null
  /** URL firmada: vence en una hora (0027). */
  url: string | null
}

export interface ArchivosDelPaciente {
  organizacionId: string
  /** La demo no sube archivos (0027). */
  permiteArchivos: boolean
  /** Del más nuevo al más viejo. */
  archivos: Archivo[]
}

const UNA_HORA = 60 * 60

/**
 * Archivos de un paciente, con URLs firmadas para verlos (vencen en una
 * hora). null si el paciente no existe.
 */
export async function archivosDePaciente(
  supabase: Supabase,
  pacienteId: string,
): Promise<ArchivosDelPaciente | null> {
  const [paciente, archivos] = await Promise.all([
    supabase
      .from('pacientes')
      .select('organization_id, organizacion:organizaciones(permite_archivos)')
      .eq('id', pacienteId)
      .maybeSingle(),
    supabase
      .from('archivos')
      .select(
        'id, tipo, mime, bytes, nota, fecha, ruta, rx_id, movimiento_id, rx:odontograma_rx(pieza)',
      )
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
  ])
  if (paciente.error) throw new Error(`No se pudo leer el paciente: ${paciente.error.message}`)
  if (archivos.error) throw new Error(`No se pudieron leer los archivos: ${archivos.error.message}`)
  if (!paciente.data) return null

  const rutas = archivos.data.map((a) => a.ruta)
  const firmadas = rutas.length
    ? await supabase.storage.from('archivos').createSignedUrls(rutas, UNA_HORA)
    : { data: [], error: null }
  if (firmadas.error)
    throw new Error(`No se pudieron abrir los archivos: ${firmadas.error.message}`)
  const urlDe = new Map(
    (firmadas.data ?? []).flatMap((f) => (f.path && f.signedUrl ? [[f.path, f.signedUrl]] : [])),
  )

  return {
    organizacionId: paciente.data.organization_id,
    permiteArchivos: paciente.data.organizacion?.permite_archivos ?? false,
    archivos: archivos.data.map((a) => ({
      id: a.id,
      tipo: TIPOS_ARCHIVO.find((t) => t === a.tipo) ?? 'foto',
      mime: MIME_ARCHIVO.find((m) => m === a.mime) ?? 'image/jpeg',
      bytes: a.bytes,
      nota: a.nota,
      fecha: a.fecha,
      rxId: a.rx_id,
      pieza: a.rx?.pieza ?? null,
      movimientoId: a.movimiento_id,
      url: urlDe.get(a.ruta) ?? null,
    })),
  }
}

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

export type ResultadoArchivos = { ok: true } | { ok: false; error: string }

const NO_SE_SUBIO = 'No pudimos subir el archivo. Revisa tu conexión e inténtalo de nuevo.'

const MENSAJES: Record<string, string> = {
  AR001: 'En la demo no se suben archivos.',
  AR002: 'Eso es de otro paciente.',
  AR003: 'La fecha no puede ser futura.',
  AR004: 'Solo un pago lleva comprobante.',
  AR005: 'La Rx o el pago están anulados.',
}

function fallo(accion: string, error: { code?: string; message: string }): ResultadoArchivos {
  const mensaje = error.code ? MENSAJES[error.code] : undefined
  if (!mensaje) console.error(`[archivos:${accion}] código=${error.code ?? '-'}: ${error.message}`)
  return { ok: false, error: mensaje ?? NO_SE_SUBIO }
}

/**
 * Sube una radiografía, una foto o un comprobante (0027, 0029): primero el
 * archivo a Storage y después su fila. Cada app lo prepara antes (achica la
 * foto). Si la fila falla, el objeto queda huérfano en Storage, sin verse.
 */
export async function subirArchivo(
  supabase: Supabase,
  preparado: { contenido: Blob | ArrayBuffer; mime: MimeArchivo },
  datos: {
    id: string
    pacienteId: string
    tipo: string
    nota: string | null
    fecha: string
    /** La imagen de una Rx o el comprobante de un pago (0029). */
    rxId?: string | null
    movimientoId?: string | null
  },
  organizacionId: string,
): Promise<ResultadoArchivos> {
  const bytes =
    preparado.contenido instanceof ArrayBuffer
      ? preparado.contenido.byteLength
      : preparado.contenido.size
  const validacion = DatosArchivo.safeParse({
    ...datos,
    mime: preparado.mime,
    bytes,
  })
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const a = validacion.data
  const ruta = rutaDeArchivo(organizacionId, a.pacienteId, a.id, a.mime)

  const subida = await supabase.storage
    .from('archivos')
    .upload(ruta, preparado.contenido, { contentType: a.mime, upsert: false })
  // Reintento: el objeto ya está; se sigue con la fila.
  if (subida.error && !/exists/i.test(subida.error.message)) {
    if (/row-level security|unauthorized/i.test(subida.error.message)) {
      return { ok: false, error: MENSAJES.AR001 ?? NO_SE_SUBIO }
    }
    return fallo('subir', { message: subida.error.message })
  }

  const { error } = await supabase.from('archivos').insert({
    id: a.id,
    organization_id: organizacionId,
    paciente_id: a.pacienteId,
    tipo: a.tipo,
    rx_id: a.rxId,
    movimiento_id: a.movimientoId,
    ruta,
    mime: a.mime,
    bytes: a.bytes,
    nota: a.nota,
    fecha: a.fecha,
  })
  if (error && !(error.code === '23505' && error.message.includes('archivos_pkey'))) {
    return fallo('registrar', error)
  }
  return { ok: true }
}

/** Anula un archivo subido por error (borrado suave). El objeto queda en Storage. */
export async function anularArchivo(supabase: Supabase, id: string): Promise<ResultadoArchivos> {
  const { error } = await supabase
    .from('archivos')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return fallo('anular', error)
  return { ok: true }
}
