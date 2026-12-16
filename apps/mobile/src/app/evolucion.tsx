import {
  esFechaValida,
  evolucionEditable,
  fechaEnZona,
  formatearDiaLargo,
  formatearFechaNumerica,
  formatearHora,
  ZONA_LA_PAZ,
} from '@dental/core'
import type { Evolucion } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import {
  CampoFecha,
  ERROR_FECHA,
  FormularioModal,
  hoyEscrito,
  leerFecha,
} from '@/componentes/formulario'
import { TrashIcon } from '@/componentes/iconos'
import { Chip, GrupoOpciones } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import {
  consultaDia,
  consultaFicha,
  consultaHistoria,
  escribirEvolucion,
  evolucionBorrada,
} from '@/lib/consultas'
import { fechaParaEscribir } from '@/lib/escritura'
import { useSesion } from '@/lib/sesion'
import { colores, MARGEN, radios, tipografia } from '@/tema'

/** Una cita atendida del paciente a la que se puede ligar una evolución. */
interface OpcionCita {
  id: string
  fecha: string
  etiqueta: string
}

const NO_SE_PUEDE = 'Esta evolución ya no se puede corregir. Para aclarar algo, agrega otra.'

/**
 * Escribir qué se hizo o corregir una evolución del mismo día (`evolucion`),
 * como en la web (0018). Desde la cita (`cita` y `dia`) queda ligada a ella.
 * Desde la ficha (0046) se elige una cita atendida o ninguna, y la fecha.
 */
export default function EscribirEvolucion() {
  const params = useLocalSearchParams<{
    paciente: string
    cita?: string
    dia?: string
    evolucion?: string
  }>()
  return params.cita ? (
    <DesdeLaCita
      pacienteId={params.paciente}
      citaId={params.cita}
      dia={params.dia && esFechaValida(params.dia) ? params.dia : ''}
      evolucionId={params.evolucion}
    />
  ) : (
    <DesdeLaFicha pacienteId={params.paciente} evolucionId={params.evolucion} />
  )
}

/** La evolución a corregir, si se puede: solo quien la escribió y el mismo día (0018). */
function useEvolucion(evoluciones: Evolucion[] | undefined, id: string | undefined) {
  const { sesion } = useSesion()
  const evolucion = id ? evoluciones?.find((e) => e.id === id) : undefined
  const sePuede =
    !id ||
    (evolucion !== undefined && evolucionEditable(evolucion, sesion?.user.id ?? null, new Date()))
  return { evolucion, sePuede }
}

function DesdeLaCita({
  pacienteId,
  citaId,
  dia,
  evolucionId,
}: {
  pacienteId: string
  citaId: string
  dia: string
  evolucionId: string | undefined
}) {
  const historia = useQuery({ ...consultaHistoria(pacienteId), enabled: dia !== '' })
  const citas = useQuery({ ...consultaDia(dia), enabled: dia !== '' })
  const { evolucion, sePuede } = useEvolucion(historia.data?.evoluciones, evolucionId)
  const titulo = evolucionId ? 'Corregir evolución' : 'Qué se hizo'

  if (historia.isPending || citas.isPending) return <Cargando titulo={titulo} />
  const cita = citas.data?.find((c) => c.id === citaId)
  if (!historia.data || !cita || !sePuede) {
    return (
      <Aviso titulo={titulo}>
        {historia.isError || citas.isError
          ? 'No pudimos leer la historia del paciente. Revisa tu conexión.'
          : !historia.data || !cita
            ? 'No encontramos esa cita. Vuelve a la agenda y ábrela otra vez.'
            : NO_SE_PUEDE}
      </Aviso>
    )
  }

  return (
    <Formulario
      titulo={titulo}
      organizacionId={historia.data.organizacionId}
      pacienteId={pacienteId}
      paciente={cita.paciente ?? ''}
      descripcion={`${formatearDiaLargo(dia)} · ${formatearHora(cita.inicio, ZONA_LA_PAZ)} · ${cita.tipo ?? 'Cita'} · ${cita.lugar.nombre}`}
      inicial={{ citaId: cita.id, fecha: evolucion?.fecha ?? dia }}
      evolucion={evolucion}
    />
  )
}

function DesdeLaFicha({
  pacienteId,
  evolucionId,
}: {
  pacienteId: string
  evolucionId: string | undefined
}) {
  const historia = useQuery(consultaHistoria(pacienteId))
  const ficha = useQuery(consultaFicha(pacienteId))
  const { evolucion, sePuede } = useEvolucion(historia.data?.evoluciones, evolucionId)
  const titulo = evolucionId ? 'Corregir evolución' : 'Nueva evolución'

  if (historia.isPending || ficha.isPending) return <Cargando titulo={titulo} />
  if (!historia.data || !ficha.data || !sePuede) {
    return (
      <Aviso titulo={titulo}>
        {historia.isError || ficha.isError
          ? 'No pudimos leer la historia del paciente. Revisa tu conexión.'
          : !historia.data || !ficha.data
            ? 'No encontramos ese paciente.'
            : NO_SE_PUEDE}
      </Aviso>
    )
  }

  // Las citas atendidas, de la más nueva a la más vieja, para ligarles la evolución.
  const citas: OpcionCita[] = ficha.data.citas
    .filter((c) => c.estado === 'atendida')
    .sort((a, b) => b.inicio.getTime() - a.inicio.getTime())
    .map((c) => {
      const fecha = fechaEnZona(c.inicio, ZONA_LA_PAZ)
      return {
        id: c.id,
        fecha,
        etiqueta: `${formatearFechaNumerica(fecha)} · ${c.tipo ?? 'Cita'} · ${c.lugar}`,
      }
    })
  const cita = citas.find((c) => c.id === evolucion?.citaId)

  return (
    <Formulario
      titulo={titulo}
      organizacionId={historia.data.organizacionId}
      pacienteId={pacienteId}
      paciente={ficha.data.nombre}
      inicial={{ citaId: cita?.id ?? null, fecha: evolucion?.fecha ?? null }}
      citas={citas}
      evolucion={evolucion}
    />
  )
}

function Cargando({ titulo }: { titulo: string }) {
  return (
    <View style={estilos.contenido}>
      <Stack.Screen options={{ title: titulo }} />
      <Esqueleto alto={48} />
      <Esqueleto alto={160} />
    </View>
  )
}

function Aviso({ titulo, children }: { titulo: string; children: string }) {
  return (
    <View style={estilos.contenido}>
      <Stack.Screen options={{ title: titulo }} />
      <MensajeError>{children}</MensajeError>
    </View>
  )
}

function Formulario({
  titulo,
  organizacionId,
  pacienteId,
  paciente,
  descripcion,
  inicial,
  citas,
  evolucion,
}: {
  titulo: string
  organizacionId: string
  pacienteId: string
  paciente: string
  descripcion?: string
  /** La cita y la fecha con que empieza. Sin fecha, hoy. */
  inicial: { citaId: string | null; fecha: string | null }
  /** Desde la ficha: las citas para elegir, y la fecha se puede cambiar. */
  citas?: OpcionCita[]
  evolucion: Evolucion | undefined
}) {
  // El id lo genera el celular (0003): si se reintenta, no se crea dos veces.
  const [id] = useState(() => evolucion?.id ?? randomUUID())
  const [citaId, setCitaId] = useState(inicial.citaId)
  const [fecha, setFecha] = useState(() =>
    inicial.fecha ? fechaParaEscribir(inicial.fecha) : hoyEscrito(),
  )
  const [texto, setTexto] = useState(evolucion?.texto ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<'guardar' | 'borrar' | null>(null)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  function elegirCita(opcion: OpcionCita | null) {
    setError(null)
    setCitaId(opcion?.id ?? null)
    // Ligada a una cita, la fecha es la de la cita.
    if (opcion) setFecha(fechaParaEscribir(opcion.fecha))
  }

  async function guardar() {
    const fechaLeida = leerFecha(fecha)
    if (!fechaLeida) {
      setError(ERROR_FECHA)
      return
    }
    setError(null)
    setPendiente('guardar')
    const resultado = await escribirEvolucion(
      { id, pacienteId, citaId, fecha: fechaLeida, texto },
      organizacionId,
      !evolucion,
    )
    setPendiente(null)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  async function borrar() {
    if (!evolucion) return
    setError(null)
    setPendiente('borrar')
    const resultado = await evolucionBorrada(evolucion.id)
    setPendiente(null)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo={titulo}
      encabezado={paciente}
      {...(descripcion ? { descripcion } : {})}
      error={error}
      boton="Guardar evolución"
      pendiente={pendiente === 'guardar'}
      onGuardar={() => void guardar()}
    >
      {citas && citas.length > 0 && (
        <GrupoOpciones titulo="Cita (opcional)">
          <Chip elegida={citaId === null} onPress={() => elegirCita(null)}>
            Sin cita
          </Chip>
          {citas.map((c) => (
            <Chip key={c.id} elegida={citaId === c.id} numeros onPress={() => elegirCita(c)}>
              {c.etiqueta}
            </Chip>
          ))}
        </GrupoOpciones>
      )}
      {citas && (
        <CampoFecha
          valor={fecha}
          onCambiar={(valor) => {
            setError(null)
            setFecha(valor)
          }}
        />
      )}
      <Campo
        etiqueta="Qué se hizo"
        ayuda="Se puede corregir o borrar solo hoy. Después, para aclarar algo, se agrega otra."
        placeholder="Por ejemplo: obturación OM en 36 con resina A2."
        multiline
        autoFocus={!evolucion && !citas}
        autoCapitalize="sentences"
        autoCorrect
        value={texto}
        onChangeText={(nuevo) => {
          setTexto(nuevo)
          setError(null)
        }}
        style={{ minHeight: 160 }}
      />

      {evolucion &&
        (confirmarBorrado ? (
          <View style={estilos.confirmar}>
            <Text style={[tipografia.chico, { color: colores.peligro }]}>
              ¿Borrar esta evolución?
            </Text>
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}>
                <Boton
                  variante="secundario"
                  deshabilitado={pendiente !== null}
                  onPress={() => setConfirmarBorrado(false)}
                >
                  No
                </Boton>
              </View>
              <View style={{ flex: 1 }}>
                <Boton
                  variante="peligro"
                  cargando={pendiente === 'borrar'}
                  deshabilitado={pendiente !== null}
                  onPress={() => void borrar()}
                >
                  Sí, borrar
                </Boton>
              </View>
            </View>
          </View>
        ) : (
          <Boton
            variante="fantasmaPeligro"
            deshabilitado={pendiente !== null}
            onPress={() => setConfirmarBorrado(true)}
            icono={(color) => <TrashIcon color={color} size={20} weight="bold" />}
          >
            Borrar evolución
          </Boton>
        ))}
    </FormularioModal>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 20 },
  fila: { flexDirection: 'row', gap: 8 },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.peligroFondo,
  },
})
