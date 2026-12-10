import { normalizarBusqueda } from '../pacientes/pacientes'

/**
 * Tipos de cita (0035): un catálogo editable. Desde el formulario se puede
 * escribir uno que no está («Otro…») y queda en la lista para la próxima vez.
 */

/** Recorta los espacios y pone la primera letra en mayúscula: «limpieza » → «Limpieza». */
export function nombreDeTipo(texto: string): string {
  const limpio = texto.trim().replace(/\s+/g, ' ')
  return limpio.charAt(0).toLocaleUpperCase('es') + limpio.slice(1)
}

/**
 * El tipo que ya existe con ese nombre, sin contar mayúsculas ni tildes:
 * «cirugia» es «Cirugía». Así escribir uno que ya está no lo duplica.
 */
export function tipoPorNombre<T extends { nombre: string }>(
  tipos: readonly T[],
  nombre: string,
): T | undefined {
  const buscado = normalizarBusqueda(nombre).replace(/\s+/g, ' ')
  if (!buscado) return undefined
  return tipos.find((t) => normalizarBusqueda(t.nombre).replace(/\s+/g, ' ') === buscado)
}
