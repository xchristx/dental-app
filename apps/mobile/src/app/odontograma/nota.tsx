import { textoRegistro } from '@dental/core'
import type { Codigo, RegistroCargado } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Campo } from '@/componentes/campo'
import { FormularioModal } from '@/componentes/formulario'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaOdontograma, notaCorregida } from '@/lib/consultas'
import { MARGEN } from '@/tema'

/** Corregir la nota de un registro: solo quien lo cargó y solo el mismo día (0025). */
export default function CorregirNota() {
  const params = useLocalSearchParams<{ paciente: string; registro: string }>()
  const odontograma = useQuery(consultaOdontograma(params.paciente))
  const registro = odontograma.data?.registros.find((r) => r.id === params.registro)

  if (!registro) {
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: 'Nota' }} />
        {odontograma.isPending ? (
          <Esqueleto alto={120} />
        ) : (
          <MensajeError>
            {odontograma.isError
              ? 'No pudimos leer el odontograma. Revisa tu conexión.'
              : 'No encontramos ese registro: puede que se haya anulado.'}
          </MensajeError>
        )}
      </View>
    )
  }
  const codigo = registro.codigoId
    ? odontograma.data?.codigos.find((c) => c.id === registro.codigoId)
    : undefined
  return <Formulario registro={registro} codigo={codigo} />
}

function Formulario({ registro, codigo }: { registro: RegistroCargado; codigo?: Codigo }) {
  const [nota, setNota] = useState(registro.nota ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)

  async function guardar() {
    setPendiente(true)
    const resultado = await notaCorregida(registro.id, nota, registro.codigoId === null)
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo="Nota"
      encabezado={`Pieza ${registro.pieza}`}
      descripcion={codigo ? `${textoRegistro(registro, codigo)} · ${codigo.nombre}` : 'Nota sola'}
      error={error}
      boton="Guardar nota"
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      <Campo
        etiqueta="Corregir la nota"
        autoCapitalize="sentences"
        autoCorrect
        autoFocus
        maxLength={500}
        value={nota}
        onChangeText={(texto) => {
          setError(null)
          setNota(texto)
        }}
      />
    </FormularioModal>
  )
}
