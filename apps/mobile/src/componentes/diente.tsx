import {
  CARAS,
  esSuperior,
  nombreCara,
  type Cara,
  type RegistroOdontograma,
  type TipoCodigo,
} from '@dental/core'
import type { Codigo } from '@dental/datos'
import { useId } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Pattern,
  Polygon,
  Rect,
  Text as TextoSvg,
} from 'react-native-svg'
import { colores, fuentes, radios, TOQUE_MINIMO, tipografia } from '@/tema'

// Diagrama de cinco caras (0020), el mismo de la web: un cuadrado con el
// centro (oclusal o incisal) y cuatro trapecios alrededor. viewBox de 40 × 40.
const REGIONES = {
  arriba: '4,4 36,4 26,14 14,14',
  abajo: '4,36 36,36 26,26 14,26',
  izquierda: '4,4 14,14 14,26 4,36',
  derecha: '36,4 26,14 26,26 36,36',
  centro: '14,14 26,14 26,26 14,26',
} as const
type Region = keyof typeof REGIONES

/**
 * En qué parte del dibujo cae cada cara. Vestibular mira hacia afuera de la
 * boca (arriba en las superiores) y mesial hacia la línea media: a la derecha
 * en las piezas del lado derecho del paciente, que se dibujan a la izquierda.
 */
function regionDe(cara: Cara, pieza: number): Region {
  const superior = esSuperior(pieza)
  const ladoDerecho = [1, 4, 5, 8].includes(Math.floor(pieza / 10))
  switch (cara) {
    case 'O':
      return 'centro'
    case 'V':
      return superior ? 'arriba' : 'abajo'
    case 'L':
      return superior ? 'abajo' : 'arriba'
    case 'M':
      return ladoDerecho ? 'derecha' : 'izquierda'
    case 'D':
      return ladoDerecho ? 'izquierda' : 'derecha'
  }
}

const COLOR: Record<TipoCodigo, string> = {
  hallazgo: colores.odontogramaRojo,
  realizado: colores.odontogramaAzul,
}

/** Id de un patrón de rayas, único en la pantalla. */
const useIdRayas = () => `rayas-${useId().replace(/[^\w-]/g, '')}`

/**
 * Los hallazgos van con rayas, no solo en rojo: así no se distinguen solo por
 * el color (0021).
 */
function PatronRayas({ id }: { id: string }) {
  return (
    <Defs>
      <Pattern
        id={id}
        width={4}
        height={4}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <Rect width={4} height={4} fill={colores.odontogramaRojo} />
        <Line x1={0} y1={0} x2={0} y2={4} stroke={colores.superficie} strokeWidth={1.5} />
      </Pattern>
    </Defs>
  )
}

/** El dibujo de una pieza con sus registros. Es decorativo: el botón que lo contiene lo describe. */
export function Diente({
  pieza,
  registros,
  codigos,
  lado,
}: {
  pieza: number
  registros: RegistroOdontograma[]
  codigos: Map<string, Codigo>
  lado: number
}) {
  const rayas = useIdRayas()
  // Lo realizado debajo y los hallazgos encima: lo que hay que tratar se ve siempre.
  const ordenados = registros
    // Las notas solas no se dibujan.
    .map((r) => ({ r, c: r.codigoId ? codigos.get(r.codigoId) : undefined }))
    .filter((x): x is { r: RegistroOdontograma; c: Codigo } => x.c !== undefined)
    .sort((a, b) => (a.c.tipo === b.c.tipo ? 0 : a.c.tipo === 'realizado' ? -1 : 1))

  const pintadas = new Map<Region, TipoCodigo>()
  for (const { r, c } of ordenados) {
    if (c.simbolo !== 'superficie') continue
    for (const cara of r.caras ?? []) pintadas.set(regionDe(cara, pieza), c.tipo)
  }

  return (
    <Svg
      width={lado}
      height={lado}
      viewBox="0 0 40 40"
      importantForAccessibility="no-hide-descendants"
    >
      <PatronRayas id={rayas} />
      {(Object.keys(REGIONES) as Region[]).map((region) => {
        const tipo = pintadas.get(region)
        return (
          <Polygon
            key={region}
            points={REGIONES[region]}
            fill={
              tipo === 'hallazgo'
                ? `url(#${rayas})`
                : tipo === 'realizado'
                  ? colores.odontogramaAzul
                  : colores.superficie
            }
            stroke={colores.texto}
            strokeWidth={1}
            strokeLinejoin="round"
          />
        )
      })}
      {ordenados.map(({ r, c }) => {
        const trazo = COLOR[c.tipo]
        switch (c.simbolo) {
          case 'cruz':
            return (
              <G key={r.id} stroke={trazo} strokeWidth={3.5} strokeLinecap="round">
                <Line x1={3} y1={3} x2={37} y2={37} />
                <Line x1={37} y1={3} x2={3} y2={37} />
              </G>
            )
          case 'circulo':
            return (
              <Circle
                key={r.id}
                cx={20}
                cy={20}
                r={18}
                stroke={trazo}
                strokeWidth={2.5}
                fill="none"
              />
            )
          case 'linea_vertical':
            return (
              <Line
                key={r.id}
                x1={20}
                y1={0}
                x2={20}
                y2={40}
                stroke={trazo}
                strokeWidth={3.5}
                strokeLinecap="round"
              />
            )
          case 'linea_horizontal':
            return (
              <Line
                key={r.id}
                x1={0}
                y1={20}
                x2={40}
                y2={20}
                stroke={trazo}
                strokeWidth={3.5}
                strokeLinecap="round"
              />
            )
          default:
            return null
        }
      })}
    </Svg>
  )
}

/** Muestra de la leyenda: rayas rojas para lo que hay que tratar. */
export function MuestraRayas() {
  const rayas = useIdRayas()
  return (
    <Svg width={12} height={12} viewBox="0 0 12 12" importantForAccessibility="no-hide-descendants">
      <PatronRayas id={rayas} />
      <Rect width={12} height={12} rx={2} fill={`url(#${rayas})`} />
    </Svg>
  )
}

// Orden en que se leen las caras alrededor del diente.
const ORDEN_CARAS: Cara[] = ['V', 'M', 'O', 'D', 'L']

// Centro de cada región del dibujo, para la letra.
const CENTROS = {
  arriba: [20, 8.5],
  abajo: [20, 31.5],
  izquierda: [8.5, 20],
  derecha: [31.5, 20],
  centro: [20, 20],
} as const

/**
 * Elegir caras tocando un diente grande, como en la web. El dibujo es un atajo
 * para el dedo; los botones de abajo son los controles accesibles y muestran
 * el nombre de cada cara según la pieza.
 */
export function CarasGrandes({
  pieza,
  caras,
  tipo,
  onCambiar,
}: {
  pieza: number
  caras: Cara[]
  /** Color con que se pintan las caras elegidas. */
  tipo: TipoCodigo
  onCambiar: (caras: Cara[]) => void
}) {
  const alternar = (cara: Cara) =>
    onCambiar(
      caras.includes(cara)
        ? caras.filter((c) => c !== cara)
        : CARAS.filter((c) => c === cara || caras.includes(c)),
    )

  return (
    <View style={{ gap: 12 }}>
      <Text style={estilos.etiqueta}>Caras</Text>
      <View style={{ alignItems: 'center' }} importantForAccessibility="no-hide-descendants">
        <Svg width={176} height={176} viewBox="0 0 40 40">
          {ORDEN_CARAS.map((cara) => (
            <Polygon
              key={cara}
              points={REGIONES[regionDe(cara, pieza)]}
              onPress={() => alternar(cara)}
              fill={caras.includes(cara) ? COLOR[tipo] : colores.superficie}
              stroke={colores.texto}
              strokeWidth={0.6}
              strokeLinejoin="round"
            />
          ))}
          {/* La letra de cada cara, encima, sin capturar el toque. */}
          {ORDEN_CARAS.map((cara) => {
            const [x, y] = CENTROS[regionDe(cara, pieza)]
            return (
              <TextoSvg
                key={cara}
                x={x}
                y={y + 1.4}
                textAnchor="middle"
                fontSize={4}
                fontFamily={fuentes.medio}
                fill={caras.includes(cara) ? colores.sobreAccion : colores.textoSecundario}
                pointerEvents="none"
              >
                {nombreCara(cara, pieza).corta}
              </TextoSvg>
            )
          })}
        </Svg>
      </View>
      <View style={estilos.botones}>
        {ORDEN_CARAS.map((cara) => {
          const nombre = nombreCara(cara, pieza)
          const elegida = caras.includes(cara)
          return (
            <Pressable
              key={cara}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: elegida }}
              accessibilityLabel={nombre.larga}
              onPress={() => alternar(cara)}
              style={({ pressed }) => [
                estilos.cara,
                elegida ? estilos.elegida : pressed && { backgroundColor: colores.muted },
              ]}
            >
              <Text style={[estilos.corta, elegida && { color: colores.sobreAccion }]}>
                {nombre.corta}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[estilos.larga, elegida && { color: colores.sobreAccion }]}
              >
                {nombre.larga}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  etiqueta: { ...tipografia.chico, fontFamily: fuentes.medio },
  botones: { flexDirection: 'row', gap: 6 },
  cara: {
    flex: 1,
    minHeight: TOQUE_MINIMO + 8,
    paddingHorizontal: 2,
    borderRadius: radios.campo,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  elegida: { backgroundColor: colores.accion, borderColor: colores.accion },
  corta: { ...tipografia.chico, fontFamily: fuentes.medio },
  larga: { ...tipografia.badge, fontFamily: fuentes.texto, color: colores.textoSecundario },
})
