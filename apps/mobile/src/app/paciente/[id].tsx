import {
  edad,
  fechaEnZona,
  formatearDiaLargo,
  formatearHora,
  puntualidad,
  telefonoParaWhatsApp,
  textoPuntualidad,
  ZONA_LA_PAZ,
} from '@dental/core'
import type { CitaDelPaciente } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SeccionArchivos } from '@/componentes/archivos'
import { Badge } from '@/componentes/bloque-cita'
import { Boton } from '@/componentes/boton'
import { GuardarCelular } from '@/componentes/guardar-celular'
import {
  AvisoAlergias,
  SeccionAnamnesis,
  SeccionDerivaciones,
  SeccionEvolucion,
} from '@/componentes/historia'
import { ResumenOdontograma } from '@/componentes/odontograma'
import { SeccionPagos } from '@/componentes/pagos'
import { BotonIcono } from '@/componentes/boton-icono'
import { PencilSimpleIcon, PhoneIcon, WhatsappLogoIcon } from '@/componentes/iconos'
import { Esqueleto, MensajeError, Monograma } from '@/componentes/varios'
import { consultaFicha, consultaHistoria } from '@/lib/consultas'
import { badges, colores, fuentes, MARGEN, radios, tipografia } from '@/tema'

/** Ficha básica del paciente: sus datos, cómo suele llegar y sus citas. */
export default function Paciente() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const ficha = useQuery(consultaFicha(id))
  const historia = useQuery(consultaHistoria(id))

  if (ficha.isPending) {
    return (
      <View style={[estilos.contenido, { gap: 12 }]}>
        <Esqueleto alto={64} />
        <Esqueleto alto={120} />
      </View>
    )
  }
  if (ficha.isError || !ficha.data) {
    return (
      <View style={estilos.contenido}>
        <MensajeError>
          {ficha.isError ? 'No pudimos leer la ficha.' : 'No encontramos ese paciente.'}
        </MensajeError>
      </View>
    )
  }

  const p = ficha.data
  const hoy = fechaEnZona(new Date(), ZONA_LA_PAZ)
  const anios = edad(p.fechaNacimiento, hoy)
  const llega = puntualidad(p.citas.filter((c) => c.estado === 'atendida'))
  const whatsapp = telefonoParaWhatsApp(p.telefono)

  return (
    <ScrollView contentContainerStyle={estilos.contenido}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <BotonIcono
              etiqueta="Editar paciente"
              sinBorde
              onPress={() => router.push({ pathname: '/editar-paciente', params: { id: p.id } })}
            >
              <PencilSimpleIcon color={colores.texto} size={20} weight="bold" />
            </BotonIcono>
          ),
        }}
      />
      <View style={estilos.encabezado}>
        <Monograma nombre={p.nombre} grande />
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            accessibilityRole="header"
            style={[tipografia.tituloPagina, { color: colores.texto }]}
          >
            {p.nombre}
          </Text>
          {anios !== null && <Text style={estilos.secundario}>{anios} años</Text>}
          {llega && <Text style={estilos.secundario}>{textoPuntualidad(llega.llegada)}</Text>}
        </View>
      </View>

      {historia.data && <AvisoAlergias anamnesis={historia.data.anamnesis} />}

      {!p.telefono && (
        <GuardarCelular
          pacienteId={p.id}
          ayuda="Para llamarle o enviarle recordatorios por WhatsApp."
        />
      )}

      {p.telefono && (
        <View style={estilos.grupo}>
          <Text style={estilos.subtitulo}>Celular</Text>
          <Text style={[tipografia.texto, { fontVariant: ['tabular-nums'] }]}>{p.telefono}</Text>
          <View style={estilos.fila}>
            <View style={{ flex: 1 }}>
              <Boton
                variante="secundario"
                onPress={() => void Linking.openURL(`tel:${p.telefono}`)}
                icono={(color) => <PhoneIcon color={color} size={20} weight="bold" />}
              >
                Llamar
              </Boton>
            </View>
            {whatsapp && (
              <View style={{ flex: 1 }}>
                <Boton
                  variante="secundario"
                  onPress={() => void Linking.openURL(`https://wa.me/${whatsapp}`)}
                  icono={(color) => <WhatsappLogoIcon color={color} size={20} weight="bold" />}
                >
                  WhatsApp
                </Boton>
              </View>
            )}
          </View>
        </View>
      )}

      <View style={estilos.grupo}>
        <Text accessibilityRole="header" style={estilos.subtitulo}>
          Citas
        </Text>
        {p.citas.length === 0 ? (
          <Text style={estilos.secundario}>Todavía no tiene citas.</Text>
        ) : (
          <View style={estilos.lista}>
            {p.citas.map((c) => (
              <FilaCita key={c.id} cita={c} />
            ))}
          </View>
        )}
      </View>

      {historia.isError ? (
        <MensajeError>No pudimos leer la historia clínica. Revisa tu conexión.</MensajeError>
      ) : historia.data ? (
        <>
          <SeccionAnamnesis pacienteId={p.id} anamnesis={historia.data.anamnesis} />
          <ResumenOdontograma pacienteId={p.id} />
          <SeccionEvolucion
            pacienteId={p.id}
            evoluciones={historia.data.evoluciones}
            citas={p.citas}
          />
          <SeccionDerivaciones pacienteId={p.id} derivaciones={historia.data.derivaciones} />
        </>
      ) : (
        <Esqueleto alto={160} />
      )}
      <SeccionPagos pacienteId={p.id} />
      <SeccionArchivos pacienteId={p.id} />
    </ScrollView>
  )
}

function FilaCita({ cita }: { cita: CitaDelPaciente }) {
  const badge = badges[cita.estado]
  const cancelada = cita.estado === 'cancelada'
  return (
    <View style={[estilos.cita, cancelada && { opacity: 0.5 }]}>
      <View style={estilos.filaCita}>
        <Text style={[tipografia.chico, { fontFamily: fuentes.medio }]}>
          {formatearDiaLargo(fechaEnZona(cita.inicio, ZONA_LA_PAZ))} ·{' '}
          {formatearHora(cita.inicio, ZONA_LA_PAZ)}
        </Text>
        {badge && <Badge {...badge} />}
      </View>
      <Text style={[estilos.secundario, cancelada && { textDecorationLine: 'line-through' }]}>
        {cita.tipo ?? 'Cita'} · {cita.lugar} · {cita.profesional}
        {cita.reagendada ? ' · Reagendada' : ''}
      </Text>
    </View>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 24 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  grupo: { gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: colores.borde },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  fila: { flexDirection: 'row', gap: 8 },
  lista: { gap: 8 },
  cita: {
    gap: 4,
    padding: 12,
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  filaCita: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
})
