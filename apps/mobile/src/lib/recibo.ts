import { nombreArchivoRecibo, numeroDeRecibo, pdfDelRecibo, type DatosRecibo } from '@dental/core'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'

/**
 * Arma el PDF del recibo (0028) y abre el menú de compartir de Android, para
 * mandarlo por WhatsApp. El archivo queda en el caché: Android lo borra solo.
 */
export async function compartirRecibo(d: DatosRecibo) {
  const bytes = await pdfDelRecibo(d)
  const archivo = new File(Paths.cache, nombreArchivoRecibo(d.numero))
  archivo.create({ overwrite: true })
  await archivo.write(bytes)
  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Enviar el recibo ${numeroDeRecibo(d.numero)}`,
  })
}
