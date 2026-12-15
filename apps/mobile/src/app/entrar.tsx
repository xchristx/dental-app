import { useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { MensajeError } from '@/componentes/varios'
import { ES_DEMO } from '@/lib/config'
import { entrarComoDemo, entrarConCorreo, type ResultadoEntrar } from '@/lib/sesion'
import { colores, fuentes, MARGEN, radios, TOQUE_MINIMO, tipografia } from '@/tema'

/**
 * Entrar: con la cuenta demo (en la demo) o con correo y contraseña (0007).
 * Al entrar, el layout cambia solo a la agenda.
 */
export default function Entrar() {
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<'demo' | 'correo' | null>(null)

  async function entrar(forma: 'demo' | 'correo', accion: () => Promise<ResultadoEntrar>) {
    setError(null)
    setPendiente(forma)
    const resultado = await accion()
    setPendiente(null)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <SafeAreaView style={estilos.pantalla}>
      <KeyboardAvoidingView behavior="height" style={estilos.pantalla}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.encabezado}>
            <Text accessibilityRole="header" style={estilos.marca}>
              Sifel
            </Text>
            <Text style={estilos.lema}>
              Tu agenda en todos los consultorios, con recordatorios por WhatsApp.
            </Text>
          </View>

          {ES_DEMO && (
            <View style={estilos.bloque}>
              <Boton
                cargando={pendiente === 'demo'}
                deshabilitado={pendiente !== null}
                onPress={() => entrar('demo', entrarComoDemo)}
              >
                Entrar como demo
              </Boton>
              <Text style={estilos.nota}>
                Con pacientes inventados. Los datos vuelven a empezar cada día.
              </Text>
            </View>
          )}

          <View style={estilos.bloque}>
            {ES_DEMO && <Text style={estilos.separador}>O entra con tu cuenta</Text>}
            <Campo
              etiqueta="Correo"
              value={correo}
              onChangeText={setCorreo}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <Campo
              etiqueta="Contraseña"
              value={contrasena}
              onChangeText={setContrasena}
              autoComplete="current-password"
              secureTextEntry
              textContentType="password"
              onSubmitEditing={() => entrar('correo', () => entrarConCorreo(correo, contrasena))}
            />
            {error && <MensajeError>{error}</MensajeError>}
            <Boton
              variante={ES_DEMO ? 'secundario' : 'principal'}
              cargando={pendiente === 'correo'}
              deshabilitado={pendiente !== null}
              onPress={() => entrar('correo', () => entrarConCorreo(correo, contrasena))}
            >
              Entrar
            </Boton>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function Campo({
  etiqueta,
  ...props
}: { etiqueta: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={[tipografia.chico, { fontFamily: fuentes.medio }]}>{etiqueta}</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={colores.textoSecundario}
        style={estilos.campo}
        {...props}
      />
    </View>
  )
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { flexGrow: 1, justifyContent: 'center', padding: MARGEN, gap: 32 },
  encabezado: { gap: 8 },
  marca: { ...tipografia.tituloPagina, fontSize: 40, lineHeight: 44, color: colores.texto },
  lema: { ...tipografia.texto, color: colores.textoSecundario },
  bloque: { gap: 12 },
  nota: { ...tipografia.chico, color: colores.textoSecundario },
  separador: { ...tipografia.chico, color: colores.textoSecundario },
  campo: {
    ...tipografia.texto,
    minHeight: TOQUE_MINIMO,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: radios.campo,
    backgroundColor: colores.superficie,
    paddingHorizontal: 12,
  },
})
