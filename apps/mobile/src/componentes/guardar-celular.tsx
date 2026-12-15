import { useState } from 'react'
import { View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import { MensajeError } from '@/componentes/varios'
import { guardarCelular } from '@/lib/consultas'

/**
 * Guardar el celular de un paciente que no lo tiene, para poder mandarle el
 * recordatorio por WhatsApp (0005). Al guardarse, la agenda y la ficha se
 * vuelven a leer y aparece el botón del recordatorio.
 */
export function GuardarCelular({ pacienteId, ayuda }: { pacienteId: string; ayuda: string }) {
  const [telefono, setTelefono] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar() {
    setError(null)
    setGuardando(true)
    const resultado = await guardarCelular(pacienteId, telefono)
    setGuardando(false)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <View style={{ gap: 8 }}>
      <Campo
        etiqueta="Celular del paciente"
        ayuda={ayuda}
        placeholder="71234567"
        keyboardType="phone-pad"
        autoComplete="off"
        value={telefono}
        invalido={error !== null}
        onChangeText={(texto) => {
          setTelefono(texto)
          setError(null)
        }}
        onSubmitEditing={() => void guardar()}
        returnKeyType="done"
      />
      {error && <MensajeError>{error}</MensajeError>}
      <Boton
        variante="secundario"
        cargando={guardando}
        deshabilitado={telefono.trim() === ''}
        onPress={() => void guardar()}
      >
        Guardar celular
      </Boton>
    </View>
  )
}
