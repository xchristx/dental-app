import {
  calcularLlegada,
  enlaceWhatsApp,
  estadosSiguientes,
  fechaEnZona,
  formatearDiaLargo,
  formatearHora,
  formatearLlegada,
  mensajeRecordatorio,
  puedeEditar,
  puedeEnviarRecordatorio,
  puedeReagendar,
  ZONA_LA_PAZ,
  type EstadoCita,
} from '@dental/core'
import type { ResultadoCita } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Badge } from '@/componentes/bloque-cita'
import { Boton } from '@/componentes/boton'
import { GuardarCelular } from '@/componentes/guardar-celular'
import { AvisoAlergias, EvolucionDeLaCita } from '@/componentes/historia'
import { AvisoLlegadaTarde, CorregirLlegada } from '@/componentes/llegada'
import {
  ArrowCounterClockwiseIcon,
  ArrowRightIcon,
  CalendarPlusIcon,
  CheckIcon,
  PencilSimpleIcon,
  ProhibitIcon,
  UserCheckIcon,
  WhatsappLogoIcon,
} from '@/componentes/iconos'
import { MensajeError } from '@/componentes/varios'
import {
  cambiarEstado,
  consultaDia,
  consultaEnlaces,
  consultaHistoria,
  consultaOpciones,
  recordatorioEnviado,
} from '@/lib/consultas'
import { useSesion } from '@/lib/sesion'
import { badges, colores, lugares, MARGEN, radios, TOQUE_MINIMO, tipografia } from '@/tema'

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
  // De qué cita viene y a cuál se reagendó (0012), para todas las del día.
  const enlaces = useQuery(consultaEnlaces(fecha, dia.data))
  // Lugares y profesionales, para ver a quién atrasa una llegada tarde (0013).
  const opciones = useQuery(consultaOpciones())
  // Alergias y evolución del paciente (0018): la misma consulta que usa la ficha.
  const pacienteId = cita?.pacienteId ?? null
  const historia = useQuery({ ...consultaHistoria(pacienteId ?? ''), enabled: pacienteId !== null })
  const { sesion } = useSesion()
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
  const enlacesCita = enlaces.data?.[cita.id]
  // Una cita ya reagendada queda como historial: los cambios se hacen en la nueva.
  const reagendada = (enlacesCita?.hacia ?? null) !== null
  // Hasta saber si ya se reagendó, no se ofrece reagendar ni editar.
  const enlacesListos = enlacesCita !== undefined
  // Los botones dependen de la hora (0013): "No asistió" recién desde la hora de la cita.
  const siguientes = reagendada
    ? []
    : estadosSiguientes(cita.estado, esBloqueo, {
        inicio: cita.inicio,
        ahora,
        zona: ZONA_LA_PAZ,
      })
  const sePuedeReagendar =
    enlacesListos && puedeReagendar({ estado: cita.estado, esBloqueo }, reagendada)
  const sePuedeEditar = enlacesListos && !reagendada && puedeEditar(cita.estado)
  const yaNoOcupa = cita.estado === 'no_asistio' || cita.estado === 'cancelada'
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

  // Editar corrige un error (otra hora, otro lugar); reagendar es cuando el paciente cambia (0036).
  const abrir = (accion: 'reagendar' | 'editar') =>
    router.push({ pathname: '/agendar', params: { accion, cita: cita.id, dia: fecha } })
  const botonReagendar = sePuedeReagendar && (
    <Boton
      // Si no vino o se canceló, lo siguiente es reagendar: va como botón principal.
      variante={yaNoOcupa ? 'principal' : 'secundario'}
      deshabilitado={ocupado}
      onPress={() => abrir('reagendar')}
      icono={(color) => <CalendarPlusIcon color={color} size={20} weight="bold" />}
    >
      Reagendar
    </Boton>
  )
  const botonEditar = sePuedeEditar && (
    <Boton
      variante="secundario"
      deshabilitado={ocupado}
      onPress={() => abrir('editar')}
      icono={(color) => <PencilSimpleIcon color={color} size={20} weight="bold" />}
    >
      Editar
    </Boton>
  )

  return (
    <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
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
        {cita.finPrevisto && (
          <Text style={estilos.secundario}>
            Se extendió por la llegada tarde. El fin acordado era a las{' '}
            {formatearHora(cita.finPrevisto, ZONA_LA_PAZ)}.
          </Text>
        )}
        {!esBloqueo && cita.nota && <Text style={tipografia.texto}>{cita.nota}</Text>}
      </View>

      {/* Lo primero que hay que saber antes de atender. */}
      {historia.data && <AvisoAlergias anamnesis={historia.data.anamnesis} />}

      {(enlacesCita?.desde || enlacesCita?.hacia) && (
        <View style={estilos.grupo}>
          {enlacesCita.desde && <EnlaceCita texto="Reagendada desde" destino={enlacesCita.desde} />}
          {enlacesCita.hacia && <EnlaceCita texto="Reagendada para" destino={enlacesCita.hacia} />}
        </View>
      )}

      {error && <MensajeError>{error}</MensajeError>}

      {/* Llegó tarde: qué pasa si se atiende completa (0013). */}
      {!reagendada && opciones.data && dia.data && (
        <AvisoLlegadaTarde
          cita={cita}
          citasDelDia={dia.data}
          opciones={opciones.data}
          pendiente={pendiente}
          ejecutar={ejecutar}
        />
      )}

      {yaNoOcupa && botonReagendar}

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
        {botonEditar && !yaNoOcupa && botonReagendar ? (
          <View style={estilos.fila}>
            <View style={{ flex: 1 }}>{botonEditar}</View>
            <View style={{ flex: 1 }}>{botonReagendar}</View>
          </View>
        ) : (
          botonEditar || (!yaNoOcupa && botonReagendar)
        )}
      </View>

      {cita.estado === 'atendida' && cita.pacienteId && historia.data && (
        <EvolucionDeLaCita
          evoluciones={historia.data.evoluciones.filter((e) => e.citaId === cita.id)}
          usuarioId={sesion?.user.id ?? null}
          onEscribir={(evolucion) =>
            router.push({
              pathname: '/evolucion',
              params: {
                paciente: cita.pacienteId ?? '',
                cita: cita.id,
                dia: fecha,
                ...(evolucion && { evolucion: evolucion.id }),
              },
            })
          }
        />
      )}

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

      {cita.estado === 'atendida' && cita.llegada && (
        // Al guardar otra hora, el campo vuelve a empezar con la guardada.
        <CorregirLlegada key={cita.llegada.getTime()} cita={{ ...cita, llegada: cita.llegada }} />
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

/** La cita de la que viene o a la que se reagendó. Tocarla abre su detalle. */
function EnlaceCita({ texto, destino }: { texto: string; destino: { id: string; inicio: Date } }) {
  const fecha = fechaEnZona(destino.inicio, ZONA_LA_PAZ)
  const cuando = `${formatearDiaLargo(fecha)} · ${formatearHora(destino.inicio, ZONA_LA_PAZ)}`
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${texto}: ${cuando}`}
      onPress={() => router.replace({ pathname: '/cita/[id]', params: { id: destino.id, fecha } })}
      style={({ pressed }) => [estilos.enlace, pressed && { backgroundColor: colores.muted }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={estilos.secundario}>{texto}</Text>
        <Text style={[tipografia.texto, { fontVariant: ['tabular-nums'] }]}>{cuando}</Text>
      </View>
      <ArrowRightIcon color={colores.texto} size={20} weight="bold" />
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, paddingTop: 24, gap: 20 },
  encabezado: { gap: 6 },
  fecha: { ...tipografia.chico, color: colores.textoSecundario, fontVariant: ['tabular-nums'] },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  grupo: { gap: 8 },
  fila: { flexDirection: 'row', gap: 8 },
  enlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: TOQUE_MINIMO,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.campo,
  },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colores.peligroFondo,
  },
})
