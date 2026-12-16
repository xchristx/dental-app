import {
  calcularIndices,
  estadoOdontograma,
  fechasDelOdontograma,
  registrosAlDia,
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
  abrirPieza,
  Grafico,
  Indices,
  Leyenda,
  LineaDeTiempo,
  PlanDeTratamiento,
  SeccionExamenBucal,
  Tabla,
} from '@/componentes/odontograma'
import { usePincel } from '@/componentes/pincel'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaFicha, consultaOdontograma } from '@/lib/consultas'
import { colores, MARGEN, tipografia } from '@/tema'

type Vista = 'tabla' | 'grafico'

/**
 * Odontograma de un paciente (0020, 0045): índices, la tabla o el gráfico,
 * el plan de tratamiento y el examen bucal. Tocar una pieza abre lo
 * registrado en ella; con el pincel, la marca (0047). La línea de tiempo
 * muestra la boca en un día anterior.
 */
export default function PantallaOdontograma() {
  const { paciente } = useLocalSearchParams<{ paciente: string }>()
  const ficha = useQuery(consultaFicha(paciente))
  const odontograma = useQuery(consultaOdontograma(paciente))
  // La ruedita solo cuando ella tira para refrescar: con el pincel, cada
  // toque guarda y refresca, y no tiene que aparecer arriba cada vez.
  const [tirando, setTirando] = useState(false)

  return (
    <ScrollView
      contentContainerStyle={estilos.contenido}
      refreshControl={
        <RefreshControl
          refreshing={tirando}
          onRefresh={() => {
            setTirando(true)
            void odontograma.refetch().finally(() => setTirando(false))
          }}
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
  // Ver la boca en un día anterior (0047): solo para mirar. null es hoy.
  const fechas = fechasDelOdontograma([...datos.registros, ...datos.rx, ...datos.examenes])
  const [dia, setDia] = useState<string | null>(null)
  const ultimo = fechas.at(-1)
  const pasado = dia !== null && ultimo !== undefined && dia < ultimo ? dia : null
  const registros = pasado ? registrosAlDia(datos.registros, pasado) : datos.registros
  // Radiografías tomadas (0023), hasta el día que se mira.
  const rxPorPieza = new Map<number, RadiografiaOdontograma[]>()
  for (const r of pasado ? registrosAlDia(datos.rx, pasado) : datos.rx) {
    rxPorPieza.set(r.pieza, [...(rxPorPieza.get(r.pieza) ?? []), r])
  }
  // Los hallazgos ya tratados no se dibujan ni cuentan: queda lo realizado (0021).
  const { vigentes, pendientes } = estadoOdontograma(registros, datos.codigos)
  const indices = calcularIndices(vigentes, datos.codigos)
  const porPieza = new Map<number, RegistroOdontograma[]>()
  for (const r of vigentes) porPieza.set(r.pieza, [...(porPieza.get(r.pieza) ?? []), r])
  // El pincel trabaja sobre el gráfico (0047).
  const pincel = usePincel({
    codigos: datos.codigos,
    pacienteId,
    organizacionId: datos.organizacionId,
    onActivar: () => setVista('grafico'),
  })
  const vistaProps = { porPieza, rxPorPieza, codigos }

  return (
    <>
      <Indices indices={indices} />
      <View style={estilos.controles}>
        <View style={{ flex: 1 }}>
          <Segmentado
            etiqueta="Vista"
            valor={vista}
            onCambiar={setVista}
            opciones={[
              { valor: 'tabla', texto: 'Tabla' },
              { valor: 'grafico', texto: 'Gráfico' },
            ]}
          />
        </View>
        {!pasado && pincel.boton}
      </View>
      <Leyenda />
      {fechas.length > 1 && (
        <LineaDeTiempo
          fechas={fechas}
          dia={pasado}
          onCambiar={(nuevo) => {
            setDia(nuevo)
            // Mirar otro día no deja el pincel encendido.
            if (nuevo) pincel.terminar()
          }}
        />
      )}
      {!pasado && pincel.barra}
      {vista === 'grafico' ? (
        <Grafico
          {...vistaProps}
          onElegir={
            pasado
              ? null
              : ([p]) => {
                  if (p === undefined) return
                  if (pincel.activo) pincel.tocar(p)
                  else abrirPieza(pacienteId, [p])
                }
          }
        />
      ) : (
        <Tabla
          {...vistaProps}
          onElegir={pasado ? null : (piezas) => abrirPieza(pacienteId, piezas)}
        />
      )}
      {pincel.estado}
      {!pasado && !pincel.activo && (
        <Text style={estilos.secundario}>
          Toca una pieza para ver lo registrado o agregar algo.
        </Text>
      )}
      <PlanDeTratamiento
        pacienteId={pacienteId}
        pendientes={pendientes}
        codigos={codigos}
        dia={pasado}
      />
      <SeccionExamenBucal pacienteId={pacienteId} examenes={datos.examenes} dia={pasado} />
      {pincel.hoja}
    </>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 16, paddingBottom: 32 },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  controles: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
