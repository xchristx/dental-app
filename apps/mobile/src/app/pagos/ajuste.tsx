import { formatearMonto, planillaDePagos } from '@dental/core'
import type { Presupuesto } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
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
import { Segmentado } from '@/componentes/opciones'
import { CargandoPagos } from '@/componentes/pagos'
import { consultaPagos, nuevoAjuste } from '@/lib/consultas'
import { colores, fuentes, tipografia } from '@/tema'

const SENTIDOS = [
  { valor: 'sube', texto: 'Sube el saldo' },
  { valor: 'baja', texto: 'Baja el saldo' },
] as const
type Sentido = (typeof SENTIDOS)[number]['valor']

const EJEMPLO: Record<Sentido, string> = {
  sube: 'Por ejemplo, se agregó un tratamiento.',
  baja: 'Por ejemplo, un descuento o un pago mal cargado.',
}

/**
 * Un ajuste del saldo (0026): para corregir un error o un cambio de precio.
 * Queda a la vista en la planilla, con su motivo.
 */
export default function RegistrarAjuste() {
  const params = useLocalSearchParams<{ paciente: string; presupuesto: string }>()
  const pagos = useQuery(consultaPagos(params.paciente))
  const presupuesto = pagos.data?.presupuestos.find((p) => p.id === params.presupuesto)

  if (!pagos.data || !presupuesto) {
    return (
      <CargandoPagos
        titulo="Ajuste"
        error={pagos.isError || (pagos.data !== undefined && !presupuesto)}
      />
    )
  }
  return <Formulario presupuesto={presupuesto} organizacionId={pagos.data.organizacionId} />
}

function Formulario({
  presupuesto: p,
  organizacionId,
}: {
  presupuesto: Presupuesto
  organizacionId: string
}) {
  const { saldo } = planillaDePagos(p.totalCentavos, p.movimientos)
  const [id] = useState(() => randomUUID())
  const [sentido, setSentido] = useState<Sentido>('sube')
  const [monto, setMonto] = useState('')
  const [motivo, setMotivo] = useState('')
  const [fecha, setFecha] = useState(hoyEscrito)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)

  const limpiando =
    <T,>(set: (valor: T) => void) =>
    (valor: T) => {
      setError(null)
      set(valor)
    }

  async function guardar() {
    const centavos = leerMonto(monto)
    if (centavos === null || Number.isNaN(centavos) || centavos === 0) {
      setError('Escribe el monto: por ejemplo, 400 o 400,50.')
      return
    }
    if (sentido === 'baja' && centavos > saldo) {
      setError(`No puede bajar más que el saldo (${formatearMonto(saldo)}).`)
      return
    }
    const dia = leerFecha(fecha)
    if (!dia) {
      setError(ERROR_FECHA)
      return
    }
    setPendiente(true)
    const resultado = await nuevoAjuste(
      {
        id,
        presupuestoId: p.id,
        montoCentavos: sentido === 'sube' ? centavos : -centavos,
        motivo,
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
      titulo="Ajuste"
      encabezado={p.descripcion}
      descripcion={`Saldo ${formatearMonto(saldo)}. Para corregir un error o un cambio de precio: queda a la vista en la planilla.`}
      error={error}
      boton="Guardar ajuste"
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      <View style={{ gap: 8 }}>
        <Text style={estilos.etiqueta}>El ajuste</Text>
        <Segmentado
          etiqueta="El ajuste"
          opciones={[...SENTIDOS]}
          valor={sentido}
          onCambiar={limpiando(setSentido)}
        />
        <Text style={estilos.secundario}>{EJEMPLO[sentido]}</Text>
      </View>
      <CampoMonto etiqueta="Monto" valor={monto} onCambiar={limpiando(setMonto)} />
      <Campo
        etiqueta="Motivo"
        autoCapitalize="sentences"
        maxLength={300}
        value={motivo}
        onChangeText={limpiando(setMotivo)}
      />
      <CampoFecha valor={fecha} onCambiar={limpiando(setFecha)} />
    </FormularioModal>
  )
}

const estilos = StyleSheet.create({
  etiqueta: { ...tipografia.chico, fontFamily: fuentes.medio },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
})
