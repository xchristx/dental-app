import { describe, expect, it } from 'vitest'
import { enlaceRecibo, pdfDelRecibo } from './recibo-pdf'
import type { DatosRecibo } from './recibo'

const recibo: DatosRecibo = {
  consultorio: 'Consultorio de demostración',
  numero: 6,
  fecha: '2026-12-15',
  paciente: 'Lucía Fernández',
  montoCentavos: 40_000,
  formaPago: 'qr',
  concepto: 'Ortodoncia',
  saldoAnteriorCentavos: 550_000,
  saldoActualCentavos: 510_000,
  profesional: 'Dra. Laura Méndez',
}

describe('recibo en PDF', () => {
  // Cargar pdf-lib la primera vez puede tardar más que los 5 s de vitest en CI.
  it('genera un PDF', { timeout: 30_000 }, async () => {
    const bytes = await pdfDelRecibo(recibo)
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-')
    expect(bytes.length).toBeGreaterThan(1000)
  })

  it('el enlace va al número del paciente, o sin número si no tiene', () => {
    expect(enlaceRecibo(recibo, '71234567')).toMatch(/^https:\/\/wa\.me\/59171234567\?text=/)
    expect(enlaceRecibo(recibo, null)).toMatch(/^https:\/\/wa\.me\/\?text=Hola%2C%20Luc/)
  })
})
