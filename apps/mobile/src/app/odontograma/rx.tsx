import { describirPieza } from '@dental/core'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Campo } from '@/componentes/campo'
import {
  CampoFecha,
  ERROR_FECHA,
  FormularioModal,
  hoyEscrito,
  leerFecha,
} from '@/componentes/formulario'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaOdontograma, rxAgregada } from '@/lib/consultas'
import { MARGEN } from '@/tema'

/**
 * Registrar que se tomó una radiografía de una pieza (0023). Las imágenes se
 * suben después, desde la Rx en la pieza.
 */
export default function NuevaRx() {
  const params = useLocalSearchParams<{ paciente: string; pieza: string }>()
  const odontograma = useQuery(consultaOdontograma(params.paciente))

  if (!odontograma.data) {
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: 'Rx' }} />
        {odontograma.isPending ? (
          <Esqueleto alto={160} />
        ) : (
          <MensajeError>No pudimos leer el odontograma. Revisa tu conexión.</MensajeError>
        )}
      </View>
    )
  }
  return (
    <Formulario
      pacienteId={params.paciente}
      pieza={Number(params.pieza)}
      organizacionId={odontograma.data.organizacionId}
    />
  )
}

function Formulario({
  pacienteId,
  pieza,
  organizacionId,
}: {
  pacienteId: string
  pieza: number
  organizacionId: string
}) {
  // El id lo genera el celular (0003): si se reintenta, no se guarda dos veces.
  const [id] = useState(() => randomUUID())
  const [fecha, setFecha] = useState(hoyEscrito)
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)

  async function guardar() {
    const fechaLeida = leerFecha(fecha)
    if (!fechaLeida) {
      setError(ERROR_FECHA)
      return
    }
    setPendiente(true)
    const resultado = await rxAgregada(
      { id, pacienteId, pieza, fecha: fechaLeida, nota },
      organizacionId,
    )
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo="Rx"
      encabezado={`Rx de la pieza ${pieza}`}
      descripcion={describirPieza(pieza)}
      error={error}
      boton={`Agregar Rx a la pieza ${pieza}`}
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      <CampoFecha
        valor={fecha}
        onCambiar={(valor) => {
          setError(null)
          setFecha(valor)
        }}
      />
      <Campo
        etiqueta="Detalle (opcional)"
        placeholder="Periapical"
        autoCapitalize="sentences"
        maxLength={200}
        value={nota}
        onChangeText={(texto) => {
          setError(null)
          setNota(texto)
        }}
      />
    </FormularioModal>
  )
}
