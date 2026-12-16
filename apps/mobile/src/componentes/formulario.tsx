import {
  esFechaValida,
  fechaEnZona,
  formatearMonto,
  parsearMonto,
  ZONA_LA_PAZ,
  type Fecha,
} from '@dental/core'
import { Stack } from 'expo-router'
import { useHeaderHeight } from 'expo-router/react-navigation'
import type { ReactNode } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import { MensajeError } from '@/componentes/varios'
import { fechaEscrita, fechaParaEscribir, fechaParaGuardar } from '@/lib/escritura'
import { colores, MARGEN, tipografia } from '@/tema'

/**
 * Pantalla de formulario en modal: título, campos con scroll y el botón fijo
 * abajo, que sube con el teclado (0039). La usan pagos y archivos (0043).
 */
export function FormularioModal({
  titulo,
  encabezado,
  descripcion,
  error,
  boton,
  textoPendiente = 'Guardando…',
  pendiente,
  onGuardar,
  children,
}: {
  /** El de la barra de arriba. */
  titulo: string
  /** El nombre grande: el paciente o el tratamiento. */
  encabezado: string
  descripcion?: string
  error: string | null
  boton: string
  textoPendiente?: string
  pendiente: boolean
  onGuardar: () => void
  children: ReactNode
}) {
  const margenes = useSafeAreaInsets()
  const altoEncabezado = useHeaderHeight()
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={altoEncabezado}
      style={{ flex: 1 }}
    >
      <Stack.Screen options={{ title: titulo }} />
      <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}>
          <Text
            accessibilityRole="header"
            style={[tipografia.tituloHoja, { color: colores.texto }]}
          >
            {encabezado}
          </Text>
          {descripcion && (
            <Text style={[estilos.secundario, { fontVariant: ['tabular-nums'] }]}>
              {descripcion}
            </Text>
          )}
        </View>
        {children}
      </ScrollView>
      <View style={[estilos.pie, { paddingBottom: Math.max(margenes.bottom, 12) }]}>
        {error && <MensajeError>{error}</MensajeError>}
        <Boton cargando={pendiente} deshabilitado={pendiente} onPress={onGuardar}>
          {pendiente ? textoPendiente : boton}
        </Boton>
      </View>
    </KeyboardAvoidingView>
  )
}

/** Un monto en bolivianos: teclado numérico con decimales y "Bs" delante. */
export function CampoMonto({
  etiqueta,
  valor,
  onCambiar,
  ayuda,
  invalido,
  autoFocus,
}: {
  etiqueta: string
  valor: string
  onCambiar: (valor: string) => void
  ayuda?: string
  invalido?: boolean
  autoFocus?: boolean
}) {
  return (
    <Campo
      etiqueta={etiqueta}
      prefijo="Bs"
      keyboardType="decimal-pad"
      value={valor}
      onChangeText={onCambiar}
      invalido={invalido ?? false}
      style={{ fontVariant: ['tabular-nums'] }}
      {...(ayuda ? { ayuda } : {})}
      {...(autoFocus ? { autoFocus } : {})}
    />
  )
}

/** La fecha del pago o del archivo, escrita como día/mes/año (0039). Hoy por defecto. */
export function CampoFecha({
  valor,
  onCambiar,
  invalido,
}: {
  valor: string
  onCambiar: (valor: string) => void
  invalido?: boolean
}) {
  return (
    <Campo
      etiqueta="Fecha"
      placeholder="dd/mm/aaaa"
      keyboardType="number-pad"
      maxLength={10}
      value={valor}
      onChangeText={(texto) => onCambiar(fechaEscrita(texto))}
      invalido={invalido ?? false}
      style={{ fontVariant: ['tabular-nums'] }}
    />
  )
}

/** Hoy en La Paz, como se escribe en el campo de fecha. */
export const hoyEscrito = () => fechaParaEscribir(fechaEnZona(new Date(), ZONA_LA_PAZ))

/** La fecha escrita, lista para guardar; null si no es una fecha completa y válida. */
export function leerFecha(escrita: string): Fecha | null {
  const fecha = fechaParaGuardar(escrita)
  return esFechaValida(fecha) ? fecha : null
}

export const ERROR_FECHA = 'Revisa la fecha: día, mes y año, por ejemplo 15/03/2026.'

/** "400" para el campo, sin el "Bs" (va como prefijo). */
export const textoDeMonto = (centavos: number | null) =>
  centavos === null ? '' : formatearMonto(centavos).replace('Bs ', '')

/** null si está vacío; NaN si está mal escrito. */
export const leerMonto = (texto: string) =>
  texto.trim() ? (parsearMonto(texto) ?? Number.NaN) : null

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 20, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  pie: {
    gap: 8,
    paddingHorizontal: MARGEN,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
  },
})
