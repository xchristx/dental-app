import { iniciales } from '@dental/core'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colores, fuentes, radios, tipografia } from '@/tema'

/** Cuadrado con las iniciales del paciente (0032). Decorativo: el nombre va al lado. */
export function Monograma({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
  const lado = grande ? 64 : 40
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.monograma, { width: lado, height: lado }]}
    >
      <Text
        style={
          grande ? [tipografia.tituloHoja, { color: colores.texto }] : [estilos.inicialesChicas]
        }
      >
        {iniciales(nombre)}
      </Text>
    </View>
  )
}

/** Mensaje de error de una acción, en el color de peligro. Se anuncia al aparecer. */
export function MensajeError({ children }: { children: ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" style={estilos.error}>
      <Text style={[tipografia.chico, { color: colores.peligro }]}>{children}</Text>
    </View>
  )
}

/** Forma gris fija mientras carga, sin animación (docs/diseno.md). */
export function Esqueleto({ alto }: { alto: number }) {
  return <View style={[estilos.esqueleto, { height: alto }]} />
}

const estilos = StyleSheet.create({
  monograma: {
    backgroundColor: colores.muted,
    borderRadius: radios.tarjeta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inicialesChicas: { fontFamily: fuentes.medio, fontSize: 14, color: colores.texto },
  error: { backgroundColor: colores.peligroFondo, borderRadius: radios.tarjeta, padding: 12 },
  esqueleto: { backgroundColor: colores.muted, borderRadius: radios.tarjeta },
})
