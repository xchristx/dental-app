import { formatearHora } from '../fechas/fechas'
import { ocupaAgenda, type EstadoCita } from './estados'
import { calcularLlegada, formatearLlegada } from './llegada'
import { enlaceWhatsApp, mensajeRetraso } from './recordatorio'

/**
 * Qué pasa si un paciente llega tarde (0013): si se lo atiende el tiempo
 * completo, la cita termina después de lo acordado. Eso puede no molestar a
 * nadie (se puede extender la cita) o atrasar la siguiente.
 */

export interface CitaDelDia {
  id: string
  profesionalId: string
  lugarId: string
  inicio: Date
  fin: Date
  estado: EstadoCita
}

export type ImpactoLlegada =
  | { tipo: 'sin_impacto' }
  | { tipo: 'se_puede_extender'; finCompleto: Date; minutosExtra: number }
  | { tipo: 'atrasa_siguiente'; finCompleto: Date; siguienteId: string; minutosRetraso: number }

const MINUTO = 60_000

/** Hasta qué hora dura la cita si se atiende completa desde que llegó. */
export function finSiSeAtiendeCompleta(cita: {
  inicio: Date
  fin: Date
  finPrevisto: Date | null
  llegada: Date
}): Date {
  // Si ya se extendió, la duración acordada es la de antes de extenderla.
  const duracion = (cita.finPrevisto ?? cita.fin).getTime() - cita.inicio.getTime()
  return new Date(Math.max(cita.llegada.getTime(), cita.inicio.getTime()) + duracion)
}

export function impactoDeLlegada(
  cita: CitaDelDia & { llegada: Date | null; finPrevisto: Date | null },
  contexto: {
    /** Citas del día; la propia cita se ignora. */
    citas: CitaDelDia[]
    controlaSillon: (lugarId: string) => boolean
    margenTrasladoMin: number
  },
): ImpactoLlegada {
  if (cita.estado !== 'atendida' || !cita.llegada) return { tipo: 'sin_impacto' }
  // Dentro de la tolerancia cuenta como a tiempo: no se molesta con avisos.
  if (calcularLlegada(cita.inicio, cita.llegada).tipo !== 'tarde') return { tipo: 'sin_impacto' }

  const finCompleto = finSiSeAtiendeCompleta({ ...cita, llegada: cita.llegada })
  if (cita.fin >= finCompleto) return { tipo: 'sin_impacto' }

  const margen = contexto.margenTrasladoMin * MINUTO
  // Las citas que vienen después y que esta puede atrasar: las de la misma
  // profesional (en otro lugar, con su traslado) y las del mismo sillón.
  const atrasadas = contexto.citas
    .filter(
      (c) =>
        c.id !== cita.id &&
        ocupaAgenda(c.estado) &&
        c.inicio >= cita.fin &&
        (c.profesionalId === cita.profesionalId ||
          (c.lugarId === cita.lugarId && contexto.controlaSillon(c.lugarId))),
    )
    .map((c) => {
      const traslado =
        c.profesionalId === cita.profesionalId && c.lugarId !== cita.lugarId ? margen : 0
      return { cita: c, retraso: finCompleto.getTime() + traslado - c.inicio.getTime() }
    })
    .filter((a) => a.retraso > 0)
    .sort((a, b) => a.cita.inicio.getTime() - b.cita.inicio.getTime())

  const siguiente = atrasadas[0]
  if (siguiente) {
    return {
      tipo: 'atrasa_siguiente',
      finCompleto,
      siguienteId: siguiente.cita.id,
      minutosRetraso: Math.ceil(siguiente.retraso / MINUTO),
    }
  }
  return {
    tipo: 'se_puede_extender',
    finCompleto,
    minutosExtra: Math.round((finCompleto.getTime() - cita.fin.getTime()) / MINUTO),
  }
}

/** Lo que hace falta de las citas del día para escribir el aviso. */
export interface CitaParaAviso extends CitaDelDia {
  paciente: string | null
  profesional: string
  nota: string | null
  telefono: string | null
}

/** El aviso de llegada tarde del detalle de la cita, ya escrito (0013). */
export interface AvisoLlegadaTarde {
  /** "Llegó 25 min tarde". */
  llegada: string
  /** "Si la atiendes completa, terminas a las 11:25." */
  termina: string
  /** A quién atrasa, o que no atrasa a nadie. */
  siguiente: string
  /** Si se puede extender sin atrasar a nadie: el texto del botón. */
  extender: string | null
  /** El paciente que se atrasa, para avisarle por WhatsApp (enlace null si no tiene celular). */
  avisar: { nombre: string; enlace: string | null } | null
}

/**
 * El aviso que se muestra cuando el paciente llegó tarde y atenderlo completo
 * termina después de lo acordado. null si no hay nada que decidir: llegó a
 * tiempo, ya se extendió o ya pasó la hora en que terminaría.
 */
export function avisoDeLlegadaTarde(
  cita: CitaDelDia & { llegada: Date | null; finPrevisto: Date | null },
  contexto: {
    citas: CitaParaAviso[]
    controlaSillon: (lugarId: string) => boolean
    margenTrasladoMin: number
    ahora: Date
    zona: string
  },
): AvisoLlegadaTarde | null {
  const impacto = impactoDeLlegada(cita, contexto)
  if (impacto.tipo === 'sin_impacto' || !cita.llegada) return null
  if (contexto.ahora >= impacto.finCompleto) return null

  const termina = formatearHora(impacto.finCompleto, contexto.zona)
  const aviso: AvisoLlegadaTarde = {
    llegada: formatearLlegada(calcularLlegada(cita.inicio, cita.llegada)),
    termina: `Si la atiendes completa, terminas a las ${termina}.`,
    siguiente: 'Después no tienes otra cita que se atrase.',
    extender: impacto.tipo === 'se_puede_extender' ? `Extender hasta las ${termina}` : null,
    avisar: null,
  }
  if (impacto.tipo !== 'atrasa_siguiente') return aviso

  const siguiente = contexto.citas.find((c) => c.id === impacto.siguienteId)
  if (!siguiente) return aviso
  const hora = formatearHora(siguiente.inicio, contexto.zona)
  const minutos = `unos ${impacto.minutosRetraso} min tarde`
  const traslado =
    siguiente.profesionalId === cita.profesionalId && siguiente.lugarId !== cita.lugarId
      ? ', contando el traslado'
      : ''
  if (!siguiente.paciente) {
    aviso.siguiente = `Tu bloqueo «${siguiente.nota ?? 'Bloqueo'}» de las ${hora} empezaría ${minutos}${traslado}.`
    return aviso
  }
  const conQuien =
    siguiente.profesionalId !== cita.profesionalId ? ` con ${siguiente.profesional}` : ''
  aviso.siguiente = `La cita de ${siguiente.paciente}${conQuien} a las ${hora} empezaría ${minutos}${traslado}.`
  aviso.avisar = {
    nombre: siguiente.paciente.trim().split(/\s+/)[0] ?? siguiente.paciente,
    enlace: enlaceWhatsApp(
      siguiente.telefono,
      mensajeRetraso({
        paciente: siguiente.paciente,
        inicio: siguiente.inicio,
        minutos: impacto.minutosRetraso,
        zona: contexto.zona,
      }),
    ),
  }
  return aviso
}
