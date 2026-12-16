import { nombreConEspecialidad } from '@dental/core'
import type { Derivacion } from '@dental/datos'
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
import { Chip, GrupoOpciones, Segmentado } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { fechaParaEscribir } from '@/lib/escritura'
import {
  consultaFicha,
  consultaHistoria,
  consultaOpciones,
  derivacionBorrada,
  derivacionGuardada,
} from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, tipografia } from '@/tema'

const AFUERA = 'afuera'

const SENTIDOS = [
  { valor: 'recibida', texto: 'Derivado por' },
  { valor: 'enviada', texto: 'Derivado a' },
] as const
type Sentido = (typeof SENTIDOS)[number]['valor']

/** Quién mandó al paciente o a quién se lo mandó (0019). Con `derivacion`, la corrige. */
export default function EditarDerivacion() {
  const params = useLocalSearchParams<{ paciente: string; derivacion?: string }>()
  const historia = useQuery(consultaHistoria(params.paciente))
  const opciones = useQuery(consultaOpciones())
  const ficha = useQuery(consultaFicha(params.paciente))
  const titulo = params.derivacion ? 'Corregir derivación' : 'Nueva derivación'
  const derivacion = params.derivacion
    ? historia.data?.derivaciones.find((d) => d.id === params.derivacion)
    : undefined

  if (!historia.data || !opciones.data || (params.derivacion && !derivacion)) {
    const cargando = historia.isPending || opciones.isPending
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: titulo }} />
        {cargando ? (
          <Esqueleto alto={240} />
        ) : (
          <MensajeError>
            {historia.isError || opciones.isError
              ? 'No pudimos leer la historia del paciente. Revisa tu conexión.'
              : 'Esta derivación ya no está: quizá se borró.'}
          </MensajeError>
        )}
      </View>
    )
  }

  return (
    <Formulario
      titulo={titulo}
      pacienteId={params.paciente}
      paciente={ficha.data?.nombre ?? titulo}
      organizacionId={historia.data.organizacionId}
      profesionales={opciones.data.profesionales}
      derivacion={derivacion}
    />
  )
}

function Formulario({
  titulo,
  pacienteId,
  paciente,
  organizacionId,
  profesionales,
  derivacion,
}: {
  titulo: string
  pacienteId: string
  paciente: string
  organizacionId: string
  profesionales: { id: string; nombre: string; especialidad: string | null }[]
  derivacion: Derivacion | undefined
}) {
  // El id lo genera el celular (0003): si se reintenta, no se crea dos veces.
  const [id] = useState(() => derivacion?.id ?? randomUUID())
  const [sentido, setSentido] = useState<Sentido>(derivacion?.sentido ?? 'recibida')
  /** Id de una profesional, o AFUERA. */
  const [quien, setQuien] = useState(derivacion ? (derivacion.profesionalId ?? AFUERA) : AFUERA)
  const [contacto, setContacto] = useState(derivacion?.contacto ?? '')
  const [motivo, setMotivo] = useState(derivacion?.motivo ?? '')
  const [fecha, setFecha] = useState(() =>
    derivacion ? fechaParaEscribir(derivacion.fecha) : hoyEscrito(),
  )
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<'guardar' | 'borrar' | null>(null)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)
  const afuera = quien === AFUERA

  const limpiando =
    <T,>(set: (valor: T) => void) =>
    (valor: T) => {
      setError(null)
      set(valor)
    }

  async function guardar() {
    const dia = leerFecha(fecha)
    if (!dia) {
      setError(ERROR_FECHA)
      return
    }
    setPendiente('guardar')
    const resultado = await derivacionGuardada(
      {
        id,
        pacienteId,
        sentido,
        profesionalId: afuera ? null : quien,
        contacto: afuera ? contacto : null,
        motivo,
        fecha: dia,
      },
      organizacionId,
      !derivacion,
    )
    setPendiente(null)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  async function borrar() {
    if (!derivacion) return
    setPendiente('borrar')
    const resultado = await derivacionBorrada(derivacion.id)
    setPendiente(null)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo={titulo}
      encabezado={paciente}
      descripcion="Quién mandó al paciente o a quién se lo mandaste."
      error={error}
      boton="Guardar derivación"
      pendiente={pendiente === 'guardar'}
      onGuardar={() => void guardar()}
    >
      <View style={{ gap: 8 }}>
        <Text style={estilos.etiqueta}>Sentido</Text>
        <Segmentado
          etiqueta="Sentido"
          opciones={[...SENTIDOS]}
          valor={sentido}
          onCambiar={limpiando(setSentido)}
        />
      </View>
      <GrupoOpciones titulo={sentido === 'recibida' ? 'Quién lo derivó' : 'A quién'}>
        {profesionales.map((p) => (
          <Chip key={p.id} elegida={quien === p.id} onPress={() => limpiando(setQuien)(p.id)}>
            {nombreConEspecialidad(p)}
          </Chip>
        ))}
        <Chip elegida={afuera} onPress={() => limpiando(setQuien)(AFUERA)}>
          Alguien de afuera
        </Chip>
      </GrupoOpciones>
      {afuera && (
        <Campo
          etiqueta="Nombre"
          placeholder="Dr. Ramiro Soliz, implantólogo"
          autoCapitalize="words"
          maxLength={200}
          value={contacto}
          onChangeText={limpiando(setContacto)}
        />
      )}
      <Campo
        etiqueta="Motivo (opcional)"
        placeholder="Por ejemplo: endodoncia en 46."
        multiline
        autoCapitalize="sentences"
        autoCorrect
        maxLength={2000}
        value={motivo}
        onChangeText={limpiando(setMotivo)}
      />
      <CampoFecha valor={fecha} onCambiar={limpiando(setFecha)} />

      {derivacion &&
        (confirmarBorrado ? (
          <View style={estilos.confirmar}>
            <Text style={[tipografia.chico, { color: colores.peligro }]}>
              ¿Borrar esta derivación?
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
            Borrar derivación
          </Boton>
        ))}
    </FormularioModal>
  )
}

const estilos = StyleSheet.create({
  etiqueta: { ...tipografia.chico, fontFamily: fuentes.medio },
  fila: { flexDirection: 'row', gap: 8 },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.peligroFondo,
  },
})
