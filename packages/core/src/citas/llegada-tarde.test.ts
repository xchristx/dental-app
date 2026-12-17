import { describe, expect, it } from 'vitest'
import {
  avisoDeLlegadaTarde,
  finSiSeAtiendeCompleta,
  impactoDeLlegada,
  type CitaDelDia,
} from './llegada-tarde'

// Martes 24 en La Paz (UTC-4): "10:00" es 14:00 UTC.
const hora = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number]
  return new Date(Date.UTC(2026, 10, 24, h + 4, m))
}
const LAURA = 'laura'
const ROCIO = 'rocio'
const CONSULTORIO = 'consultorio'
const CLINICA = 'clinica'

const cita = (id: string, desde: string, hasta: string, extra: Partial<CitaDelDia> = {}) => ({
  id,
  profesionalId: LAURA,
  lugarId: CONSULTORIO,
  inicio: hora(desde),
  fin: hora(hasta),
  estado: 'agendada' as const,
  ...extra,
})

// Lucía: 10:00 a 11:00, atendida.
const atendida = (llegada: string | null, extra: { fin?: string; finPrevisto?: string } = {}) => ({
  ...cita('lucia', '10:00', extra.fin ?? '11:00'),
  estado: 'atendida' as const,
  llegada: llegada ? hora(llegada) : null,
  finPrevisto: extra.finPrevisto ? hora(extra.finPrevisto) : null,
})

const contexto = (citas: CitaDelDia[]) => ({
  citas,
  controlaSillon: (lugar: string) => lugar === CONSULTORIO,
  margenTrasladoMin: 30,
})

describe('finSiSeAtiendeCompleta', () => {
  it('suma la duración acordada a la hora de llegada', () => {
    expect(finSiSeAtiendeCompleta({ ...atendida('10:25'), llegada: hora('10:25') })).toEqual(
      hora('11:25'),
    )
  })

  it('si ya se extendió, usa la duración de antes', () => {
    const c = atendida('10:25', { fin: '11:25', finPrevisto: '11:00' })
    expect(finSiSeAtiendeCompleta({ ...c, llegada: hora('10:25') })).toEqual(hora('11:25'))
  })
})

describe('impactoDeLlegada', () => {
  it('a tiempo o temprano no hay nada que avisar', () => {
    expect(impactoDeLlegada(atendida('10:04'), contexto([])).tipo).toBe('sin_impacto')
    expect(impactoDeLlegada(atendida('09:20'), contexto([])).tipo).toBe('sin_impacto')
  })

  it('si no hay nada después, se puede extender', () => {
    expect(impactoDeLlegada(atendida('10:25'), contexto([]))).toEqual({
      tipo: 'se_puede_extender',
      finCompleto: hora('11:25'),
      minutosExtra: 25,
    })
  })

  it('si la siguiente empieza antes de que termine, la atrasa', () => {
    const jorge = cita('jorge', '11:15', '11:30')
    expect(impactoDeLlegada(atendida('10:25'), contexto([jorge]))).toEqual({
      tipo: 'atrasa_siguiente',
      finCompleto: hora('11:25'),
      siguienteId: 'jorge',
      minutosRetraso: 10,
    })
  })

  it('si la siguiente empieza después, se puede extender', () => {
    const jorge = cita('jorge', '11:30', '12:00')
    expect(impactoDeLlegada(atendida('10:25'), contexto([jorge])).tipo).toBe('se_puede_extender')
  })

  it('en otro lugar cuenta el traslado', () => {
    const otra = cita('otra', '11:45', '12:45', { lugarId: CLINICA })
    const r = impactoDeLlegada(atendida('10:25'), contexto([otra]))
    expect(r).toMatchObject({ tipo: 'atrasa_siguiente', siguienteId: 'otra', minutosRetraso: 10 })
  })

  it('cuenta la cita de otra profesional en el mismo sillón, no en la clínica', () => {
    const enMiSillon = cita('rocio', '11:00', '12:00', { profesionalId: ROCIO })
    const enLaClinica = cita('rocio-2', '11:00', '12:00', {
      profesionalId: ROCIO,
      lugarId: CLINICA,
    })
    expect(impactoDeLlegada(atendida('10:25'), contexto([enMiSillon]))).toMatchObject({
      tipo: 'atrasa_siguiente',
      siguienteId: 'rocio',
    })
    expect(impactoDeLlegada(atendida('10:25'), contexto([enLaClinica])).tipo).toBe(
      'se_puede_extender',
    )
  })

  it('las citas canceladas no se atrasan', () => {
    const cancelada = cita('jorge', '11:15', '11:30', { estado: 'cancelada' })
    expect(impactoDeLlegada(atendida('10:25'), contexto([cancelada])).tipo).toBe(
      'se_puede_extender',
    )
  })

  it('una vez extendida, ya no hay nada que avisar', () => {
    const c = atendida('10:25', { fin: '11:25', finPrevisto: '11:00' })
    expect(impactoDeLlegada(c, contexto([])).tipo).toBe('sin_impacto')
  })

  it('si no se marcó la llegada, no hay nada que calcular', () => {
    expect(impactoDeLlegada(atendida(null), contexto([])).tipo).toBe('sin_impacto')
  })
})

describe('avisoDeLlegadaTarde', () => {
  const datos = (
    c: CitaDelDia,
    extra: { paciente?: string | null; telefono?: string | null; nota?: string } = {},
  ) => ({
    ...c,
    paciente: extra.paciente === undefined ? 'Jorge Rojas' : extra.paciente,
    profesional: c.profesionalId === LAURA ? 'Dra. Laura Méndez' : 'Dra. Rocío Vargas',
    nota: extra.nota ?? null,
    telefono: extra.telefono === undefined ? '71234567' : extra.telefono,
  })
  const ctx = (citas: ReturnType<typeof datos>[], ahora = hora('10:30')) => ({
    ...contexto(citas),
    citas,
    ahora,
    zona: 'America/La_Paz',
  })

  it('si no atrasa a nadie, ofrece extender', () => {
    expect(avisoDeLlegadaTarde(atendida('10:25'), ctx([]))).toEqual({
      llegada: 'Llegó 25 min tarde',
      termina: 'Si la atiendes completa, terminas a las 11:25.',
      siguiente: 'Después no tienes otra cita que se atrase.',
      extender: 'Extender hasta las 11:25',
      avisar: null,
    })
  })

  it('si atrasa la siguiente, dice cuánto y prepara el aviso por WhatsApp', () => {
    const jorge = datos(cita('jorge', '11:15', '11:45'))
    const aviso = avisoDeLlegadaTarde(atendida('10:25'), ctx([jorge]))
    expect(aviso?.siguiente).toBe('La cita de Jorge Rojas a las 11:15 empezaría unos 10 min tarde.')
    expect(aviso?.extender).toBeNull()
    expect(aviso?.avisar?.nombre).toBe('Jorge')
    expect(aviso?.avisar?.enlace).toContain('https://wa.me/59171234567?text=')
  })

  it('nombra a la otra profesional y el traslado', () => {
    const deRocio = datos(cita('rocio', '11:00', '12:00', { profesionalId: ROCIO }))
    expect(avisoDeLlegadaTarde(atendida('10:25'), ctx([deRocio]))?.siguiente).toBe(
      'La cita de Jorge Rojas con Dra. Rocío Vargas a las 11:00 empezaría unos 25 min tarde.',
    )
    const enLaClinica = datos(cita('jorge', '11:30', '12:00', { lugarId: CLINICA }))
    expect(avisoDeLlegadaTarde(atendida('10:25'), ctx([enLaClinica]))?.siguiente).toBe(
      'La cita de Jorge Rojas a las 11:30 empezaría unos 25 min tarde, contando el traslado.',
    )
  })

  it('un bloqueo se nombra por su motivo, sin aviso por WhatsApp', () => {
    const bloqueo = datos(cita('almuerzo', '11:00', '12:00'), { paciente: null, nota: 'Almuerzo' })
    const aviso = avisoDeLlegadaTarde(atendida('10:25'), ctx([bloqueo]))
    expect(aviso?.siguiente).toBe('Tu bloqueo «Almuerzo» de las 11:00 empezaría unos 25 min tarde.')
    expect(aviso?.avisar).toBeNull()
  })

  it('sin celular, no hay enlace para avisarle', () => {
    const jorge = datos(cita('jorge', '11:15', '11:45'), { telefono: null })
    expect(avisoDeLlegadaTarde(atendida('10:25'), ctx([jorge]))?.avisar).toEqual({
      nombre: 'Jorge',
      enlace: null,
    })
  })

  it('pasada la hora en que terminaría, ya no avisa', () => {
    expect(avisoDeLlegadaTarde(atendida('10:25'), ctx([], hora('11:25')))).toBeNull()
    expect(avisoDeLlegadaTarde(atendida('10:02'), ctx([]))).toBeNull()
  })
})
