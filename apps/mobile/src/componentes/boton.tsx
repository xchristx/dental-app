import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colores, fuentes, radios, TOQUE_MINIMO } from '@/tema'

type Variante = 'principal' | 'secundario' | 'fantasma' | 'fantasmaPeligro' | 'peligro'

interface Props {
  children: string
  onPress: () => void
  variante?: Variante
  /** Un ícono de Phosphor, que recibe el color del texto. */
  icono?: (color: string) => ReactNode
  deshabilitado?: boolean
  cargando?: boolean
  /** Texto para el lector de pantalla, si el visible no alcanza. */
  etiqueta?: string
}

const estilosVariante: Record<Variante, { fondo: string; texto: string; borde?: string }> = {
  principal: { fondo: colores.accion, texto: colores.sobreAccion },
  secundario: { fondo: colores.superficie, texto: colores.texto, borde: colores.bordeCampo },
  fantasma: { fondo: 'transparent', texto: colores.texto },
  fantasmaPeligro: { fondo: 'transparent', texto: colores.peligro },
  peligro: { fondo: colores.peligroFondo, texto: colores.peligro },
}

/** Botón de docs/diseno.md: radio 4, sin sombra, 44 px de alto y scale(0.98) al tocar. */
export function Boton({
  children,
  onPress,
  variante = 'principal',
  icono,
  deshabilitado = false,
  cargando = false,
  etiqueta,
}: Props) {
  const estilo = estilosVariante[variante]
  const inactivo = deshabilitado || cargando
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? children}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.boton,
        {
          backgroundColor: estilo.fondo,
          borderColor: estilo.borde ?? 'transparent',
          opacity: inactivo ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={estilos.contenido}>
        {cargando ? <ActivityIndicator size="small" color={estilo.texto} /> : icono?.(estilo.texto)}
        <Text style={[estilos.texto, { color: estilo.texto }]}>{children}</Text>
      </View>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  boton: {
    minHeight: TOQUE_MINIMO,
    borderRadius: radios.campo,
    borderWidth: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  contenido: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  texto: { fontFamily: fuentes.medio, fontSize: 16, lineHeight: 24 },
})
