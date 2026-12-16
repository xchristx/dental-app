import type { Anamnesis } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Campo } from '@/componentes/campo'
import { FormularioModal } from '@/componentes/formulario'
import { Casilla } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaFicha, consultaHistoria, nuevaAnamnesis } from '@/lib/consultas'
import { MARGEN } from '@/tema'

const SECCIONES = [
  { campo: 'antecedentesPersonales', titulo: 'Antecedentes personales' },
  { campo: 'antecedentesFamiliares', titulo: 'Antecedentes familiares' },
  { campo: 'alergias', titulo: 'Alergias' },
  { campo: 'medicamentos', titulo: 'Medicamentos' },
] as const
type Seccion = (typeof SECCIONES)[number]['campo']

/**
 * Cargar o actualizar la anamnesis (0018). Cada vez que se guarda queda una
 * versión nueva; la anterior no se borra.
 */
export default function EditarAnamnesis() {
  const { paciente } = useLocalSearchParams<{ paciente: string }>()
  const historia = useQuery(consultaHistoria(paciente))
  const ficha = useQuery(consultaFicha(paciente))

  if (!historia.data) {
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: 'Anamnesis' }} />
        {historia.isPending ? (
          <Esqueleto alto={240} />
        ) : (
          <MensajeError>No pudimos leer la historia del paciente. Revisa tu conexión.</MensajeError>
        )}
      </View>
    )
  }
  return (
    <Formulario
      pacienteId={paciente}
      paciente={ficha.data?.nombre ?? 'Anamnesis'}
      organizacionId={historia.data.organizacionId}
      anamnesis={historia.data.anamnesis}
    />
  )
}

function Formulario({
  pacienteId,
  paciente,
  organizacionId,
  anamnesis,
}: {
  pacienteId: string
  paciente: string
  organizacionId: string
  anamnesis: Anamnesis | null
}) {
  // Cada versión tiene su propio id (0003): si se reintenta, no se guarda dos veces.
  const [id] = useState(() => randomUUID())
  const [textos, setTextos] = useState<Record<Seccion, string>>(() => ({
    antecedentesPersonales: anamnesis?.antecedentesPersonales ?? '',
    antecedentesFamiliares: anamnesis?.antecedentesFamiliares ?? '',
    alergias: anamnesis?.alergias ?? '',
    medicamentos: anamnesis?.medicamentos ?? '',
  }))
  const [sinAlergias, setSinAlergias] = useState(anamnesis?.sinAlergias ?? false)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)

  function escribir(campo: Seccion, texto: string) {
    setError(null)
    setTextos((t) => ({ ...t, [campo]: texto }))
    // Si escribe una alergia, ya no es "sin alergias conocidas".
    if (campo === 'alergias' && texto.trim()) setSinAlergias(false)
  }

  function marcarSinAlergias(marcada: boolean) {
    setError(null)
    setSinAlergias(marcada)
    if (marcada) setTextos((t) => ({ ...t, alergias: '' }))
  }

  async function guardar() {
    setPendiente(true)
    const resultado = await nuevaAnamnesis(
      { id, pacienteId, ...textos, sinAlergias },
      organizacionId,
    )
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo="Anamnesis"
      encabezado={paciente}
      descripcion="Al guardar queda una versión nueva; la anterior no se borra."
      error={error}
      boton="Guardar anamnesis"
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      {SECCIONES.map(({ campo, titulo }) => (
        <View key={campo} style={{ gap: 8 }}>
          <Campo
            etiqueta={titulo}
            multiline
            autoCapitalize="sentences"
            autoCorrect
            value={textos[campo]}
            onChangeText={(texto) => escribir(campo, texto)}
          />
          {campo === 'alergias' && (
            <Casilla marcada={sinAlergias} onCambiar={marcarSinAlergias}>
              Sin alergias conocidas
            </Casilla>
          )}
        </View>
      ))}
    </FormularioModal>
  )
}
