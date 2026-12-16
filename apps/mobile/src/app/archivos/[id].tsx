import { formatearTamano } from '@dental/core'
import { useQuery } from '@tanstack/react-query'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { tituloArchivo } from '@/componentes/archivos'
import { Boton } from '@/componentes/boton'
import { ArrowSquareOutIcon, FilePdfIcon } from '@/componentes/iconos'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { archivoAnulado, consultaArchivos } from '@/lib/consultas'
import { colores, MARGEN, radios, tipografia } from '@/tema'

/** Una radiografía, foto o comprobante en grande (0027). Se puede anular si se subió por error. */
export default function Visor() {
  const params = useLocalSearchParams<{ id: string; paciente: string }>()
  const archivos = useQuery(consultaArchivos(params.paciente))
  const archivo = archivos.data?.archivos.find((a) => a.id === params.id)
  const [anulando, setAnulando] = useState(false)
  const [pendiente, setPendiente] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!archivo) {
    return (
      <View style={estilos.contenido}>
        <Stack.Screen options={{ title: 'Archivo' }} />
        {archivos.isPending ? (
          <Esqueleto alto={320} />
        ) : (
          <MensajeError>
            {archivos.isError
              ? 'No pudimos leer el archivo. Revisa tu conexión.'
              : 'Este archivo ya no está: quizá se anuló.'}
          </MensajeError>
        )}
      </View>
    )
  }

  async function anular() {
    if (!archivo) return
    setPendiente(true)
    const resultado = await archivoAnulado(archivo.id)
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  const esPdf = archivo.mime === 'application/pdf'
  const url = archivo.url
  return (
    <ScrollView contentContainerStyle={estilos.contenido}>
      <Stack.Screen options={{ title: 'Archivo' }} />
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={[tipografia.tituloHoja, { color: colores.texto }]}>
          {tituloArchivo(archivo)}
        </Text>
        <Text style={estilos.secundario}>{archivo.nota ?? formatearTamano(archivo.bytes)}</Text>
      </View>

      {url && !esPdf ? (
        <Image
          source={{ uri: url }}
          accessibilityLabel={tituloArchivo(archivo)}
          resizeMode="contain"
          style={estilos.imagen}
        />
      ) : (
        <View style={[estilos.imagen, estilos.sinImagen]}>
          <FilePdfIcon color={colores.textoSecundario} size={48} weight="bold" />
        </View>
      )}
      {url && (
        <Boton
          variante="secundario"
          onPress={() => void Linking.openURL(url)}
          icono={(color) => <ArrowSquareOutIcon color={color} size={20} weight="bold" />}
        >
          {esPdf ? 'Abrir el PDF' : 'Abrir en tamaño original'}
        </Boton>
      )}

      {anulando ? (
        <View style={estilos.confirmar}>
          <Text style={[tipografia.chico, { color: colores.peligro }]}>
            ¿Anular este archivo? Úsalo solo si se subió por error.
          </Text>
          <View style={estilos.fila}>
            <View style={{ flex: 1 }}>
              <Boton
                variante="secundario"
                deshabilitado={pendiente}
                onPress={() => setAnulando(false)}
              >
                No
              </Boton>
            </View>
            <View style={{ flex: 1 }}>
              <Boton variante="peligro" cargando={pendiente} onPress={() => void anular()}>
                Sí, anular
              </Boton>
            </View>
          </View>
        </View>
      ) : (
        <View style={{ alignSelf: 'flex-start' }}>
          <Boton variante="fantasma" onPress={() => setAnulando(true)}>
            Anular
          </Boton>
        </View>
      )}
      {error && <MensajeError>{error}</MensajeError>}
    </ScrollView>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 16, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  imagen: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.muted,
  },
  sinImagen: { alignItems: 'center', justifyContent: 'center', aspectRatio: 2 },
  fila: { flexDirection: 'row', gap: 8 },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.peligroFondo,
  },
})
