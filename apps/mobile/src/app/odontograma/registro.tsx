import {
  codigoParaTratar,
  describirPieza,
  errorDeRegistro,
  textoRegistro,
  type Cara,
  type TipoCodigo,
} from '@dental/core'
import type { Odontograma, RegistroCargado } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Campo } from '@/componentes/campo'
import { CarasGrandes } from '@/componentes/diente'
import {
  CampoFecha,
  ERROR_FECHA,
  FormularioModal,
  hoyEscrito,
  leerFecha,
} from '@/componentes/formulario'
import { COLOR_TEXTO } from '@/componentes/odontograma'
import { Chip, GrupoOpciones } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaOdontograma, registroAgregado } from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, tipografia } from '@/tema'

const ROMANOS = ['I', 'II', 'III', 'IV']

const GRUPOS: { tipo: TipoCodigo; titulo: string }[] = [
  { tipo: 'hallazgo', titulo: 'Hallazgos (rojo, a tratar)' },
  { tipo: 'realizado', titulo: 'Realizados (azul, hecho o en buen estado)' },
]

/**
 * Agregar un registro a una pieza: un código del catálogo o una nota sola
 * (0020). Con `tratar`, marca ese hallazgo como tratado (0021).
 */
export default function NuevoRegistro() {
  const params = useLocalSearchParams<{ paciente: string; pieza: string; tratar?: string }>()
  const odontograma = useQuery(consultaOdontograma(params.paciente))
  const datos = odontograma.data
  const tratando = params.tratar ? datos?.registros.find((r) => r.id === params.tratar) : undefined

  if (!datos || (params.tratar && !tratando)) {
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: 'Agregar' }} />
        {odontograma.isPending ? (
          <Esqueleto alto={240} />
        ) : (
          <MensajeError>
            {odontograma.isError
              ? 'No pudimos leer el odontograma. Revisa tu conexión.'
              : 'Ese hallazgo ya no está: puede que se haya anulado.'}
          </MensajeError>
        )}
      </View>
    )
  }
  return (
    <Formulario
      pacienteId={params.paciente}
      pieza={Number(params.pieza)}
      datos={datos}
      tratando={tratando ?? null}
    />
  )
}

function Formulario({
  pacienteId,
  pieza,
  datos,
  tratando,
}: {
  pacienteId: string
  pieza: number
  datos: Odontograma
  tratando: RegistroCargado | null
}) {
  const porId = new Map(datos.codigos.map((c) => [c.id, c]))
  const tratandoCodigo = tratando?.codigoId ? porId.get(tratando.codigoId) : undefined
  const opciones = (tipo: TipoCodigo) => datos.codigos.filter((c) => c.activo && c.tipo === tipo)

  // El id lo genera el celular (0003): si se reintenta, no se guarda dos veces.
  const [id] = useState(() => randomUUID())
  // Al tratar, se sugiere el realizado que se dibuja igual y quedan elegidas las caras del hallazgo.
  const [codigoId, setCodigoId] = useState(() => {
    if (!tratandoCodigo) return ''
    return codigoParaTratar(tratandoCodigo, opciones('realizado'))?.id ?? ''
  })
  const [caras, setCaras] = useState<Cara[]>(() =>
    tratando && porId.get(codigoId)?.porCaras ? (tratando.caras ?? []) : [],
  )
  const [grado, setGrado] = useState<number | null>(null)
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(hoyEscrito)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)
  const codigo = porId.get(codigoId)
  const limpiando =
    <T,>(cambiar: (valor: T) => void) =>
    (valor: T) => {
      setError(null)
      cambiar(valor)
    }

  function elegir(nuevo: string) {
    setError(null)
    setCodigoId(nuevo)
    setGrado(null)
    // Al tratar, las caras del hallazgo quedan elegidas.
    if (tratando && porId.get(nuevo)?.porCaras) setCaras(tratando.caras ?? [])
  }

  async function guardar() {
    const fechaLeida = leerFecha(fecha)
    if (!fechaLeida) {
      setError(ERROR_FECHA)
      return
    }
    if (tratando && !codigo) {
      setError('Elige qué se hizo.')
      return
    }
    // Sin código, el registro es una nota sola sobre la pieza.
    const registro = {
      id,
      pacienteId,
      codigoId: codigo?.id ?? null,
      resuelveId: tratando?.id ?? null,
      pieza,
      caras: codigo?.porCaras ? caras : null,
      grado: codigo?.usaGrado ? grado : null,
      nota,
      fecha: fechaLeida,
    }
    const falta = errorDeRegistro(codigo ?? null, registro)
    if (falta) {
      setError(falta)
      return
    }
    setPendiente(true)
    const resultado = await registroAgregado(registro, datos.organizacionId)
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo={tratando ? 'Marcar como tratado' : 'Agregar'}
      encabezado={`Pieza ${pieza}`}
      descripcion={describirPieza(pieza)}
      error={error}
      boton={tratando ? 'Guardar tratamiento' : `Agregar a la pieza ${pieza}`}
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      {tratando && tratandoCodigo && (
        <View style={estilos.tratando}>
          <Text style={tipografia.chico}>
            Tratando{' '}
            <Text style={{ fontFamily: fuentes.medio, color: COLOR_TEXTO.hallazgo }}>
              {textoRegistro(tratando, tratandoCodigo)}
            </Text>{' '}
            {tratandoCodigo.nombre.toLowerCase()}
          </Text>
        </View>
      )}

      {!tratando && (
        <GrupoOpciones titulo="Código">
          <Chip elegida={codigoId === ''} onPress={() => elegir('')}>
            Ninguno: solo una nota
          </Chip>
        </GrupoOpciones>
      )}
      {GRUPOS.filter((g) => !tratando || g.tipo === 'realizado').map(({ tipo, titulo }) => (
        <GrupoOpciones key={tipo} titulo={tratando ? 'Qué se hizo' : titulo}>
          {opciones(tipo).map((c) => (
            <Chip
              key={c.id}
              elegida={codigoId === c.id}
              etiqueta={`${c.abreviatura}, ${c.nombre}`}
              onPress={() => elegir(c.id)}
            >
              {`${c.abreviatura} · ${c.nombre}`}
            </Chip>
          ))}
        </GrupoOpciones>
      ))}

      {codigo?.porCaras && (
        <CarasGrandes
          pieza={pieza}
          caras={caras}
          tipo={codigo.tipo}
          onCambiar={limpiando(setCaras)}
        />
      )}

      {codigo?.usaGrado && (
        <GrupoOpciones titulo="Grado (opcional)">
          <Chip elegida={grado === null} onPress={() => setGrado(null)}>
            Sin grado
          </Chip>
          {ROMANOS.map((romano, i) => (
            <Chip
              key={romano}
              elegida={grado === i + 1}
              etiqueta={`Grado ${romano}`}
              onPress={() => setGrado(i + 1)}
            >
              {romano}
            </Chip>
          ))}
        </GrupoOpciones>
      )}

      <Campo
        etiqueta={codigo ? 'Nota (opcional)' : 'Nota'}
        placeholder="Por ejemplo: resina A2"
        autoCapitalize="sentences"
        autoCorrect
        maxLength={500}
        value={nota}
        onChangeText={limpiando(setNota)}
      />
      <CampoFecha valor={fecha} onCambiar={limpiando(setFecha)} />
    </FormularioModal>
  )
}

const estilos = StyleSheet.create({
  tratando: {
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.muted,
  },
})
