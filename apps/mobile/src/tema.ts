import type { ColorLugar, EstadoCita } from '@dental/core'

/**
 * Los tokens de docs/diseno.md para la app Android. Son los mismos valores que
 * apps/web/src/globals.css: tema.test.ts comprueba que no se separen. No se
 * escriben colores sueltos fuera de aquí.
 */
export const colores = {
  fondo: '#f7f6f3',
  superficie: '#ffffff',
  borde: '#eaeaea',
  bordeCampo: '#dcdcd8',
  texto: '#2f3437',
  textoSecundario: '#6f6e69',
  muted: '#efefed',
  accion: '#111111',
  accionHover: '#333333',
  sobreAccion: '#ffffff',
  peligro: '#9f2f2d',
  peligroFondo: '#fdebec',
  aviso: '#956400',
  avisoFondo: '#fbf3db',
  /** Odontograma (0020): rojo lo que hay que tratar, azul lo hecho o en buen estado. */
  odontogramaRojo: '#c4261d',
  odontogramaAzul: '#1d5fc4',
} as const

/** Fondo pálido y texto/borde de cada color de lugar. */
export const lugares: Record<ColorLugar, { fondo: string; texto: string }> = {
  azul: { fondo: '#e1f3fe', texto: '#1f6c9f' },
  verde: { fondo: '#edf3ec', texto: '#346538' },
  amarillo: { fondo: '#fbf3db', texto: '#956400' },
  morado: { fondo: '#f1eaf8', texto: '#6940a5' },
  terracota: { fondo: '#faebdd', texto: '#9a4a12' },
  gris: { fondo: '#efefed', texto: '#55534e' },
}

/** `atendida` no lleva badge (se muestra la llegada) y `cancelada` se ve tachada. */
export const badges: Partial<Record<EstadoCita, { texto: string; fondo: string; color: string }>> =
  {
    agendada: { texto: 'Agendada', fondo: colores.superficie, color: colores.textoSecundario },
    confirmada: { texto: 'Confirmada', fondo: lugares.verde.fondo, color: lugares.verde.texto },
    no_asistio: { texto: 'No asistió', fondo: colores.peligroFondo, color: colores.peligro },
    cancelada: { texto: 'Cancelada', fondo: colores.superficie, color: colores.textoSecundario },
  }

export const radios = { campo: 4, tarjeta: 8, hoja: 12, pill: 9999 } as const

/** Área mínima de toque (docs/diseno.md y WCAG 2.5.5). */
export const TOQUE_MINIMO = 44

/** Margen lateral en el celular. */
export const MARGEN = 16

/**
 * Las fuentes ya cargadas en src/app/_layout.tsx. En Android cada peso es
 * una familia aparte, así que no se usa fontWeight.
 */
export const fuentes = {
  texto: 'Geist_400Regular',
  medio: 'Geist_500Medium',
  semi: 'Geist_600SemiBold',
  titulo: 'Newsreader_400Regular',
} as const

export const tipografia = {
  /** `titulo-pagina`: 30 px, interlineado 1,1 y tracking -0,02em (0032). */
  tituloPagina: { fontFamily: fuentes.titulo, fontSize: 30, lineHeight: 33, letterSpacing: -0.6 },
  /** `titulo-hoja`: 24 px. */
  tituloHoja: { fontFamily: fuentes.titulo, fontSize: 24, lineHeight: 28, letterSpacing: -0.36 },
  texto: { fontFamily: fuentes.texto, fontSize: 16, lineHeight: 24, color: colores.texto },
  chico: { fontFamily: fuentes.texto, fontSize: 14, lineHeight: 20, color: colores.texto },
  /** Tamaño mínimo (14 px): badges y datos secundarios. */
  badge: { fontFamily: fuentes.medio, fontSize: 12, lineHeight: 16 },
} as const

/** Detrás de una hoja abierta: el mismo negro al 20 % de la web (`bg-black/20` en sheet.tsx). */
export const veloHoja = 'rgba(0, 0, 0, 0.2)'

/** Solo los diálogos y las hojas llevan sombra (docs/diseno.md). */
export const sombraHoja = {
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.06)',
} as const
