import { PREGUNTAS_EXAMEN, type PreguntaExamen } from '@dental/core'
import type { ExamenBucal } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Campo } from '@/componentes/campo'
import { FormularioModal } from '@/componentes/formulario'
import { Chip, GrupoOpciones } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaFicha, consultaOdontograma, nuevoExamenBucal } from '@/lib/consultas'
import { MARGEN } from '@/tema'

const RESPUESTAS = [
  { valor: true, texto: 'Sí' },
  { valor: false, texto: 'No' },
  { valor: null, texto: 'Sin dato' },
] as const

/**
 * Cargar o actualizar el examen bucal (0024): higiene, oclusión y
 * observaciones. Cada vez que se guarda queda una versión nueva.
 */
export default function EditarExamenBucal() {
  const { paciente } = useLocalSearchParams<{ paciente: string }>()
  const odontograma = useQuery(consultaOdontograma(paciente))
  const ficha = useQuery(consultaFicha(paciente))

  if (!odontograma.data) {
    return (
      <View style={{ padding: MARGEN, gap: 12 }}>
        <Stack.Screen options={{ title: 'Examen bucal' }} />
        {odontograma.isPending ? (
          <Esqueleto alto={240} />
        ) : (
          <MensajeError>No pudimos leer el odontograma. Revisa tu conexión.</MensajeError>
        )}
      </View>
    )
  }
  return (
    <Formulario
      pacienteId={paciente}
      paciente={ficha.data?.nombre ?? 'Examen bucal'}
      organizacionId={odontograma.data.organizacionId}
      ultimo={odontograma.data.examenes[0]}
    />
  )
}

function Formulario({
  pacienteId,
  paciente,
  organizacionId,
  ultimo,
}: {
  pacienteId: string
  paciente: string
  organizacionId: string
  ultimo: ExamenBucal | undefined
}) {
  // Se parte de la versión vigente; al guardar queda una nueva, con su id (0003).
  const [id] = useState(() => randomUUID())
  const [respuestas, setRespuestas] = useState<Record<PreguntaExamen, boolean | null>>(() => ({
    usaMondadientes: ultimo?.usaMondadientes ?? null,
    cepillaLengua: ultimo?.cepillaLengua ?? null,
    tartaro: ultimo?.tartaro ?? null,
    halitosis: ultimo?.halitosis ?? null,
    placaBacteriana: ultimo?.placaBacteriana ?? null,
    materiaAlba: ultimo?.materiaAlba ?? null,
  }))
  const [oclusion, setOclusion] = useState(ultimo?.oclusion ?? '')
  const [observaciones, setObservaciones] = useState(ultimo?.observaciones ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState(false)

  async function guardar() {
    setPendiente(true)
    const resultado = await nuevoExamenBucal(
      { id, pacienteId, ...respuestas, oclusion, observaciones },
      organizacionId,
    )
    setPendiente(false)
    if (resultado.ok) router.back()
    else setError(resultado.error)
  }

  return (
    <FormularioModal
      titulo="Examen bucal"
      encabezado={paciente}
      descripcion="Al guardar queda una versión nueva; la anterior no se borra."
      error={error}
      boton="Guardar examen"
      pendiente={pendiente}
      onGuardar={() => void guardar()}
    >
      {PREGUNTAS_EXAMEN.map(({ campo, texto }) => (
        <GrupoOpciones key={campo} titulo={texto}>
          {RESPUESTAS.map((r) => (
            <Chip
              key={r.texto}
              elegida={respuestas[campo] === r.valor}
              etiqueta={`${texto}: ${r.texto}`}
              onPress={() => {
                setError(null)
                setRespuestas((actual) => ({ ...actual, [campo]: r.valor }))
              }}
            >
              {r.texto}
            </Chip>
          ))}
        </GrupoOpciones>
      ))}
      <Campo
        etiqueta="Oclusión"
        placeholder="Por ejemplo: mordida abierta"
        autoCapitalize="sentences"
        autoCorrect
        maxLength={200}
        value={oclusion}
        onChangeText={(texto) => {
          setError(null)
          setOclusion(texto)
        }}
      />
      <Campo
        etiqueta="Observaciones"
        ayuda='Lo que abarca varias piezas, como "cálculo abundante de 33 a 43".'
        multiline
        autoCapitalize="sentences"
        autoCorrect
        maxLength={2000}
        value={observaciones}
        onChangeText={(texto) => {
          setError(null)
          setObservaciones(texto)
        }}
      />
    </FormularioModal>
  )
}
