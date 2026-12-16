import { useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import { GoogleLogoIcon } from '@/componentes/iconos'
import { MensajeError } from '@/componentes/varios'
import { GOOGLE_HABILITADO, HAY_CUENTA, HAY_DEMO } from '@/lib/config'
import {
  entrarComoDemo,
  entrarConCorreo,
  entrarConGoogle,
  type ResultadoEntrar,
} from '@/lib/sesion'
import { colores, MARGEN, tipografia } from '@/tema'

/**
 * Entrar, en el mismo orden que la web: la demo, Google y el correo (0007).
 * La demo entra a datos inventados; Google y el correo, a la cuenta del
 * consultorio (0049). Al entrar, el layout cambia solo a la agenda.
 */
export default function Entrar() {
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<'demo' | 'google' | 'correo' | null>(null)

  async function entrar(
    forma: 'demo' | 'google' | 'correo',
    accion: () => Promise<ResultadoEntrar>,
  ) {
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

          {HAY_DEMO && (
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

          {HAY_CUENTA && (
            <View style={estilos.bloque}>
              {HAY_DEMO && <Text style={estilos.separador}>O entra con tu cuenta</Text>}
              {GOOGLE_HABILITADO && (
                <Boton
                  variante={HAY_DEMO ? 'secundario' : 'principal'}
                  cargando={pendiente === 'google'}
                  deshabilitado={pendiente !== null}
                  onPress={() => entrar('google', entrarConGoogle)}
                  icono={(color) => <GoogleLogoIcon color={color} size={20} weight="bold" />}
                >
                  Entrar con Google
                </Boton>
              )}
              {GOOGLE_HABILITADO && <Text style={estilos.separador}>O con tu correo</Text>}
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
                variante={HAY_DEMO || GOOGLE_HABILITADO ? 'secundario' : 'principal'}
                cargando={pendiente === 'correo'}
                deshabilitado={pendiente !== null}
                onPress={() => entrar('correo', () => entrarConCorreo(correo, contrasena))}
              >
                Entrar
              </Boton>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
})
