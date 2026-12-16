import { esFechaValida } from '@dental/core'
import type { PacienteLista } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useHeaderHeight } from 'expo-router/react-navigation'
import { useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaFicha, guardarFicha } from '@/lib/consultas'
import { fechaEscrita, fechaParaEscribir, fechaParaGuardar } from '@/lib/escritura'
import { colores, MARGEN, tipografia } from '@/tema'

/**
 * Crear un paciente (sin `id`) o editar su ficha básica: nombre, celular y
 * fecha de nacimiento, como en la web. Los antecedentes se cargan en la web.
 */
export default function EditarPaciente() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const ficha = useQuery({ ...consultaFicha(id ?? ''), enabled: id !== undefined })
  const titulo = id ? 'Editar paciente' : 'Nuevo paciente'

  if (id === undefined) {
    return <Formulario titulo={titulo} />
  }
  if (ficha.isPending) {
    return (
      <View style={estilos.contenido}>
        <Stack.Screen options={{ title: titulo }} />
        <Esqueleto alto={72} />
        <Esqueleto alto={72} />
      </View>
    )
  }
  if (!ficha.data) {
    return (
      <View style={estilos.contenido}>
        <Stack.Screen options={{ title: titulo }} />
        <MensajeError>
          {ficha.isError ? 'No pudimos leer la ficha.' : 'No encontramos ese paciente.'}
        </MensajeError>
      </View>
    )
  }
  return <Formulario titulo={titulo} paciente={ficha.data} />
}

function Formulario({ titulo, paciente }: { titulo: string; paciente?: PacienteLista }) {
  // El id lo genera el celular (0003): si se reintenta, no se crea dos veces.
  const [id] = useState(() => paciente?.id ?? randomUUID())
  const [nombre, setNombre] = useState(paciente?.nombre ?? '')
  const [telefono, setTelefono] = useState(paciente?.telefono ?? '')
  const [nacimiento, setNacimiento] = useState(fechaParaEscribir(paciente?.fechaNacimiento ?? null))
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const margenes = useSafeAreaInsets()
  const altoEncabezado = useHeaderHeight()

  const cambio = (aplicar: () => void) => {
    aplicar()
    setError(null)
  }

  async function guardar() {
    const fechaNacimiento = fechaParaGuardar(nacimiento)
    if (fechaNacimiento !== '' && !esFechaValida(fechaNacimiento)) {
      setError('Revisa la fecha de nacimiento: día, mes y año, por ejemplo 15/03/1990.')
      return
    }
    setError(null)
    setGuardando(true)
    const resultado = await guardarFicha({ id, nombre, telefono, fechaNacimiento })
    setGuardando(false)
    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    if (paciente) router.back()
    // Un paciente nuevo lleva a su ficha, como en la web.
    else router.replace({ pathname: '/paciente/[id]', params: { id } })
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
        <Text style={estilos.secundario}>
          Los antecedentes y las alergias se cargan en la anamnesis, desde la web.
        </Text>
        <Campo
          etiqueta="Nombre y apellido"
          value={nombre}
          autoFocus={!paciente}
          autoCapitalize="words"
          autoComplete="off"
          returnKeyType="next"
          onChangeText={(texto) => cambio(() => setNombre(texto))}
        />
        <Campo
          etiqueta="Celular (opcional)"
          ayuda="Para enviarle recordatorios por WhatsApp."
          placeholder="71234567"
          keyboardType="phone-pad"
          autoComplete="off"
          value={telefono}
          onChangeText={(texto) => cambio(() => setTelefono(texto))}
        />
        <Campo
          etiqueta="Fecha de nacimiento (opcional)"
          ayuda="Día, mes y año: 15031990 se ve 15/03/1990."
          placeholder="DD/MM/AAAA"
          keyboardType="number-pad"
          maxLength={10}
          value={nacimiento}
          onChangeText={(texto) => cambio(() => setNacimiento(fechaEscrita(texto)))}
          style={{ fontVariant: ['tabular-nums'] }}
        />
      </ScrollView>

      <View style={[estilos.pie, { paddingBottom: Math.max(margenes.bottom, 12) }]}>
        {error && <MensajeError>{error}</MensajeError>}
        <Boton cargando={guardando} onPress={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Guardar paciente'}
        </Boton>
      </View>
    </KeyboardAvoidingView>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 20, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  pie: {
    gap: 8,
    paddingHorizontal: MARGEN,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
  },
})
