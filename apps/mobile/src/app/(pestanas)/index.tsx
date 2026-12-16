import {
  esFechaValida,
  fechaEnZona,
  formatearDiaLargo,
  sumarDias,
  ZONA_LA_PAZ,
  type Fecha,
} from '@dental/core'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BloqueCita } from '@/componentes/bloque-cita'
import { Boton } from '@/componentes/boton'
import { BotonIcono } from '@/componentes/boton-icono'
import { BotonSalir } from '@/componentes/boton-salir'
import {
  CalendarDotsIcon,
  CalendarPlusIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from '@/componentes/iconos'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaDia, queryClient } from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, TOQUE_MINIMO, tipografia } from '@/tema'

const hoyEnLaPaz = () => fechaEnZona(new Date(), ZONA_LA_PAZ)

/** Agenda del día: la vista del celular (0009), con las citas de todos los lugares. */
export default function Agenda() {
  // El día va en la ruta (?fecha=…): así, al volver de «Agendar», se ve el día de la cita nueva.
  const { fecha: fechaPedida } = useLocalSearchParams<{ fecha?: string }>()
  const hoy = hoyEnLaPaz()
  const fecha: Fecha = fechaPedida && esFechaValida(fechaPedida) ? fechaPedida : hoy
  const setFecha = (otra: Fecha) => router.setParams({ fecha: otra })
  // Mientras llega otro día, se sigue viendo el anterior (atenuado).
  const dia = useQuery({ ...consultaDia(fecha), placeholderData: keepPreviousData })
  const cargandoOtro = dia.isPlaceholderData

  // El día anterior y el siguiente quedan listos: moverse es instantáneo.
  useEffect(() => {
    if (cargandoOtro) return
    for (const otra of [sumarDias(fecha, -1), sumarDias(fecha, 1)]) {
      void queryClient.prefetchQuery(consultaDia(otra))
    }
  }, [fecha, cargandoOtro])

  return (
    <SafeAreaView edges={['top']} style={estilos.pantalla}>
      <ScrollView
        contentContainerStyle={estilos.contenido}
        refreshControl={
          <RefreshControl
            refreshing={dia.isRefetching && !cargandoOtro}
            onRefresh={() => void dia.refetch()}
            colors={[colores.texto]}
          />
        }
      >
        <View style={estilos.barra}>
          <View style={estilos.flechas}>
            <BotonIcono etiqueta="Día anterior" onPress={() => setFecha(sumarDias(fecha, -1))}>
              <CaretLeftIcon color={colores.texto} size={20} weight="bold" />
            </BotonIcono>
            <BotonIcono etiqueta="Día siguiente" onPress={() => setFecha(sumarDias(fecha, 1))}>
              <CaretRightIcon color={colores.texto} size={20} weight="bold" />
            </BotonIcono>
            {fecha !== hoy && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setFecha(hoy)}
                style={estilos.hoy}
              >
                <Text style={[tipografia.chico, { fontFamily: fuentes.medio }]}>Hoy</Text>
              </Pressable>
            )}
          </View>
          <BotonSalir />
        </View>

        <Text accessibilityRole="header" style={estilos.titulo}>
          {formatearDiaLargo(fecha)}
        </Text>
        {fecha === hoy && <Text style={estilos.subtitulo}>Hoy</Text>}

        {dia.isError ? (
          <MensajeError>
            No pudimos leer la agenda. Tira hacia abajo para intentar de nuevo.
          </MensajeError>
        ) : !dia.data ? (
          <View accessibilityLabel="Cargando la agenda" style={estilos.lista}>
            <Esqueleto alto={96} />
            <Esqueleto alto={96} />
            <Esqueleto alto={96} />
          </View>
        ) : dia.data.length === 0 ? (
          <View style={estilos.vacio}>
            <CalendarDotsIcon color={colores.textoSecundario} size={24} weight="bold" />
            <Text style={[tipografia.texto, { textAlign: 'center' }]}>No hay citas este día.</Text>
          </View>
        ) : (
          <View style={[estilos.lista, cargandoOtro && { opacity: 0.6 }]}>
            {dia.data.map((cita) => (
              <BloqueCita
                key={cita.id}
                cita={cita}
                onPress={() =>
                  router.push({ pathname: '/cita/[id]', params: { id: cita.id, fecha } })
                }
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Fijo abajo, encima de la barra de pestañas, como en la web en el celular. */}
      <View style={estilos.agendar}>
        <Boton
          onPress={() => router.push({ pathname: '/agendar', params: { fecha } })}
          icono={(color) => <CalendarPlusIcon color={color} size={20} weight="bold" />}
        >
          Agendar
        </Boton>
      </View>
    </SafeAreaView>
  )
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: MARGEN, paddingTop: 8, gap: 16, paddingBottom: 88 },
  agendar: { position: 'absolute', left: MARGEN, right: MARGEN, bottom: 12 },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flechas: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hoy: {
    minHeight: TOQUE_MINIMO,
    paddingHorizontal: 16,
    marginLeft: 4,
    borderRadius: radios.campo,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.superficie,
    justifyContent: 'center',
  },
  titulo: { ...tipografia.tituloPagina, color: colores.texto },
  subtitulo: { ...tipografia.chico, color: colores.textoSecundario, marginTop: -12 },
  lista: { gap: 12 },
  vacio: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colores.bordeCampo,
  },
})
