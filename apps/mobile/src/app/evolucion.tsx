import {
  esFechaValida,
  evolucionEditable,
  formatearDiaLargo,
  formatearHora,
  ZONA_LA_PAZ,
} from '@dental/core'
import type { Evolucion } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useHeaderHeight } from 'expo-router/react-navigation'
import { useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import { TrashIcon } from '@/componentes/iconos'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaDia, consultaHistoria, escribirEvolucion, evolucionBorrada } from '@/lib/consultas'
import { useSesion } from '@/lib/sesion'
import { colores, MARGEN, radios, tipografia } from '@/tema'

/**
 * Escribir qué se hizo en una cita, o corregir una evolución del mismo día
 * (`evolucion`), como en la web (0018). Queda ligada a la cita y con su fecha.
 */
export default function EscribirEvolucion() {
  const params = useLocalSearchParams<{
    paciente: string
    cita: string
    dia: string
    evolucion?: string
  }>()
  const { sesion } = useSesion()
  const dia = esFechaValida(params.dia) ? params.dia : ''
  const historia = useQuery({ ...consultaHistoria(params.paciente), enabled: dia !== '' })
  const citas = useQuery({ ...consultaDia(dia), enabled: dia !== '' })
  const titulo = params.evolucion ? 'Corregir evolución' : 'Qué se hizo'

  if (historia.isPending || citas.isPending) {
    return (
      <View style={estilos.contenido}>
        <Stack.Screen options={{ title: titulo }} />
        <Esqueleto alto={48} />
        <Esqueleto alto={160} />
      </View>
    )
  }
  const cita = citas.data?.find((c) => c.id === params.cita)
  const evolucion = params.evolucion
    ? historia.data?.evoluciones.find((e) => e.id === params.evolucion)
    : undefined
  // Solo quien la escribió y el mismo día (0018); Postgres también lo controla.
  const sePuede =
    !params.evolucion ||
    (evolucion !== undefined && evolucionEditable(evolucion, sesion?.user.id ?? null, new Date()))
  if (!historia.data || !cita || !sePuede) {
    return (
      <View style={estilos.contenido}>
        <Stack.Screen options={{ title: titulo }} />
        <MensajeError>
          {historia.isError || citas.isError
            ? 'No pudimos leer la historia del paciente. Revisa tu conexión.'
            : !historia.data || !cita
              ? 'No encontramos esa cita. Vuelve a la agenda y ábrela otra vez.'
              : 'Esta evolución ya no se puede corregir. Para aclarar algo, agrega otra.'}
        </MensajeError>
      </View>
    )
  }

  return (
    <Formulario
      titulo={titulo}
      organizacionId={historia.data.organizacionId}
      pacienteId={params.paciente}
      citaId={cita.id}
      fecha={dia}
      descripcion={`${formatearDiaLargo(dia)} · ${formatearHora(cita.inicio, ZONA_LA_PAZ)} · ${cita.tipo ?? 'Cita'} · ${cita.lugar.nombre}`}
      paciente={cita.paciente ?? ''}
      evolucion={evolucion}
    />
  )
}

function Formulario({
  titulo,
  organizacionId,
  pacienteId,
  citaId,
  fecha,
  descripcion,
  paciente,
  evolucion,
}: {
  titulo: string
  organizacionId: string
  pacienteId: string
  citaId: string
  fecha: string
  descripcion: string
  paciente: string
  evolucion: Evolucion | undefined
}) {
  // El id lo genera el celular (0003): si se reintenta, no se crea dos veces.
  const [id] = useState(() => evolucion?.id ?? randomUUID())
  const [texto, setTexto] = useState(evolucion?.texto ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<'guardar' | 'borrar' | null>(null)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)
  const margenes = useSafeAreaInsets()
  const altoEncabezado = useHeaderHeight()

  async function guardar() {
    setError(null)
    setPendiente('guardar')
    const resultado = await escribirEvolucion(
      { id, pacienteId, citaId, fecha: evolucion?.fecha ?? fecha, texto },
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
    // Con edge-to-edge el teclado tapa el pie: igual que en «Agendar» (0039).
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
            {paciente}
          </Text>
          <Text style={[estilos.secundario, { fontVariant: ['tabular-nums'] }]}>{descripcion}</Text>
        </View>
        <Campo
          etiqueta="Qué se hizo"
          ayuda="Se puede corregir o borrar solo hoy. Después, para aclarar algo, se agrega otra."
          placeholder="Por ejemplo: obturación OM en 36 con resina A2."
          multiline
          autoFocus={!evolucion}
          autoCapitalize="sentences"
          autoCorrect
          value={texto}
          invalido={error !== null}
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
      </ScrollView>

      <View style={[estilos.pie, { paddingBottom: Math.max(margenes.bottom, 12) }]}>
        {error && <MensajeError>{error}</MensajeError>}
        <Boton
          cargando={pendiente === 'guardar'}
          deshabilitado={pendiente !== null}
          onPress={() => void guardar()}
        >
          {pendiente === 'guardar' ? 'Guardando…' : 'Guardar evolución'}
        </Boton>
      </View>
    </KeyboardAvoidingView>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 20, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  fila: { flexDirection: 'row', gap: 8 },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.peligroFondo,
  },
  pie: {
    gap: 8,
    paddingHorizontal: MARGEN,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
  },
})
