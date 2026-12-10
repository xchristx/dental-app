import { describe, expect, it } from 'vitest'
import { nombreDeTipo, tipoPorNombre } from './tipos'

const tipos = [
  { id: '1', nombre: 'Cirugía' },
  { id: '2', nombre: 'Control de ortodoncia' },
]

describe('nombreDeTipo', () => {
  it('recorta los espacios y pone mayúscula inicial', () => {
    expect(nombreDeTipo('  limpieza   dental ')).toBe('Limpieza dental')
  })

  it('no cambia el resto del texto', () => {
    expect(nombreDeTipo('ATM y bruxismo')).toBe('ATM y bruxismo')
  })
})

describe('tipoPorNombre', () => {
  it('encuentra el tipo sin contar tildes ni mayúsculas', () => {
    expect(tipoPorNombre(tipos, 'cirugia')?.id).toBe('1')
    expect(tipoPorNombre(tipos, ' CONTROL  de ortodoncia ')?.id).toBe('2')
  })

  it('no confunde un nombre que solo empieza igual', () => {
    expect(tipoPorNombre(tipos, 'Control')).toBeUndefined()
  })

  it('con el texto vacío no encuentra nada', () => {
    expect(tipoPorNombre(tipos, '   ')).toBeUndefined()
  })
})
