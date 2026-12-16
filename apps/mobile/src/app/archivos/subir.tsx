import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { SIN_PERMISO_CAMARA } from '@/componentes/archivos'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import {
  CampoFecha,
  ERROR_FECHA,
  FormularioModal,
  hoyEscrito,
  leerFecha,
} from '@/componentes/formulario'
import { CameraIcon, ImagesIcon } from '@/componentes/iconos'
import { Segmentado } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { archivoSubido, consultaArchivos, consultaFicha } from '@/lib/consultas'
import { contenidoDe, elegirImagen, type ImagenElegida, type Origen } from '@/lib/imagenes'
import { colores, fuentes, MARGEN, radios, tipografia } from '@/tema'

const TIPOS = [
  { valor: 'radiografia', texto: 'Radiografía' },
  { valor: 'foto', texto: 'Foto' },
] as const
type Tipo = (typeof TIPOS)[number]['valor']

/**
 * Subir una radiografía o una foto (0027) desde la cámara o la galería. Se
 * achica antes de subirla (0043).
 */
export default function SubirArchivo() {
  const { paciente } = useLocalSearchParams<{ paciente: string }>()
  const archivos = useQuery(consultaArchivos(paciente))
  const ficha = useQuery(consultaFicha(paciente))
  const datos = archivos.data

  if (!datos || !datos.permiteArchivos) {
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: 'Subir archivo' }} />
        {archivos.isPending ? (
          <Esqueleto alto={160} />
        ) : (
          <MensajeError>
            {archivos.isError
              ? 'No pudimos leer los archivos. Revisa tu conexión.'
              : 'En la demo no se suben archivos.'}
          </MensajeError>
        )}
      </View>
    )
  }
  return (
    <Formulario
      pacienteId={paciente}
      paciente={ficha.data?.nombre ?? 'Subir archivo'}
      organizacionId={datos.organizacionId}
    />
  )
}

function Formulario({
  pacienteId,
  paciente,
  organizacionId,
}: {
  pacienteId: string
  paciente: string
  organizacionId: string
}) {
  // El id lo genera el celular (0003): si se reintenta, no se sube dos veces.
  const [id] = useState(() => randomUUID())
  const [imagen, setImagen] = useState<ImagenElegida | null>(null)
  const [tipo, setTipo] = useState<Tipo>('radiografia')
  const [fecha, setFecha] = useState(hoyEscrito)
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [eligiendo, setEligiendo] = useState<Origen | null>(null)
  const [pendiente, setPendiente] = useState(false)

  async function elegir(origen: Origen) {
    setError(null)
    setEligiendo(origen)
    try {
      const eleccion = await elegirImagen(origen)
      if (eleccion.tipo === 'imagen') setImagen(eleccion.imagen)
      if (eleccion.tipo === 'sin-permiso') setError(SIN_PERMISO_CAMARA)
    } catch (e) {
      console.error('[subir]', e)
      setError('No pudimos leer la foto. Inténtalo de nuevo.')
    } finally {
      setEligiendo(null)
    }
  }

  async function subir() {
    if (!imagen) {
      setError('Saca la foto o elígela de la galería.')
      return
    }
    const dia = leerFecha(fecha)
    if (!dia) {
      setError(ERROR_FECHA)
      return
    }
    setError(null)
    setPendiente(true)
    try {
      const resultado = await archivoSubido(
        await contenidoDe(imagen),
        { id, pacienteId, tipo, nota, fecha: dia },
        organizacionId,
      )
      if (resultado.ok) router.back()
      else setError(resultado.error)
    } catch (e) {
      console.error('[subir]', e)
      setError('No pudimos leer la foto. Inténtalo de nuevo.')
    } finally {
      setPendiente(false)
    }
  }

  return (
    <FormularioModal
      titulo="Subir archivo"
      encabezado={paciente}
      descripcion="Las fotos se achican antes de subirlas, para que suban rápido y ocupen poco."
      error={error}
      boton="Subir"
      textoPendiente="Subiendo…"
      pendiente={pendiente}
      onGuardar={() => void subir()}
    >
      {imagen && (
        <Image
          source={{ uri: imagen.uri }}
          accessibilityLabel="Vista previa de la foto elegida"
          resizeMode="contain"
          style={[estilos.vista, { aspectRatio: imagen.ancho / imagen.alto }]}
        />
      )}
      <View style={estilos.fila}>
        <View style={{ flex: 1 }}>
          <Boton
            variante="secundario"
            cargando={eligiendo === 'camara'}
            deshabilitado={eligiendo !== null || pendiente}
            onPress={() => void elegir('camara')}
            icono={(color) => <CameraIcon color={color} size={20} weight="bold" />}
          >
            {imagen ? 'Otra foto' : 'Sacar foto'}
          </Boton>
        </View>
        <View style={{ flex: 1 }}>
          <Boton
            variante="secundario"
            cargando={eligiendo === 'galeria'}
            deshabilitado={eligiendo !== null || pendiente}
            onPress={() => void elegir('galeria')}
            icono={(color) => <ImagesIcon color={color} size={20} weight="bold" />}
          >
            Galería
          </Boton>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={estilos.etiqueta}>Es una</Text>
        <Segmentado etiqueta="Es una" opciones={[...TIPOS]} valor={tipo} onCambiar={setTipo} />
      </View>
      <CampoFecha
        valor={fecha}
        onCambiar={(valor) => {
          setError(null)
          setFecha(valor)
        }}
      />
      <Campo
        etiqueta="Nota (opcional)"
        placeholder="Por ejemplo: panorámica"
        autoCapitalize="sentences"
        maxLength={200}
        value={nota}
        onChangeText={setNota}
      />
    </FormularioModal>
  )
}

const estilos = StyleSheet.create({
  etiqueta: { ...tipografia.chico, fontFamily: fuentes.medio },
  fila: { flexDirection: 'row', gap: 8 },
  vista: {
    width: '100%',
    maxHeight: 360,
    alignSelf: 'center',
    borderRadius: radios.tarjeta,
    backgroundColor: colores.muted,
  },
})
