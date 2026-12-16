import { medidasAchicadas, type MimeArchivo } from '@dental/core'
import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

/**
 * Fotos para subir desde el celular (0043): de la cámara o de la galería,
 * achicadas a 2000 px de lado mayor y en JPEG, como en la web (0027).
 */

export type Origen = 'camara' | 'galeria'

export interface ImagenElegida {
  /** Archivo ya achicado, en el caché de la app. */
  uri: string
  ancho: number
  alto: number
}

export type Eleccion =
  { tipo: 'imagen'; imagen: ImagenElegida } | { tipo: 'cancelada' } | { tipo: 'sin-permiso' }

export async function elegirImagen(origen: Origen): Promise<Eleccion> {
  if (origen === 'camara') {
    const permiso = await ImagePicker.requestCameraPermissionsAsync()
    if (!permiso.granted) return { tipo: 'sin-permiso' }
  }
  // La galería usa el selector de fotos de Android: no pide permiso.
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 1 }
  const resultado =
    origen === 'camara'
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync(opciones)
  const elegida = resultado.canceled ? undefined : resultado.assets[0]
  if (!elegida) return { tipo: 'cancelada' }

  const { ancho, alto } = medidasAchicadas(elegida.width, elegida.height)
  const contexto = ImageManipulator.manipulate(elegida.uri)
  if (ancho !== elegida.width) contexto.resize({ width: ancho, height: alto })
  const imagen = await contexto.renderAsync()
  const guardada = await imagen.saveAsync({ compress: 0.85, format: SaveFormat.JPEG })
  return {
    tipo: 'imagen',
    imagen: { uri: guardada.uri, ancho: guardada.width, alto: guardada.height },
  }
}

/** Los bytes de la imagen elegida, para subirlos a Storage. */
export async function contenidoDe(
  imagen: ImagenElegida,
): Promise<{ contenido: ArrayBuffer; mime: MimeArchivo }> {
  return { contenido: await new File(imagen.uri).arrayBuffer(), mime: 'image/jpeg' }
}
