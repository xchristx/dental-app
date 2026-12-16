import { StyleSheet, Text, TextInput, View } from 'react-native'
import { colores, fuentes, radios, TOQUE_MINIMO, tipografia } from '@/tema'

type Props = {
  etiqueta: string
  /** Texto chico debajo del campo. */
  ayuda?: string
  invalido?: boolean
} & React.ComponentProps<typeof TextInput>

/** Campo de texto con su etiqueta visible arriba (docs/diseno.md: 44 px, radio 4). `ref` llega al TextInput. */
export function Campo({ etiqueta, ayuda, invalido = false, style, multiline, ...props }: Props) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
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
          style,
        ]}
        {...props}
      />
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
})
