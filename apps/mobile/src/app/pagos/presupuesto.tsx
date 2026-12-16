import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Campo } from '@/componentes/campo'
import {
  CampoFecha,
  CampoMonto,
  ERROR_FECHA,
  FormularioModal,
  hoyEscrito,
  leerFecha,
  leerMonto,
} from '@/componentes/formulario'
import { CargandoPagos } from '@/componentes/pagos'
import { consultaPagos, nuevoPresupuesto } from '@/lib/consultas'

/** Un presupuesto nuevo: el costo total que se le explicó al paciente (0026). */
export default function NuevoPresupuesto() {
  const { paciente } = useLocalSearchParams<{ paciente: string }>()
  const pagos = useQuery(consultaPagos(paciente))
  // El id lo genera el celular (0003): si se reintenta, no se crea dos veces.
  const [id] = useState(() => randomUUID())
  const [descripcion, setDescripcion] = useState('')
  const [total, setTotal] = useState('')
  const [inicial, setInicial] = useState('')
  const [sugerida, setSugerida] = useState('')
  const [fecha, setFecha] = useState(hoyEscrito)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)

  if (!pagos.data) return <CargandoPagos titulo="Nuevo presupuesto" error={pagos.isError} />
  const { organizacionId } = pagos.data

  /** Un setter que además borra el error: se corrige el dato, se va el aviso. */
  const limpiando = (set: (valor: string) => void) => (valor: string) => {
    setError(null)
    set(valor)
  }

  async function guardar() {
    const montos = [leerMonto(total), leerMonto(inicial), leerMonto(sugerida)]
    if (montos.some((m) => Number.isNaN(m))) {
      setError('Revisa los montos: por ejemplo, 6.500 o 400,50.')
      return
    }
    const dia = leerFecha(fecha)
    if (!dia) {
      setError(ERROR_FECHA)
      return
    }
    const [totalCentavos, cuotaInicialCentavos, cuotaSugeridaCentavos] = montos
    setPendiente(true)
    const resultado = await nuevoPresupuesto(
      {
        id,
        pacienteId: paciente,
        descripcion,
        totalCentavos: totalCentavos ?? 0,
        cuotaInicialCentavos: cuotaInicialCentavos ?? null,
        cuotaSugeridaCentavos: cuotaSugeridaCentavos ?? null,
        fecha: dia,
      },
      organizacionId,
    )
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo="Nuevo presupuesto"
      encabezado={pagos.data.paciente.nombre}
      descripcion="El costo total que le explicaste al paciente. Después no se cambia: si el precio cambia, se registra un ajuste."
      error={error}
      boton="Guardar presupuesto"
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      <Campo
        etiqueta="Tratamiento"
        placeholder="Por ejemplo: ortodoncia"
        autoCapitalize="sentences"
        autoFocus
        maxLength={120}
        value={descripcion}
        onChangeText={limpiando(setDescripcion)}
      />
      <CampoMonto etiqueta="Total" valor={total} onCambiar={limpiando(setTotal)} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <CampoMonto
            etiqueta="Cuota inicial (opcional)"
            valor={inicial}
            onCambiar={limpiando(setInicial)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <CampoMonto
            etiqueta="Cuota sugerida (opcional)"
            valor={sugerida}
            onCambiar={limpiando(setSugerida)}
          />
        </View>
      </View>
      <CampoFecha valor={fecha} onCambiar={limpiando(setFecha)} />
    </FormularioModal>
  )
}
