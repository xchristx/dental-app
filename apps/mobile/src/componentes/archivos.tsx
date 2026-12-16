import { formatearFechaNumerica, NOMBRE_TIPO_ARCHIVO } from '@dental/core'
import type { Archivo } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { CameraIcon, FilePdfIcon, ImagesIcon, UploadSimpleIcon } from '@/componentes/iconos'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { archivoSubido, consultaArchivos } from '@/lib/consultas'
import { contenidoDe, elegirImagen, type Origen } from '@/lib/imagenes'
import { colores, fuentes, radios, tipografia } from '@/tema'

/** "Radiografía del 03/03/2026", o "Radiografía de la pieza 36 del 03/03/2026" si es de una Rx. */
export const tituloArchivo = (a: Archivo) =>
  `${NOMBRE_TIPO_ARCHIVO[a.tipo]}${a.pieza ? ` de la pieza ${a.pieza}` : ''} del ${formatearFechaNumerica(a.fecha)}`

export const SIN_PERMISO_CAMARA =
  'La app no tiene permiso para usar la cámara. Actívalo en los ajustes de Android, o elige la foto de la galería.'

const abrirVisor = (a: Archivo, pacienteId: string) =>
  router.push({ pathname: '/archivos/[id]', params: { id: a.id, paciente: pacienteId } })

/**
 * Radiografías y fotos del paciente (0027), de la más nueva a la más vieja.
 * Los comprobantes se ven en el recibo de su pago (0029).
 */
export function SeccionArchivos({ pacienteId }: { pacienteId: string }) {
  const archivos = useQuery(consultaArchivos(pacienteId))
  const datos = archivos.data
  const lista = datos?.archivos.filter((a) => a.tipo !== 'comprobante') ?? []

  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Radiografías y fotos
      </Text>
      {archivos.isError ? (
        <MensajeError>No pudimos leer los archivos. Revisa tu conexión.</MensajeError>
      ) : !datos ? (
        <Esqueleto alto={110} />
      ) : (
        <>
          {!datos.permiteArchivos && (
            <View style={estilos.demo}>
              <Text style={tipografia.chico}>
                En la demo no se suben archivos: es pública y nadie debería subir fotos de pacientes
                reales.
              </Text>
            </View>
          )}
          {lista.length === 0 ? (
            datos.permiteArchivos && (
              <Text style={estilos.secundario}>
                Sin archivos. Sube las radiografías y fotos, también las que te mandan por WhatsApp.
              </Text>
            )
          ) : (
            <View style={estilos.grilla}>
              {lista.map((a) => (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${tituloArchivo(a)}${a.nota ? `: ${a.nota}` : ''}`}
                  onPress={() => abrirVisor(a, pacienteId)}
                  style={({ pressed }) => [estilos.celda, pressed && { opacity: 0.8 }]}
                >
                  <Miniatura archivo={a} />
                  <View style={estilos.pieCelda}>
                    <Text style={[estilos.chico, { fontFamily: fuentes.medio }]}>
                      {a.pieza ? `Rx · pieza ${a.pieza}` : NOMBRE_TIPO_ARCHIVO[a.tipo]}
                    </Text>
                    <Text
                      style={[estilos.chico, estilos.cifras, { color: colores.textoSecundario }]}
                    >
                      {formatearFechaNumerica(a.fecha)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
          {datos.permiteArchivos && (
            <Boton
              variante="secundario"
              onPress={() =>
                router.push({ pathname: '/archivos/subir', params: { paciente: pacienteId } })
              }
              icono={(color) => <UploadSimpleIcon color={color} size={20} weight="bold" />}
            >
              Subir radiografía o foto
            </Boton>
          )}
        </>
      )}
    </View>
  )
}

/** La imagen en chico, o el ícono de PDF. */
function Miniatura({ archivo: a, lado }: { archivo: Archivo; lado?: number }) {
  const medida = lado ? { width: lado, height: lado } : { width: '100%' as const, aspectRatio: 1 }
  if (a.mime === 'application/pdf' || !a.url) {
    return (
      <View style={[estilos.sinImagen, medida]}>
        <FilePdfIcon color={colores.textoSecundario} size={28} weight="bold" />
      </View>
    )
  }
  return <Image source={{ uri: a.url }} style={[estilos.imagen, medida]} resizeMode="cover" />
}

/** Las imágenes de una Rx del odontograma (0023) o el comprobante de un pago (0029). */
type Ligado = { movimientoId: string; rxId?: never } | { rxId: string; movimientoId?: never }

/**
 * El comprobante de un pago con QR o transferencia (0029), o las imágenes de
 * una Rx (0045): lo ya adjuntado y los botones para sacarle una foto o
 * elegirla de la galería. Se sube con la fecha del pago o de la Rx, sin
 * formulario.
 */
export function ArchivosLigados({
  pacienteId,
  fecha,
  nombre,
  ...ligado
}: Ligado & {
  pacienteId: string
  fecha: string
  /** "del recibo N.º 0006" o "de la Rx del 03/03/2026": completa los textos para el lector de pantalla. */
  nombre: string
}) {
  const esRx = ligado.rxId !== undefined
  const queEs = esRx ? 'la radiografía' : 'el comprobante'
  const archivos = useQuery(consultaArchivos(pacienteId))
  const [estado, setEstado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<Origen | null>(null)
  const datos = archivos.data
  if (!datos) return archivos.isError ? null : <Esqueleto alto={80} />

  const propios = datos.archivos.filter((a) =>
    esRx ? a.rxId === ligado.rxId : a.movimientoId === ligado.movimientoId,
  )

  async function adjuntar(origen: Origen) {
    if (!datos) return
    setError(null)
    setEstado(null)
    setPendiente(origen)
    try {
      const eleccion = await elegirImagen(origen)
      if (eleccion.tipo === 'sin-permiso') setError(SIN_PERMISO_CAMARA)
      if (eleccion.tipo !== 'imagen') return
      setEstado('Subiendo…')
      const resultado = await archivoSubido(
        await contenidoDe(eleccion.imagen),
        {
          id: randomUUID(),
          pacienteId,
          tipo: esRx ? 'radiografia' : 'comprobante',
          nota: null,
          fecha,
          rxId: ligado.rxId ?? null,
          movimientoId: ligado.movimientoId ?? null,
        },
        datos.organizacionId,
      )
      if (resultado.ok) setEstado(`Listo: se adjuntó ${queEs}.`)
      else {
        setEstado(null)
        setError(resultado.error)
      }
    } catch (e) {
      console.error('[comprobante]', e)
      setEstado(null)
      setError('No pudimos leer la foto. Inténtalo de nuevo.')
    } finally {
      setPendiente(null)
    }
  }

  if (!datos.permiteArchivos && propios.length === 0) {
    return (
      <Text style={estilos.secundario}>
        {esRx ? 'En la demo no se suben radiografías.' : 'En la demo no se adjuntan comprobantes.'}
      </Text>
    )
  }

  return (
    <View style={{ gap: 8 }}>
      {propios.length > 0 && (
        <View style={estilos.fila}>
          {propios.map((a, i) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver ${esRx ? 'la imagen' : 'el comprobante'}${propios.length > 1 ? ` ${i + 1}` : ''} ${nombre}`}
              onPress={() => abrirVisor(a, pacienteId)}
              style={({ pressed }) => [estilos.ligado, pressed && { opacity: 0.8 }]}
            >
              <Miniatura archivo={a} lado={80} />
            </Pressable>
          ))}
        </View>
      )}
      {datos.permiteArchivos && (
        <View style={estilos.fila}>
          <View style={{ flex: 1 }}>
            <Boton
              variante="secundario"
              etiqueta={`Sacar una foto ${esRx ? 'de la radiografía' : 'del comprobante'} ${nombre}`}
              cargando={pendiente === 'camara'}
              deshabilitado={pendiente !== null}
              onPress={() => void adjuntar('camara')}
              icono={(color) => <CameraIcon color={color} size={20} weight="bold" />}
            >
              Sacar foto
            </Boton>
          </View>
          <View style={{ flex: 1 }}>
            <Boton
              variante="secundario"
              etiqueta={`Elegir ${queEs} ${nombre} de la galería`}
              cargando={pendiente === 'galeria'}
              deshabilitado={pendiente !== null}
              onPress={() => void adjuntar('galeria')}
              icono={(color) => <ImagesIcon color={color} size={20} weight="bold" />}
            >
              Galería
            </Boton>
          </View>
        </View>
      )}
      {estado && (
        <Text accessibilityLiveRegion="polite" style={tipografia.chico}>
          {estado}
        </Text>
      )}
      {error && <MensajeError>{error}</MensajeError>}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: colores.borde },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  chico: { ...tipografia.chico, fontSize: 12, lineHeight: 16 },
  cifras: { fontVariant: ['tabular-nums'] },
  demo: { padding: 12, borderRadius: radios.tarjeta, backgroundColor: colores.muted },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  celda: {
    width: '31%',
    overflow: 'hidden',
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  pieCelda: { paddingHorizontal: 8, paddingVertical: 6 },
  imagen: { backgroundColor: colores.muted },
  sinImagen: { alignItems: 'center', justifyContent: 'center', backgroundColor: colores.muted },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ligado: {
    overflow: 'hidden',
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
  },
})
