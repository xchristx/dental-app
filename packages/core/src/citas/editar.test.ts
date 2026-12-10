import { describe, expect, it } from 'vitest'
import { EditarCita, puedeEditar } from './editar'

describe('puedeEditar', () => {
  it('se edita mientras la cita sigue activa', () => {
    expect(puedeEditar('agendada')).toBe(true)
    expect(puedeEditar('confirmada')).toBe(true)
  })

  it('no se edita una cita atendida, cancelada o a la que no vino', () => {
    expect(puedeEditar('atendida')).toBe(false)
    expect(puedeEditar('cancelada')).toBe(false)
    expect(puedeEditar('no_asistio')).toBe(false)
  })
})

describe('EditarCita', () => {
  it('acepta los datos de la cita sin el paciente', () => {
    const r = EditarCita.safeParse({
      id: '6a0e1c2d-3b4f-4a5b-8c6d-7e8f9a0b1c2d',
      profesionalId: '2a0e1c2d-3b4f-4a5b-8c6d-7e8f9a0b1c2d',
      lugarId: '3a0e1c2d-3b4f-4a5b-8c6d-7e8f9a0b1c2d',
      tipoCitaId: null,
      fecha: '2026-12-09',
      hora: '09:00',
      duracionMin: 90,
      nota: '',
    })
    expect(r.success).toBe(true)
    expect(r.data?.tipoNuevo).toBeNull()
  })
})
