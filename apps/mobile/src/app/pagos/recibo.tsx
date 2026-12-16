import { enlaceRecibo, filasDelRecibo, numeroDeRecibo } from '@dental/core'
import { datosDeRecibo } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArchivosLigados } from '@/componentes/archivos'
import { Boton } from '@/componentes/boton'
import { WhatsappLogoIcon } from '@/componentes/iconos'
import { CargandoPagos } from '@/componentes/pagos'
import { MensajeError } from '@/componentes/varios'
import { consultaPagos } from '@/lib/consultas'
import { compartirRecibo } from '@/lib/recibo'
import { colores, fuentes, MARGEN, radios, tipografia } from '@/tema'

/**
 * El recibo de un pago, listo para mandar por WhatsApp (0028). Se abre al
 * guardar un pago o desde el N.º de la planilla.
 */
export default function Recibo() {
  const params = useLocalSearchParams<{ paciente: string; movimiento: string }>()
  const pagos = useQuery(consultaPagos(params.paciente))
  const recibo = pagos.data ? datosDeRecibo(pagos.data, params.movimiento) : null
  const [pendiente, setPendiente] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const margenes = useSafeAreaInsets()

  if (!pagos.data || !recibo) {
    return (
      <CargandoPagos
        titulo="Recibo"
        error={pagos.isError || (pagos.data !== undefined && !recibo)}
      />
    )
  }

  async function enviar() {
    if (!recibo) return
    setError(null)
    setPendiente(true)
    try {
      await compartirRecibo(recibo)
    } catch (e) {
      console.error('[recibo]', e)
      setError('No pudimos armar el recibo. Inténtalo de nuevo.')
    } finally {
      setPendiente(false)
    }
  }

  const titulo = `Recibo ${numeroDeRecibo(recibo.numero)}`
  const telefono = pagos.data.paciente.telefono
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: titulo }} />
      <ScrollView contentContainerStyle={estilos.contenido}>
        <Text style={estilos.secundario}>
          Mándaselo por WhatsApp: reemplaza la firma de la planilla.
        </Text>
        <View accessible accessibilityLabel="Vista previa del recibo" style={estilos.recibo}>
          <View style={{ gap: 2 }}>
            <Text style={[tipografia.texto, { fontFamily: fuentes.medio }]}>
              {recibo.consultorio}
            </Text>
            <Text style={[estilos.secundario, estilos.cifras]}>{titulo}</Text>
          </View>
          <View style={{ gap: 6 }}>
            {filasDelRecibo(recibo).map(([etiqueta, valor]) => (
              <View key={etiqueta} style={estilos.fila}>
                <Text style={[estilos.secundario, { width: 112 }]}>{etiqueta}</Text>
                <Text style={[estilos.valor, estilos.cifras]}>{valor}</Text>
              </View>
            ))}
          </View>
          <Text style={[tipografia.chico, { fontSize: 12, color: colores.textoSecundario }]}>
            Este recibo no es una factura.
          </Text>
        </View>

        {/* En efectivo no hay comprobante (0029). */}
        {recibo.formaPago !== 'efectivo' && (
          <View style={{ gap: 8 }}>
            <Text accessibilityRole="header" style={estilos.subtitulo}>
              Comprobante del pago
            </Text>
            <ArchivosLigados
              pacienteId={params.paciente}
              movimientoId={params.movimiento}
              fecha={recibo.fecha}
              nombre={`del recibo ${numeroDeRecibo(recibo.numero)}`}
            />
          </View>
        )}

        <Text style={estilos.secundario}>
          Con «Enviar el PDF» se abre el menú de compartir: elige WhatsApp y su chat. El mensaje con
          el saldo va aparte, con «Escribirle».
        </Text>
      </ScrollView>

      <View style={[estilos.pie, { paddingBottom: Math.max(margenes.bottom, 12) }]}>
        {error && <MensajeError>{error}</MensajeError>}
        <Boton
          cargando={pendiente}
          onPress={() => void enviar()}
          icono={(color) => <WhatsappLogoIcon color={color} size={20} weight="bold" />}
        >
          {pendiente ? 'Armando el recibo…' : 'Enviar el PDF'}
        </Boton>
        <Boton
          variante="secundario"
          deshabilitado={pendiente}
          onPress={() => void Linking.openURL(enlaceRecibo(recibo, telefono))}
          icono={(color) => <WhatsappLogoIcon color={color} size={20} weight="bold" />}
        >
          Escribirle
        </Boton>
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 16, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.medio },
  cifras: { fontVariant: ['tabular-nums'] },
  recibo: {
    gap: 12,
    padding: 16,
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  fila: { flexDirection: 'row', gap: 12 },
  valor: { ...tipografia.chico, flex: 1, fontFamily: fuentes.medio, color: colores.texto },
  pie: {
    gap: 8,
    paddingHorizontal: MARGEN,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
  },
})
