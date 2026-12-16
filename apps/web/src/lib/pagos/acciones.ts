import {
  anularPresupuesto as anularPresupuestoEn,
  crearPresupuesto as crearPresupuestoEn,
  registrarAjuste as registrarAjusteEn,
  registrarPago as registrarPagoEn,
  type ResultadoPagos,
} from '@dental/datos'
import { refrescar } from '@/lib/consultas'
import { supabase } from '@/lib/supabase/cliente'

export type { ResultadoPagos } from '@dental/datos'

function refrescarSiSalio(resultado: ResultadoPagos): ResultadoPagos {
  if (resultado.ok) refrescar()
  return resultado
}

export const crearPresupuesto = async (datos: unknown, organizacionId: string) =>
  refrescarSiSalio(await crearPresupuestoEn(supabase, datos, organizacionId))

/** Anula un presupuesto cargado por error. Postgres no lo deja si ya tiene movimientos. */
export const anularPresupuesto = async (id: string) =>
  refrescarSiSalio(await anularPresupuestoEn(supabase, id))

export const registrarPago = async (datos: unknown, organizacionId: string) =>
  refrescarSiSalio(await registrarPagoEn(supabase, datos, organizacionId))

export const registrarAjuste = async (datos: unknown, organizacionId: string) =>
  refrescarSiSalio(await registrarAjusteEn(supabase, datos, organizacionId))
