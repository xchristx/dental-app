import { esFechaValida, type Fecha } from '@dental/core'

/**
 * Horas y fechas escritas con el teclado numérico, sin selectores nativos
 * (0039). Se agregan los separadores mientras escribe.
 */

/** "1430" se ve "14:30". */
export function horaEscrita(texto: string): string {
  const cifras = texto.replace(/\D/g, '').slice(0, 4)
  return cifras.length <= 2 ? cifras : `${cifras.slice(0, -2)}:${cifras.slice(-2)}`
}

/** "9:30" → "09:30", para validar y guardar. */
export const horaCompleta = (hora: string) => (/^\d:\d{2}$/.test(hora) ? `0${hora}` : hora)

/** "15031990" se ve "15/03/1990" (día, mes y año, como se escribe en Bolivia). */
export function fechaEscrita(texto: string): string {
  const cifras = texto.replace(/\D/g, '').slice(0, 8)
  return [cifras.slice(0, 2), cifras.slice(2, 4), cifras.slice(4)].filter(Boolean).join('/')
}

/**
 * "15/03/1990" → "1990-03-15". Vacío → "" (sin fecha). Si no es una fecha
 * completa y válida, devuelve el texto tal cual: la validación de
 * `DatosPaciente` lo rechaza con su mensaje.
 */
export function fechaParaGuardar(escrita: string): Fecha | string {
  if (escrita.trim() === '') return ''
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(escrita)
  if (!partes) return escrita
  const fecha = `${partes[3]}-${partes[2]}-${partes[1]}`
  return esFechaValida(fecha) ? fecha : escrita
}

/** "1990-03-15" → "15/03/1990", para editar una fecha guardada. */
export const fechaParaEscribir = (fecha: Fecha | null) =>
  fecha ? fecha.split('-').reverse().join('/') : ''
