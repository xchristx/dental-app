import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { CheckIcon } from '@/componentes/iconos'
import { colores, fuentes, radios, TOQUE_MINIMO, tipografia } from '@/tema'

/**
 * Una opción que se elige con un toque: horas libres, lugar, duración, tipo.
 * En el celular es más rápido que una lista desplegable (0039).
 */
export function Chip({
  children,
  elegida,
  onPress,
  etiqueta,
  numeros = false,
}: {
  children: string
  elegida: boolean
  onPress: () => void
  /** Texto para el lector de pantalla, si el visible no alcanza ("10:00 en el Consultorio"). */
  etiqueta?: string
  /** Cifras del mismo ancho, para las horas. */
  numeros?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida }}
      accessibilityLabel={etiqueta ?? children}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.chip,
        elegida ? estilos.elegida : pressed && { backgroundColor: colores.muted },
      ]}
    >
      <Text
        style={[
          estilos.texto,
          numeros && { fontVariant: ['tabular-nums'] },
          elegida && { color: colores.sobreAccion },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  )
}

/** Un grupo de opciones con su título; se elige una sola. */
export function GrupoOpciones({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={titulo} style={estilos.fila}>
        {children}
      </View>
    </View>
  )
}

/** Dos o tres opciones excluyentes en una barra ("Cita con paciente" / "Bloqueo"). */
export function Segmentado<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
}: {
  opciones: { valor: T; texto: string }[]
  valor: T
  onCambiar: (valor: T) => void
  etiqueta: string
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta} style={estilos.segmentado}>
      {opciones.map((o) => {
        const elegida = o.valor === valor
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityState={{ checked: elegida }}
            onPress={() => onCambiar(o.valor)}
            hitSlop={4}
            style={[estilos.segmento, elegida && { backgroundColor: colores.superficie }]}
          >
            <Text
              style={[estilos.texto, { color: elegida ? colores.texto : colores.textoSecundario }]}
            >
              {o.texto}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Una casilla que se marca o desmarca ("Sin alergias conocidas"). Toda la fila se puede tocar. */
export function Casilla({
  children,
  marcada,
  onCambiar,
}: {
  children: string
  marcada: boolean
  onCambiar: (marcada: boolean) => void
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      onPress={() => onCambiar(!marcada)}
      style={estilos.casilla}
    >
      <View style={[estilos.cuadro, marcada && estilos.elegida]}>
        {marcada && <CheckIcon color={colores.sobreAccion} size={16} weight="bold" />}
      </View>
      <Text style={tipografia.texto}>{children}</Text>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  casilla: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOQUE_MINIMO },
  cuadro: {
    width: 22,
    height: 22,
    borderRadius: radios.campo,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { ...tipografia.chico, fontFamily: fuentes.medio },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: TOQUE_MINIMO,
    minWidth: TOQUE_MINIMO,
    paddingHorizontal: 12,
    borderRadius: radios.campo,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  elegida: { backgroundColor: colores.accion, borderColor: colores.accion },
  texto: { ...tipografia.chico, fontFamily: fuentes.medio },
  segmentado: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radios.campo,
    backgroundColor: colores.muted,
  },
  segmento: {
    flex: 1,
    minHeight: 36,
    borderRadius: radios.campo,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
