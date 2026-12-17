import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { SignOutIcon } from '@/componentes/iconos'
import { salir, useSesion } from '@/lib/sesion'
import { colores, fuentes, MARGEN, tipografia } from '@/tema'

/**
 * Ajustes en la app (0048, 0049). Como la web en el celular, «Salir» vive aquí y
 * no en la barra de arriba. Lugares, horarios, profesionales y el catálogo
 * del odontograma se cambian desde la web.
 */
export default function Ajustes() {
  const { sesion, ambiente } = useSesion()
  const [saliendo, setSaliendo] = useState(false)
  const correo = sesion?.user.email

  return (
    <ScrollView contentContainerStyle={estilos.contenido}>
      <View style={estilos.grupo}>
        <Text accessibilityRole="header" style={estilos.subtitulo}>
          Tu sesión
        </Text>
        {correo && (
          <Text style={estilos.secundario} numberOfLines={1} ellipsizeMode="middle">
            {correo}
          </Text>
        )}
        {ambiente === 'demo' && (
          <Text style={estilos.secundario}>
            Estás en la demo: los pacientes son inventados y los datos vuelven a empezar cada día.
          </Text>
        )}
        <Boton
          variante="secundario"
          cargando={saliendo}
          onPress={() => {
            setSaliendo(true)
            // Al cerrar la sesión, la app vuelve sola a «Entrar».
            void salir().finally(() => setSaliendo(false))
          }}
          icono={(color) => <SignOutIcon color={color} size={20} weight="bold" />}
        >
          Salir
        </Boton>
      </View>

      <View style={estilos.grupo}>
        <Text accessibilityRole="header" style={estilos.subtitulo}>
          Consultorios y catálogo
        </Text>
        <Text style={estilos.secundario}>
          Los lugares, los horarios de atención, las profesionales y los códigos del odontograma se
          cambian desde la versión web.
        </Text>
      </View>
    </ScrollView>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 24 },
  grupo: { gap: 8 },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
})
