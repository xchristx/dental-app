import {
  enlaceRecibo,
  mensajeRecibo,
  nombreArchivoRecibo,
  pdfDelRecibo,
  type DatosRecibo,
} from '@dental/core'

export { enlaceRecibo } from '@dental/core'

// Recibo en PDF por WhatsApp (0028). El PDF lo arma @dental/core.

export async function generarPdfRecibo(d: DatosRecibo): Promise<Blob> {
  return new Blob([(await pdfDelRecibo(d)) as BlobPart], { type: 'application/pdf' })
}

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  // Un momento para que el navegador empiece la descarga.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function descargarRecibo(d: DatosRecibo) {
  descargar(await generarPdfRecibo(d), nombreArchivoRecibo(d.numero))
}

/**
 * Manda el recibo (0028). Con el menú de compartir del sistema (el celular),
 * va el PDF con el texto. Si no se puede compartir archivos, descarga el PDF y
 * abre WhatsApp con el texto para el número del paciente, para adjuntarlo. El
 * navegador puede bloquear esa ventana (no es un clic directo): la interfaz
 * muestra además el enlace.
 */
export async function enviarRecibo(
  d: DatosRecibo,
  telefono: string | null,
): Promise<'compartido' | 'descargado' | 'cancelado'> {
  const blob = await generarPdfRecibo(d)
  const archivo = new File([blob], nombreArchivoRecibo(d.numero), { type: 'application/pdf' })
  const mensaje = mensajeRecibo(d)

  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], text: mensaje })
      return 'compartido'
    } catch (error) {
      // Cerró el menú sin elegir: no es un error.
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelado'
    }
  }

  descargar(blob, archivo.name)
  window.open(enlaceRecibo(d, telefono), '_blank', 'noopener,noreferrer')
  return 'descargado'
}
