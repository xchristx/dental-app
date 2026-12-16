import { describe, expect, it } from 'vitest'
import {
  fechaEscrita,
  fechaParaEscribir,
  fechaParaGuardar,
  horaCompleta,
  horaEscrita,
} from './escritura'

describe('horaEscrita', () => {
  it('agrega los dos puntos mientras escribe', () => {
    expect(horaEscrita('9')).toBe('9')
    expect(horaEscrita('930')).toBe('9:30')
    expect(horaEscrita('1430')).toBe('14:30')
    expect(horaEscrita('14:305')).toBe('14:30')
  })

  it('completa la hora de una cifra', () => {
    expect(horaCompleta('9:30')).toBe('09:30')
    expect(horaCompleta('14:30')).toBe('14:30')
  })
})

describe('fecha de nacimiento escrita', () => {
  it('agrega las barras mientras escribe', () => {
    expect(fechaEscrita('15')).toBe('15')
    expect(fechaEscrita('1503')).toBe('15/03')
    expect(fechaEscrita('150319')).toBe('15/03/19')
    expect(fechaEscrita('15/03/19901')).toBe('15/03/1990')
  })

  it('se guarda como AAAA-MM-DD', () => {
    expect(fechaParaGuardar('15/03/1990')).toBe('1990-03-15')
    expect(fechaParaGuardar('')).toBe('')
  })

  it('una fecha incompleta o que no existe queda para que la rechace la validación', () => {
    expect(fechaParaGuardar('15/03/19')).toBe('15/03/19')
    expect(fechaParaGuardar('31/02/1990')).toBe('31/02/1990')
  })

  it('una fecha guardada se muestra como DD/MM/AAAA', () => {
    expect(fechaParaEscribir('1990-03-15')).toBe('15/03/1990')
    expect(fechaParaEscribir(null)).toBe('')
  })
})
