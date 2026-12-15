import type { ReactNode } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import { colores, radios, TOQUE_MINIMO } from '@/tema'

/** Botón cuadrado de 44 px con un ícono y su nombre para el lector de pantalla. */
export function BotonIcono({
  etiqueta,
  onPress,
  children,
  sinBorde = false,
}: {
  etiqueta: string
  onPress: () => void
  children: ReactNode
  sinBorde?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.boton,
        sinBorde && { borderColor: 'transparent', backgroundColor: 'transparent' },
        pressed && { backgroundColor: colores.muted },
      ]}
    >
      {children}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  boton: {
    width: TOQUE_MINIMO,
    height: TOQUE_MINIMO,
    borderRadius: radios.campo,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
