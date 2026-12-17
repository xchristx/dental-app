import {
  DatosAjuste,
  DatosPago,
  DatosPresupuesto,
  FORMAS_PAGO,
  planillaDePagos,
  type DatosRecibo,
  type MovimientoPago,
} from '@dental/core'
import type { Supabase } from './cliente'

// Presupuestos y libro de pagos (0026): los usan la web y la app Android (0038).

export interface Movimiento extends MovimientoPago {
  /** Quién lo registró: va en el recibo (0028). */
  profesional: string | null
}

export interface Presupuesto {
  id: string
  descripcion: string
  totalCentavos: number
  cuotaInicialCentavos: number | null
  cuotaSugeridaCentavos: number | null
  fecha: string
  profesional: string | null
  /** En el orden en que se cargaron. */
  movimientos: Movimiento[]
}

export interface PagosDelPaciente {
  organizacionId: string
  /** Nombre del consultorio, para el recibo. */
  consultorio: string
  paciente: { nombre: string; telefono: string | null }
  /** Del más nuevo al más viejo. */
  presupuestos: Presupuesto[]
}

/** Presupuestos y movimientos de un paciente (0026). null si el paciente no existe. */
export async function pagosDePaciente(
  supabase: Supabase,
  pacienteId: string,
): Promise<PagosDelPaciente | null> {
  const [paciente, presupuestos] = await Promise.all([
    supabase
      .from('pacientes')
      .select('organization_id, nombre, telefono, organizacion:organizaciones(nombre)')
      .eq('id', pacienteId)
      .maybeSingle(),
    supabase
      .from('presupuestos')
      .select(
        `id, descripcion, total_centavos, cuota_inicial_centavos, cuota_sugerida_centavos, fecha,
         profesional:profesionales(nombre),
         movimientos:movimientos_pago(id, tipo, monto_centavos, forma_pago, motivo, fecha,
           numero_recibo, created_at, profesional:profesionales(nombre))`,
      )
      .eq('paciente_id', pacienteId)
      .is('deleted_at', null)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
  ])
  if (paciente.error) throw new Error(`No se pudo leer el paciente: ${paciente.error.message}`)
  if (presupuestos.error) {
    throw new Error(`No se pudieron leer los pagos: ${presupuestos.error.message}`)
  }
  if (!paciente.data) return null

  return {
    organizacionId: paciente.data.organization_id,
    consultorio: paciente.data.organizacion?.nombre ?? 'Consultorio',
    paciente: { nombre: paciente.data.nombre, telefono: paciente.data.telefono },
    presupuestos: presupuestos.data.map((p) => ({
      id: p.id,
      descripcion: p.descripcion,
      totalCentavos: p.total_centavos,
      cuotaInicialCentavos: p.cuota_inicial_centavos,
      cuotaSugeridaCentavos: p.cuota_sugerida_centavos,
      fecha: p.fecha,
      profesional: p.profesional?.nombre ?? null,
      movimientos: [...p.movimientos]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((m) => ({
          id: m.id,
          tipo: m.tipo === 'ajuste' ? 'ajuste' : 'pago',
          montoCentavos: m.monto_centavos,
          formaPago: FORMAS_PAGO.find((f) => f === m.forma_pago) ?? null,
          motivo: m.motivo,
          fecha: m.fecha,
          numeroRecibo: m.numero_recibo,
          profesional: m.profesional?.nombre ?? null,
        })),
    })),
  }
}

/** Los datos del recibo de un pago (0028), con los saldos de su fila en la planilla. */
export function datosDeRecibo(pagos: PagosDelPaciente, movimientoId: string): DatosRecibo | null {
  for (const p of pagos.presupuestos) {
    const fila = planillaDePagos(p.totalCentavos, p.movimientos).filas.find(
      (f) => f.movimiento.id === movimientoId,
    )
    const m = fila?.movimiento
    if (!fila || !m || m.tipo !== 'pago' || !m.numeroRecibo || !m.formaPago) continue
    return {
      consultorio: pagos.consultorio,
      numero: m.numeroRecibo,
      fecha: m.fecha,
      paciente: pagos.paciente.nombre,
      montoCentavos: m.montoCentavos,
      formaPago: m.formaPago,
      concepto: p.descripcion,
      saldoAnteriorCentavos: fila.saldoAnterior,
      saldoActualCentavos: fila.saldoActual,
      profesional: m.profesional,
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

export type ResultadoPagos = { ok: true } | { ok: false; error: string }

const NO_SE_GUARDO_EL_PAGO = 'No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.'

// Reglas de la migración pagos (0026).
const MENSAJES: Record<string, string> = {
  PG001: 'El pago supera el saldo. Revisa el monto.',
  PG002: 'El ajuste dejaría el saldo negativo. Revisa el monto.',
  PG003: 'Este presupuesto ya tiene pagos o ajustes: no se puede anular.',
  PG004: 'El total no se cambia: registra un ajuste.',
  PG005: 'La fecha no puede ser futura.',
}

function fallo(accion: string, error: { code?: string; message: string }): ResultadoPagos {
  const mensaje = error.code ? MENSAJES[error.code] : undefined
  if (!mensaje) console.error(`[pagos:${accion}] código=${error.code ?? '-'}: ${error.message}`)
  return { ok: false, error: mensaje ?? NO_SE_GUARDO_EL_PAGO }
}

/** Reintento de algo que ya se guardó: no es un error (el id lo genera el cliente). */
const yaGuardadoEn = (error: { code?: string; message: string }, tabla: string) =>
  error.code === '23505' && error.message.includes(`${tabla}_pkey`)

export async function crearPresupuesto(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoPagos> {
  const validacion = DatosPresupuesto.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const p = validacion.data
  const { error } = await supabase.from('presupuestos').insert({
    id: p.id,
    organization_id: organizacionId,
    paciente_id: p.pacienteId,
    descripcion: p.descripcion,
    total_centavos: p.totalCentavos,
    cuota_inicial_centavos: p.cuotaInicialCentavos,
    cuota_sugerida_centavos: p.cuotaSugeridaCentavos,
    fecha: p.fecha,
  })
  if (error && !yaGuardadoEn(error, 'presupuestos')) return fallo('crear', error)
  return { ok: true }
}

/** Anula un presupuesto cargado por error. Postgres no lo deja si ya tiene movimientos. */
export async function anularPresupuesto(supabase: Supabase, id: string): Promise<ResultadoPagos> {
  const { error } = await supabase
    .from('presupuestos')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return fallo('anular', error)
  return { ok: true }
}

export async function registrarPago(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoPagos> {
  const validacion = DatosPago.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const p = validacion.data
  const { error } = await supabase.from('movimientos_pago').insert({
    id: p.id,
    organization_id: organizacionId,
    presupuesto_id: p.presupuestoId,
    tipo: 'pago',
    monto_centavos: p.montoCentavos,
    forma_pago: p.formaPago,
    fecha: p.fecha,
  })
  if (error && !yaGuardadoEn(error, 'movimientos_pago')) return fallo('pago', error)
  return { ok: true }
}

export async function registrarAjuste(
  supabase: Supabase,
  datos: unknown,
  organizacionId: string,
): Promise<ResultadoPagos> {
  const validacion = DatosAjuste.safeParse(datos)
  if (!validacion.success) {
    return { ok: false, error: validacion.error.issues[0]?.message ?? 'Revisa los datos.' }
  }
  const a = validacion.data
  const { error } = await supabase.from('movimientos_pago').insert({
    id: a.id,
    organization_id: organizacionId,
    presupuesto_id: a.presupuestoId,
    tipo: 'ajuste',
    monto_centavos: a.montoCentavos,
    motivo: a.motivo,
    fecha: a.fecha,
  })
  if (error && !yaGuardadoEn(error, 'movimientos_pago')) return fallo('ajuste', error)
  return { ok: true }
}
