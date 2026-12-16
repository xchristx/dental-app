import {
  formatearMonto,
  FORMAS_PAGO,
  montoSugerido,
  NOMBRE_FORMA_PAGO,
  planillaDePagos,
  type FormaPago,
} from '@dental/core'
import type { Presupuesto } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import {
  CampoFecha,
  CampoMonto,
  ERROR_FECHA,
  FormularioModal,
  hoyEscrito,
  leerFecha,
  leerMonto,
  textoDeMonto,
} from '@/componentes/formulario'
import { Chip, GrupoOpciones } from '@/componentes/opciones'
import { CargandoPagos } from '@/componentes/pagos'
import { consultaPagos, nuevoPago } from '@/lib/consultas'

/** Un pago de un presupuesto (0026). Guardado, se abre su recibo (0028). */
export default function RegistrarPago() {
  const params = useLocalSearchParams<{ paciente: string; presupuesto: string }>()
  const pagos = useQuery(consultaPagos(params.paciente))
  const presupuesto = pagos.data?.presupuestos.find((p) => p.id === params.presupuesto)

  if (!pagos.data || !presupuesto) {
    return (
      <CargandoPagos
        titulo="Registrar pago"
        error={pagos.isError || (pagos.data !== undefined && !presupuesto)}
      />
    )
  }
  return (
    <Formulario
      pacienteId={params.paciente}
      presupuesto={presupuesto}
      organizacionId={pagos.data.organizacionId}
    />
  )
}

function Formulario({
  pacienteId,
  presupuesto: p,
  organizacionId,
}: {
  pacienteId: string
  presupuesto: Presupuesto
  organizacionId: string
}) {
  const { saldo } = planillaDePagos(p.totalCentavos, p.movimientos)
  const hayPagos = p.movimientos.some((m) => m.tipo === 'pago')
  const [id] = useState(() => randomUUID())
  const [monto, setMonto] = useState(() => textoDeMonto(montoSugerido(p, saldo, hayPagos)))
  const [forma, setForma] = useState<FormaPago | ''>('')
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
    if (centavos === null || Number.isNaN(centavos)) {
      setError('Escribe el monto: por ejemplo, 400 o 400,50.')
      return
    }
    if (centavos > saldo) {
      setError(`El pago supera el saldo (${formatearMonto(saldo)}).`)
      return
    }
    const dia = leerFecha(fecha)
    if (!dia) {
      setError(ERROR_FECHA)
      return
    }
    setPendiente(true)
    const resultado = await nuevoPago(
      { id, presupuestoId: p.id, montoCentavos: centavos, formaPago: forma, fecha: dia },
      organizacionId,
    )
    setPendiente(false)
    // Guardado el pago, su recibo queda listo para mandar (0028).
    if (resultado.ok) {
      router.replace({
        pathname: '/pagos/recibo',
        params: { paciente: pacienteId, movimiento: id },
      })
    } else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo="Registrar pago"
      encabezado={p.descripcion}
      descripcion={`Saldo ${formatearMonto(saldo)}`}
      error={error}
      boton="Guardar pago"
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      <CampoMonto
        etiqueta="Monto"
        valor={monto}
        onCambiar={limpiando(setMonto)}
        ayuda={hayPagos ? 'Propone la cuota sugerida.' : 'Propone la cuota inicial.'}
      />
      <GrupoOpciones titulo="Forma de pago">
        {FORMAS_PAGO.map((f) => (
          <Chip key={f} elegida={forma === f} onPress={() => limpiando(setForma)(f)}>
            {NOMBRE_FORMA_PAGO[f]}
          </Chip>
        ))}
      </GrupoOpciones>
      <CampoFecha valor={fecha} onCambiar={limpiando(setFecha)} />
    </FormularioModal>
  )
}
