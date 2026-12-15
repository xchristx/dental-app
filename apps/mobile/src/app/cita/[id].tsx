import {
  calcularLlegada,
  enlaceWhatsApp,
  estadosSiguientes,
  formatearDiaLargo,
  formatearHora,
  formatearLlegada,
  mensajeRecordatorio,
  puedeEnviarRecordatorio,
  ZONA_LA_PAZ,
  type EstadoCita,
} from '@dental/core'
import type { ResultadoCita } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Badge } from '@/componentes/bloque-cita'
import { Boton } from '@/componentes/boton'
import { GuardarCelular } from '@/componentes/guardar-celular'
import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  ProhibitIcon,
  UserCheckIcon,
  WhatsappLogoIcon,
} from '@/componentes/iconos'
import { MensajeError } from '@/componentes/varios'
import { cambiarEstado, consultaDia, recordatorioEnviado } from '@/lib/consultas'
import { badges, colores, lugares, MARGEN, tipografia } from '@/tema'

const DESHACER: Record<EstadoCita, string> = {
  agendada: '',
  confirmada: 'Quitar la confirmación',
  atendida: 'Deshacer «Llegó»',
  no_asistio: 'Deshacer «No asistió»',
  cancelada: 'Deshacer la cancelación',
}

/**
 * Detalle de una cita, en hoja inferior. Usa las citas del día que ya se
 * leyeron para la agenda: abrirlo no va al servidor. Lo frecuente primero:
 * "Llegó" (0005).
 */
export default function DetalleCita() {
  const { id, fecha } = useLocalSearchParams<{ id: string; fecha: string }>()
  const dia = useQuery(consultaDia(fecha))
  const cita = dia.data?.find((c) => c.id === id)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<string | null>(null)
  const [confirmarCancelacion, setConfirmarCancelacion] = useState(false)

  if (!cita) {
    return (
      <View style={estilos.contenido}>
        {dia.isPending ? null : <MensajeError>No encontramos esa cita.</MensajeError>}
      </View>
    )
  }

  const esBloqueo = cita.paciente === null
  const ahora = new Date()
  // Los botones dependen de la hora (0013): "No asistió" recién desde la hora de la cita.
  const siguientes = estadosSiguientes(cita.estado, esBloqueo, {
    inicio: cita.inicio,
    ahora,
    zona: ZONA_LA_PAZ,
  })
  const lugar = lugares[cita.lugar.color]
  const badge = badges[cita.estado]
  const horario = `${formatearHora(cita.inicio, ZONA_LA_PAZ)} – ${formatearHora(cita.fin, ZONA_LA_PAZ)}`
  const puedeRecordar = !esBloqueo && puedeEnviarRecordatorio(cita.estado, cita.inicio, ahora)
  const enlace =
    puedeRecordar && cita.paciente
      ? enlaceWhatsApp(
          cita.telefono,
          mensajeRecordatorio({
            paciente: cita.paciente,
            tipo: cita.tipo,
            lugar: cita.lugar.nombre,
            inicio: cita.inicio,
            zona: ZONA_LA_PAZ,
          }),
        )
      : null

  async function ejecutar(clave: string, accion: () => Promise<ResultadoCita>) {
    setError(null)
    setPendiente(clave)
    const resultado = await accion()
    setPendiente(null)
    if (!resultado.ok) setError(resultado.error)
    else setConfirmarCancelacion(false)
  }

  const cambiarA = (estado: EstadoCita) => ejecutar(estado, () => cambiarEstado(cita.id, estado))

  const enviarRecordatorio = async (url: string) => {
    // WhatsApp se abre con el mensaje escrito; ella lo envía desde ahí.
    await Linking.openURL(url)
    await ejecutar('recordatorio', () => recordatorioEnviado(cita.id))
  }

  const ocupado = pendiente !== null

  return (
    <ScrollView contentContainerStyle={estilos.contenido}>
      <View style={estilos.encabezado}>
        <Text style={estilos.fecha}>
          {formatearDiaLargo(fecha)} · {horario}
        </Text>
        <Text accessibilityRole="header" style={[tipografia.tituloHoja, { color: colores.texto }]}>
          {esBloqueo ? (cita.nota ?? 'Ocupada') : cita.paciente}
        </Text>
        <Text style={[tipografia.chico, { color: lugar.texto }]}>
          {esBloqueo ? 'Bloqueo' : (cita.tipo ?? 'Cita')} · {cita.lugar.nombre}
        </Text>
        <Text style={estilos.secundario}>
          {cita.profesional}
          {cita.especialidad ? ` · ${cita.especialidad}` : ''}
        </Text>
        {badge && (
          <View style={{ flexDirection: 'row' }}>
            <Badge {...badge} />
          </View>
        )}
        {cita.estado === 'atendida' && cita.llegada && (
          <Text style={estilos.secundario}>
            {formatearLlegada(calcularLlegada(cita.inicio, cita.llegada))} (
            {formatearHora(cita.llegada, ZONA_LA_PAZ)})
          </Text>
        )}
        {!esBloqueo && cita.nota && <Text style={tipografia.texto}>{cita.nota}</Text>}
      </View>

      {error && <MensajeError>{error}</MensajeError>}

      <View style={estilos.grupo}>
        {siguientes.includes('atendida') && (
          <Boton
            cargando={pendiente === 'atendida'}
            deshabilitado={ocupado}
            onPress={() => void cambiarA('atendida')}
            icono={(color) => <UserCheckIcon color={color} size={20} weight="bold" />}
          >
            Llegó
          </Boton>
        )}
        {(siguientes.includes('confirmada') || siguientes.includes('no_asistio')) && (
          <View style={estilos.fila}>
            {siguientes.includes('confirmada') && (
              <View style={{ flex: 1 }}>
                <Boton
                  variante="secundario"
                  cargando={pendiente === 'confirmada'}
                  deshabilitado={ocupado}
                  onPress={() => void cambiarA('confirmada')}
                  icono={(color) => <CheckIcon color={color} size={20} weight="bold" />}
                >
                  Confirmó
                </Boton>
              </View>
            )}
            {siguientes.includes('no_asistio') && (
              <View style={{ flex: 1 }}>
                <Boton
                  variante="secundario"
                  cargando={pendiente === 'no_asistio'}
                  deshabilitado={ocupado}
                  onPress={() => void cambiarA('no_asistio')}
                >
                  No asistió
                </Boton>
              </View>
            )}
          </View>
        )}
      </View>

      {puedeRecordar && (
        <View style={estilos.grupo}>
          {enlace ? (
            <Boton
              variante="secundario"
              cargando={pendiente === 'recordatorio'}
              deshabilitado={ocupado}
              onPress={() => void enviarRecordatorio(enlace)}
              icono={(color) => <WhatsappLogoIcon color={color} size={20} weight="bold" />}
            >
              {cita.recordatorioEnviado ? 'Enviar otro recordatorio' : 'Enviar recordatorio'}
            </Boton>
          ) : cita.pacienteId ? (
            <GuardarCelular
              pacienteId={cita.pacienteId}
              ayuda="Para enviarle un recordatorio por WhatsApp, guarda su celular."
            />
          ) : null}
        </View>
      )}

      {/* Deshacer y cancelar, al final y con menos peso visual. */}
      <View style={estilos.grupo}>
        {siguientes.includes('agendada') && (
          <Boton
            variante="fantasma"
            cargando={pendiente === 'agendada'}
            deshabilitado={ocupado}
            onPress={() => void cambiarA('agendada')}
            icono={(color) => <ArrowCounterClockwiseIcon color={color} size={20} weight="bold" />}
          >
            {cita.estado === 'cancelada' && esBloqueo
              ? 'Volver a activar el bloqueo'
              : DESHACER[cita.estado]}
          </Boton>
        )}
        {siguientes.includes('cancelada') &&
          (confirmarCancelacion ? (
            <View style={estilos.confirmar}>
              <Text style={[tipografia.chico, { color: colores.peligro }]}>
                {esBloqueo
                  ? '¿Cancelar el bloqueo? El horario queda libre.'
                  : '¿Cancelar la cita? Queda en el historial como cancelada y el horario queda libre.'}
              </Text>
              <View style={estilos.fila}>
                <View style={{ flex: 1 }}>
                  <Boton
                    variante="secundario"
                    deshabilitado={ocupado}
                    onPress={() => setConfirmarCancelacion(false)}
                  >
                    No
                  </Boton>
                </View>
                <View style={{ flex: 1 }}>
                  <Boton
                    variante="peligro"
                    cargando={pendiente === 'cancelada'}
                    deshabilitado={ocupado}
                    onPress={() => void cambiarA('cancelada')}
                  >
                    Sí, cancelar
                  </Boton>
                </View>
              </View>
            </View>
          ) : (
            <Boton
              variante="fantasmaPeligro"
              deshabilitado={ocupado}
              onPress={() => setConfirmarCancelacion(true)}
              icono={(color) => <ProhibitIcon color={color} size={20} weight="bold" />}
            >
              {esBloqueo ? 'Cancelar bloqueo' : 'Cancelar cita'}
            </Boton>
          ))}
      </View>

      {cita.pacienteId && (
        <Boton
          variante="secundario"
          onPress={() => {
            const pacienteId = cita.pacienteId
            if (!pacienteId) return
            router.back()
            router.push({ pathname: '/paciente/[id]', params: { id: pacienteId } })
          }}
        >
          Ver ficha del paciente
        </Boton>
      )}
    </ScrollView>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, paddingTop: 24, gap: 20 },
  encabezado: { gap: 6 },
  fecha: { ...tipografia.chico, color: colores.textoSecundario, fontVariant: ['tabular-nums'] },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  grupo: { gap: 8 },
  fila: { flexDirection: 'row', gap: 8 },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colores.peligroFondo,
  },
})
