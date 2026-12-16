import {
  calcularIndices,
  estadoOdontograma,
  type RadiografiaOdontograma,
  type RegistroOdontograma,
} from '@dental/core'
import type { Odontograma } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Segmentado } from '@/componentes/opciones'
import {
  Grafico,
  Indices,
  Leyenda,
  PlanDeTratamiento,
  SeccionExamenBucal,
  Tabla,
} from '@/componentes/odontograma'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaFicha, consultaOdontograma } from '@/lib/consultas'
import { colores, MARGEN, tipografia } from '@/tema'

type Vista = 'tabla' | 'grafico'

/**
 * Odontograma de un paciente (0020, 0045): índices, la tabla o el gráfico,
 * el plan de tratamiento y el examen bucal. Tocar una pieza abre lo
 * registrado en ella.
 */
export default function PantallaOdontograma() {
  const { paciente } = useLocalSearchParams<{ paciente: string }>()
  const ficha = useQuery(consultaFicha(paciente))
  const odontograma = useQuery(consultaOdontograma(paciente))

  return (
    <ScrollView
      contentContainerStyle={estilos.contenido}
      refreshControl={
        <RefreshControl
          refreshing={odontograma.isRefetching}
          onRefresh={() => void odontograma.refetch()}
        />
      }
    >
      <Text accessibilityRole="header" style={[tipografia.tituloPagina, { color: colores.texto }]}>
        {ficha.data?.nombre ?? 'Odontograma'}
      </Text>
      {odontograma.isError ? (
        <MensajeError>No pudimos leer el odontograma. Revisa tu conexión.</MensajeError>
      ) : odontograma.data === null ? (
        <MensajeError>No encontramos ese paciente.</MensajeError>
      ) : odontograma.data ? (
        <Contenido pacienteId={paciente} datos={odontograma.data} />
      ) : (
        <>
          <Esqueleto alto={20} />
          <Esqueleto alto={360} />
        </>
      )}
    </ScrollView>
  )
}

function Contenido({ pacienteId, datos }: { pacienteId: string; datos: Odontograma }) {
  // Como la web en pantallas angostas: la tabla primero, con filas grandes para el dedo.
  const [vista, setVista] = useState<Vista>('tabla')
  const codigos = new Map(datos.codigos.map((c) => [c.id, c]))
  const rxPorPieza = new Map<number, RadiografiaOdontograma[]>()
  for (const r of datos.rx) rxPorPieza.set(r.pieza, [...(rxPorPieza.get(r.pieza) ?? []), r])
  // Los hallazgos ya tratados no se dibujan ni cuentan: queda lo realizado (0021).
  const { vigentes, pendientes } = estadoOdontograma(datos.registros, datos.codigos)
  const indices = calcularIndices(vigentes, datos.codigos)
  const porPieza = new Map<number, RegistroOdontograma[]>()
  for (const r of vigentes) porPieza.set(r.pieza, [...(porPieza.get(r.pieza) ?? []), r])
  const vistaProps = { pacienteId, porPieza, rxPorPieza, codigos }

  return (
    <>
      <Indices indices={indices} />
      <Segmentado
        etiqueta="Vista"
        valor={vista}
        onCambiar={setVista}
        opciones={[
          { valor: 'tabla', texto: 'Tabla' },
          { valor: 'grafico', texto: 'Gráfico' },
        ]}
      />
      <Leyenda />
      {vista === 'grafico' ? <Grafico {...vistaProps} /> : <Tabla {...vistaProps} />}
      <Text style={estilos.secundario}>Toca una pieza para ver lo registrado o agregar algo.</Text>
      <PlanDeTratamiento pacienteId={pacienteId} pendientes={pendientes} codigos={codigos} />
      <SeccionExamenBucal pacienteId={pacienteId} examenes={datos.examenes} />
    </>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 16, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
})
