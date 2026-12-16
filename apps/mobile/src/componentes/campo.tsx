import { StyleSheet, Text, TextInput, View } from 'react-native'
import { colores, fuentes, radios, TOQUE_MINIMO, tipografia } from '@/tema'

type Props = {
  etiqueta: string
  /** Texto chico debajo del campo. */
  ayuda?: string
  invalido?: boolean
  /** Texto fijo delante, dentro del campo ("Bs"). */
  prefijo?: string
} & React.ComponentProps<typeof TextInput>

/** Campo de texto con su etiqueta visible arriba (docs/diseno.md: 44 px, radio 4). `ref` llega al TextInput. */
export function Campo({
  etiqueta,
  ayuda,
  invalido = false,
  prefijo,
  style,
  multiline,
  ...props
}: Props) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <View>
        {prefijo && (
          <Text importantForAccessibility="no" style={estilos.prefijo}>
            {prefijo}
          </Text>
        )}
        <TextInput
          accessibilityLabel={etiqueta}
          accessibilityHint={ayuda}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={colores.textoSecundario}
          multiline={multiline}
          style={[
            estilos.campo,
            multiline && estilos.varias,
            invalido && { borderColor: colores.peligro },
            prefijo !== undefined && { paddingLeft: 40 },
            style,
          ]}
          {...props}
        />
      </View>
      {ayuda && <Text style={estilos.ayuda}>{ayuda}</Text>}
    </View>
  )
}

const estilos = StyleSheet.create({
  etiqueta: { ...tipografia.chico, fontFamily: fuentes.medio },
  campo: {
    ...tipografia.texto,
    minHeight: TOQUE_MINIMO,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: radios.campo,
    backgroundColor: colores.superficie,
    paddingHorizontal: 12,
  },
  varias: { minHeight: 72, paddingVertical: 10, textAlignVertical: 'top' },
  ayuda: { ...tipografia.chico, color: colores.textoSecundario },
  prefijo: {
    ...tipografia.texto,
    position: 'absolute',
    left: 12,
    top: 0,
    bottom: 0,
    zIndex: 1,
    pointerEvents: 'none',
    textAlignVertical: 'center',
    color: colores.textoSecundario,
  },
})
