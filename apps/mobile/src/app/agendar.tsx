import {
  avisosDeCita,
  estadoAlReagendar,
  coincideBusqueda,
  esFechaValida,
  esHoraValida,
  fechaEnZona,
  formatearDiaLargo,
  formatearDuracion,
  formatearHora,
  horasSugeridas,
  huecosLibres,
  instanteLocal,
  lugarSugerido,
  nombreConEspecialidad,
  sumarDias,
  textoDelAviso,
  tipoPorNombre,
  tramosDelDia,
  ZONA_LA_PAZ,
  type Fecha,
  type Hueco,
} from '@dental/core'
import type { CitaAgenda, OpcionesAgendar } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useHeaderHeight } from 'expo-router/react-navigation'
import { useMemo, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { BotonIcono } from '@/componentes/boton-icono'
import { Campo } from '@/componentes/campo'
import {
  CaretLeftIcon,
  CaretRightIcon,
  UserPlusIcon,
  WarningIcon,
  XIcon,
} from '@/componentes/iconos'
import { Chip, GrupoOpciones, Segmentado } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import {
  agendar,
  consultaDia,
  consultaOcupacion,
  consultaOpciones,
  consultaPacientes,
  editar,
  reagendar,
} from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, TOQUE_MINIMO, tipografia } from '@/tema'

const ZONA = ZONA_LA_PAZ

// Las mismas que en la web (apps/web/src/components/agenda/agendar-cita.tsx).
const DURACIONES = [15, 30, 45, 60, 90, 120, 150, 180]

/** Cuántos horarios libres se muestran por lugar. */
const MAX_HORAS_POR_LUGAR = 8

/** «Otro…» en los tipos: se escribe uno que no está (0035). */
const OTRO_TIPO = '__otro'

const ERROR_TIPO = 'Escribe el tipo de cita o elige uno de la lista.'

type Modo = 'paciente' | 'bloqueo'

/**
 * De dónde sale el formulario: una cita nueva, una que se reagenda porque el
 * paciente no puede (0012) o una que se corrige porque se anotó mal (0036).
 */
type Origen = { tipo: 'nueva' } | { tipo: 'reagendar' | 'editar'; cita: CitaAgenda }

interface Formulario {
  id: string
  modo: Modo
  pacienteId: string | null
  pacienteNuevo: { id: string; nombre: string; telefono: string } | null
  busqueda: string
  profesionalId: string
  lugarId: string
  /** Un tipo de la lista, OTRO_TIPO o vacío (sin tipo). */
  tipoCitaId: string
  /** Lo que escribe en «Otro…» y el id con que se crea (fijo, para reintentar sin duplicar). */
  tipoNuevo: { id: string; nombre: string }
  fecha: Fecha
  hora: string
  /** Si eligió la hora o el lugar; si no, se propone el primer horario libre. */
  horaTocada: boolean
  duracionMin: number
  nota: string
}

function formularioInicial(opciones: OpcionesAgendar, fecha: Fecha, origen: Origen): Formulario {
  const tipoNuevo = { id: randomUUID(), nombre: '' }
  if (origen.tipo !== 'nueva') {
    const { cita } = origen
    const editando = origen.tipo === 'editar'
    // Al reagendar cuenta la duración acordada, aunque se haya extendido por una llegada tarde.
    const fin = editando ? cita.fin : (cita.finPrevisto ?? cita.fin)
    return {
      // Al editar, la cita es la misma.
      id: editando ? cita.id : randomUUID(),
      modo: cita.paciente === null ? 'bloqueo' : 'paciente',
      pacienteId: null,
      pacienteNuevo: null,
      busqueda: '',
      profesionalId: cita.profesionalId,
      lugarId: cita.lugarId,
      tipoCitaId: cita.tipoCitaId ?? '',
      tipoNuevo,
      fecha,
      hora: formatearHora(cita.inicio, ZONA),
      // Al editar se muestra la hora que tiene; al reagendar, el primer horario libre.
      horaTocada: editando,
      duracionMin: Math.round((fin.getTime() - cita.inicio.getTime()) / 60_000),
      nota: cita.nota ?? '',
    }
  }
  const tipo = opciones.tiposCita[0]
  const profesionalId = opciones.profesionalPropia ?? opciones.profesionales[0]?.id ?? ''
  return {
    // Los id se generan aquí, así reintentar no duplica nada (0003).
    id: randomUUID(),
    modo: 'paciente',
    pacienteId: null,
    pacienteNuevo: null,
    busqueda: '',
    profesionalId,
    // Donde atiende ese día según su horario (0004); si no tiene, el primero.
    lugarId:
      lugarSugerido(opciones.horarios, profesionalId, fecha, ZONA) ?? opciones.lugares[0]?.id ?? '',
    tipoCitaId: tipo?.id ?? '',
    tipoNuevo,
    fecha,
    hora: '10:00',
    horaTocada: false,
    duracionMin: tipo?.duracionMin ?? 60,
    nota: '',
  }
}

/**
 * Lo que escribe en «Hora» con el teclado numérico: "1430" se ve "14:30".
 * Las horas libres de arriba evitan escribir casi siempre.
 */
function horaEscrita(texto: string): string {
  const cifras = texto.replace(/\D/g, '').slice(0, 4)
  return cifras.length <= 2 ? cifras : `${cifras.slice(0, -2)}:${cifras.slice(-2)}`
}

/** "9:30" → "09:30", para validar y guardar. */
const horaCompleta = (hora: string) => (/^\d:\d{2}$/.test(hora) ? `0${hora}` : hora)

/**
 * Agendar una cita o un bloqueo desde el celular (0039), con los horarios
 * libres del día y los avisos que no bloquean (0004). Los choques los impide
 * Postgres: si pasa, se muestra con quién choca.
 */
export default function Agendar() {
  const params = useLocalSearchParams<{
    fecha?: string
    /** Reagendar o editar la cita `cita`, del día `dia` (desde su detalle). */
    accion?: 'reagendar' | 'editar'
    cita?: string
    dia?: string
  }>()
  const opciones = useQuery(consultaOpciones())
  const hoy = fechaEnZona(new Date(), ZONA)
  const diaCita = params.dia && esFechaValida(params.dia) ? params.dia : hoy
  // La cita sale de la agenda del día, que ya se leyó para abrir su detalle.
  const dia = useQuery({ ...consultaDia(diaCita), enabled: params.cita !== undefined })
  const cita = dia.data?.find((c) => c.id === params.cita)

  const origen: Origen | null =
    params.cita === undefined
      ? { tipo: 'nueva' }
      : cita && (params.accion === 'reagendar' || params.accion === 'editar')
        ? { tipo: params.accion, cita }
        : null
  const fechaInicial =
    origen?.tipo === 'editar'
      ? diaCita
      : origen?.tipo === 'reagendar'
        ? // Empieza en el día de la cita, o en hoy si ese día ya pasó.
          diaCita < hoy
          ? hoy
          : diaCita
        : params.fecha && esFechaValida(params.fecha)
          ? params.fecha
          : hoy
  const noEncontrada = params.cita !== undefined && dia.isSuccess && !cita

  if (!opciones.data || !origen) {
    return (
      <View style={estilos.cargando}>
        {opciones.isError || dia.isError || noEncontrada ? (
          <MensajeError>
            {noEncontrada
              ? 'No encontramos esa cita. Vuelve a la agenda y ábrela otra vez.'
              : 'No pudimos leer los datos para agendar. Revisa tu conexión y vuelve a intentarlo.'}
          </MensajeError>
        ) : (
          <>
            <Esqueleto alto={44} />
            <Esqueleto alto={88} />
            <Esqueleto alto={88} />
          </>
        )}
      </View>
    )
  }
  return <FormularioCita opciones={opciones.data} fechaInicial={fechaInicial} origen={origen} />
}

function FormularioCita({
  opciones,
  fechaInicial,
  origen,
}: {
  opciones: OpcionesAgendar
  fechaInicial: Fecha
  origen: Origen
}) {
  const [form, setForm] = useState(() => formularioInicial(opciones, fechaInicial, origen))
  // Al reagendar o editar, el paciente es el de la cita.
  const citaOrigen = origen.tipo === 'nueva' ? null : origen.cita
  const [error, setError] = useState<string | null>(null)
  const [errorTipo, setErrorTipo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const campoTipoNuevo = useRef<React.ComponentRef<typeof TextInput>>(null)
  const margenes = useSafeAreaInsets()
  const altoEncabezado = useHeaderHeight()

  // La lista de pacientes es la misma de la pestaña Pacientes: si ya se leyó, no se pide otra vez.
  const pacientes = useQuery({
    ...consultaPacientes(),
    enabled: form.modo === 'paciente' && !citaOrigen,
  })
  // Citas del día elegido (de todas las profesionales), para huecos y avisos.
  const ocupacion = useQuery(consultaOcupacion(form.fecha))
  // Sin la ocupación se puede agendar igual; Postgres sigue impidiendo los choques.
  // Al reagendar o editar, el horario de la cita misma queda libre: no cuenta.
  const citasDelDia = useMemo(
    () => ocupacion.data?.filter((c) => c.id !== citaOrigen?.id) ?? (ocupacion.isError ? [] : null),
    [ocupacion.data, ocupacion.isError, citaOrigen?.id],
  )

  // Al cambiar algo, el aviso anterior ya no aplica.
  const cambiar = (cambios: Partial<Formulario>) => {
    setError(null)
    setErrorTipo(false)
    setForm((f) => ({ ...f, ...cambios }))
  }

  const coincidencias = useMemo(() => {
    // "lucia" encuentra a Lucía; "ana per", a Ana Pérez.
    if (form.busqueda.trim().length < 2) return []
    return (pacientes.data ?? [])
      .filter((p) => coincideBusqueda(p.nombre, form.busqueda))
      .slice(0, 6)
  }, [form.busqueda, pacientes.data])
  const pacienteElegido = pacientes.data?.find((p) => p.id === form.pacienteId)

  const duraciones = DURACIONES.includes(form.duracionMin)
    ? DURACIONES
    : [...DURACIONES, form.duracionMin].sort((a, b) => a - b)
  const profesional = opciones.profesionales.find((p) => p.id === form.profesionalId)
  const margenTrasladoMin = profesional?.margenTrasladoMin ?? 30
  const nombreLugar = (id: string) =>
    opciones.lugares.find((l) => l.id === id)?.nombre ?? 'otro lugar'

  const tieneHorario =
    tramosDelDia(opciones.horarios, form.profesionalId, form.fecha, ZONA).length > 0

  const horasLibres = useMemo(() => {
    if (!citasDelDia) return null
    const esHoy = form.fecha === fechaEnZona(new Date(), ZONA)
    const huecos = huecosLibres({
      fecha: form.fecha,
      zona: ZONA,
      profesionalId: form.profesionalId,
      margenTrasladoMin,
      horarios: opciones.horarios,
      lugares: opciones.lugares,
      citas: citasDelDia,
      desde: esHoy ? new Date() : undefined,
    })
    // Agrupadas por lugar, en el orden del día.
    const porLugar = new Map<string, Hueco[]>()
    for (const h of horasSugeridas(huecos, form.duracionMin)) {
      const lista = porLugar.get(h.lugarId) ?? []
      if (lista.length < MAX_HORAS_POR_LUGAR) porLugar.set(h.lugarId, [...lista, h])
    }
    return [...porLugar.entries()]
  }, [citasDelDia, form.fecha, form.profesionalId, form.duracionMin, margenTrasladoMin, opciones])

  // Mientras no elija, se propone el primer horario libre del día.
  const primeraLibre = horasLibres
    ?.flatMap(([, horas]) => horas)
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime())[0]
  const usarSugerida = !form.horaTocada && primeraLibre !== undefined
  const horaFinal = usarSugerida ? formatearHora(primeraLibre.inicio, ZONA) : form.hora
  const lugarFinal = usarSugerida ? primeraLibre.lugarId : form.lugarId
  const horaValida = esHoraValida(horaCompleta(horaFinal))
  const inicio = horaValida ? instanteLocal(form.fecha, horaCompleta(horaFinal), ZONA) : null
  const fin = inicio && new Date(inicio.getTime() + form.duracionMin * 60_000)

  // Avisos que no bloquean (0004 y 0013). En un bloqueo no aplican.
  const avisosTodos =
    form.modo !== 'paciente' || !citasDelDia || !inicio || !fin
      ? []
      : avisosDeCita(
          { profesionalId: form.profesionalId, lugarId: lugarFinal, inicio, fin },
          {
            fecha: form.fecha,
            zona: ZONA,
            margenTrasladoMin,
            horarios: opciones.horarios,
            citas: citasDelDia,
            ahora: new Date(),
          },
        )
  // Al reagendar, una hora pasada no es un aviso sino un error (se valida al guardar).
  const avisos =
    origen.tipo === 'reagendar' ? avisosTodos.filter((a) => a.tipo !== 'en_el_pasado') : avisosTodos

  /**
   * El tipo que se guarda. Si escribió en «Otro…» uno que ya existe
   * («cirugia»), se usa ese; si no, se crea (0035). null si falta escribirlo.
   */
  function tipoParaGuardar() {
    if (form.modo === 'bloqueo') return { tipoCitaId: null, tipoNuevo: null }
    if (form.tipoCitaId !== OTRO_TIPO)
      return { tipoCitaId: form.tipoCitaId || null, tipoNuevo: null }
    if (form.tipoNuevo.nombre.trim().length < 2) return null
    const existente = tipoPorNombre(opciones.tiposCita, form.tipoNuevo.nombre)
    return existente
      ? { tipoCitaId: existente.id, tipoNuevo: null }
      : { tipoCitaId: null, tipoNuevo: form.tipoNuevo }
  }

  async function guardar() {
    setError(null)
    setErrorTipo(false)

    const tipo = tipoParaGuardar()
    if (!tipo) {
      setError(ERROR_TIPO)
      setErrorTipo(true)
      campoTipoNuevo.current?.focus()
      return
    }
    const datos = {
      profesionalId: form.profesionalId,
      lugarId: lugarFinal,
      ...tipo,
      fecha: form.fecha,
      hora: horaCompleta(horaFinal),
      duracionMin: form.duracionMin,
      nota: form.nota,
    }

    if (origen.tipo !== 'nueva') {
      if (origen.tipo === 'reagendar' && inicio && inicio <= new Date()) {
        setError('Elige un horario que todavía no haya pasado.')
        return
      }
      setGuardando(true)
      const resultado =
        origen.tipo === 'editar'
          ? await editar({ id: origen.cita.id, ...datos })
          : await reagendar({ citaOriginalId: origen.cita.id, id: form.id, ...datos })
      setGuardando(false)
      if (!resultado.ok) {
        setError(resultado.error)
        return
      }
      // Vuelve a la agenda en el día de la cita y abre su detalle: después de
      // reagendar, lo siguiente es enviarle el recordatorio con la hora nueva.
      router.dismissTo({ pathname: '/', params: { fecha: resultado.fecha } })
      router.push({ pathname: '/cita/[id]', params: { id: resultado.id, fecha: resultado.fecha } })
      return
    }

    const paciente =
      form.modo === 'bloqueo'
        ? { tipo: 'bloqueo' as const }
        : form.pacienteNuevo
          ? { tipo: 'nuevo' as const, ...form.pacienteNuevo }
          : form.pacienteId
            ? { tipo: 'existente' as const, id: form.pacienteId }
            : null
    if (!paciente) {
      setError('Elige un paciente o agrega uno nuevo.')
      return
    }

    setGuardando(true)
    const resultado = await agendar({ id: form.id, paciente, ...datos })
    setGuardando(false)
    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    // Vuelve a la agenda, en el día de la cita.
    router.dismissTo({ pathname: '/', params: { fecha: resultado.fecha } })
  }

  const esBloqueo = form.modo === 'bloqueo'
  const igual = avisos.length > 0 ? ' igual' : ''
  const textoGuardar =
    origen.tipo === 'editar'
      ? avisos.length > 0
        ? 'Guardar igual'
        : 'Guardar cambios'
      : origen.tipo === 'reagendar'
        ? `Reagendar${igual}`
        : esBloqueo
          ? 'Guardar bloqueo'
          : `Agendar${igual}`
  const titulo =
    origen.tipo === 'editar'
      ? esBloqueo
        ? 'Editar bloqueo'
        : 'Editar cita'
      : origen.tipo === 'reagendar'
        ? 'Reagendar'
        : esBloqueo
          ? 'Nuevo bloqueo'
          : 'Nueva cita'
  const descripcion = !citaOrigen
    ? esBloqueo
      ? 'Un tiempo en que no atiendes: un trámite, la clínica, un viaje.'
      : 'Si el horario choca con otra cita, te avisamos al guardar.'
    : origen.tipo === 'reagendar'
      ? `La cita del ${formatearDiaLargo(fechaEnZona(citaOrigen.inicio, ZONA)).toLowerCase()} a las ${formatearHora(citaOrigen.inicio, ZONA)} queda ${estadoAlReagendar(citaOrigen, new Date()) === 'cancelada' ? 'cancelada' : 'como «No asistió»'}.`
      : esBloqueo
        ? 'Corrige la fecha, la hora o el motivo.'
        : 'Corrige la fecha, la hora u otro dato. Si cambias la hora, vuelve a enviarle el recordatorio.'

  return (
    // Con edge-to-edge, Android no achica la ventana: el teclado tapa el pie. "padding" con
    // el alto del encabezado deja el botón y el campo activo encima del teclado.
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={altoEncabezado}
      style={{ flex: 1 }}
    >
      <Stack.Screen options={{ title: titulo }} />
      <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
        {citaOrigen ? (
          // Al reagendar o editar, el paciente es el de la cita: no se cambia.
          <View style={{ gap: 4 }}>
            <Text
              accessibilityRole="header"
              style={[tipografia.tituloHoja, { color: colores.texto }]}
            >
              {citaOrigen.paciente ?? citaOrigen.nota ?? 'Bloqueo'}
            </Text>
            <Text style={estilos.secundario}>{descripcion}</Text>
          </View>
        ) : (
          <>
            <Segmentado
              etiqueta="Qué vas a agendar"
              valor={form.modo}
              onCambiar={(modo) => cambiar({ modo })}
              opciones={[
                { valor: 'paciente', texto: 'Cita con paciente' },
                { valor: 'bloqueo', texto: 'Bloqueo' },
              ]}
            />
            <Text style={estilos.secundario}>{descripcion}</Text>
          </>
        )}

        {!esBloqueo && !citaOrigen && (
          <View style={estilos.grupo}>
            {pacienteElegido || form.pacienteNuevo ? (
              <View style={{ gap: 6 }}>
                <Text style={estilos.titulo}>Paciente</Text>
                <View style={estilos.elegido}>
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[tipografia.texto, { fontFamily: fuentes.medio }]}
                    >
                      {pacienteElegido?.nombre ?? form.pacienteNuevo?.nombre}
                    </Text>
                    {form.pacienteNuevo && <Text style={estilos.secundario}>Paciente nuevo</Text>}
                  </View>
                  <BotonIcono
                    etiqueta="Cambiar paciente"
                    sinBorde
                    onPress={() => cambiar({ pacienteId: null, pacienteNuevo: null })}
                  >
                    <XIcon color={colores.texto} size={20} weight="bold" />
                  </BotonIcono>
                </View>
              </View>
            ) : (
              <>
                <Campo
                  etiqueta="Paciente"
                  placeholder="Escribe el nombre"
                  autoCapitalize="words"
                  value={form.busqueda}
                  onChangeText={(busqueda) => cambiar({ busqueda })}
                />
                {coincidencias.length > 0 && (
                  <View style={estilos.coincidencias}>
                    {coincidencias.map((p, i) => (
                      <Pressable
                        key={p.id}
                        accessibilityRole="button"
                        onPress={() => cambiar({ pacienteId: p.id, busqueda: '' })}
                        style={({ pressed }) => [
                          estilos.coincidencia,
                          i > 0 && { borderTopWidth: 1, borderTopColor: colores.borde },
                          pressed && { backgroundColor: colores.muted },
                        ]}
                      >
                        <Text style={tipografia.texto}>{p.nombre}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {form.busqueda.trim().length >= 2 && pacientes.isPending && (
                  <Text accessibilityLiveRegion="polite" style={estilos.secundario}>
                    Buscando pacientes…
                  </Text>
                )}
                {form.busqueda.trim().length >= 2 && !pacientes.isPending && (
                  <>
                    {pacientes.isError && (
                      <Text style={estilos.secundario}>
                        No pudimos cargar la lista de pacientes. Puedes agregarlo como nuevo.
                      </Text>
                    )}
                    <Boton
                      variante="secundario"
                      onPress={() =>
                        cambiar({
                          pacienteNuevo: {
                            id: randomUUID(),
                            nombre: form.busqueda.trim(),
                            telefono: '',
                          },
                          busqueda: '',
                        })
                      }
                      icono={(color) => <UserPlusIcon color={color} size={20} weight="bold" />}
                    >
                      {`Agregar «${form.busqueda.trim()}» como nuevo`}
                    </Boton>
                  </>
                )}
              </>
            )}

            {form.pacienteNuevo && (
              <Campo
                etiqueta="Celular (opcional)"
                ayuda="Para enviarle recordatorios por WhatsApp."
                placeholder="71234567"
                keyboardType="phone-pad"
                value={form.pacienteNuevo.telefono}
                onChangeText={(telefono) =>
                  cambiar({
                    pacienteNuevo: form.pacienteNuevo && { ...form.pacienteNuevo, telefono },
                  })
                }
              />
            )}
          </View>
        )}

        {!esBloqueo && (
          <View style={estilos.grupo}>
            <GrupoOpciones titulo="Tipo de cita">
              {opciones.tiposCita.map((t) => (
                <Chip
                  key={t.id}
                  elegida={form.tipoCitaId === t.id}
                  // La duración se sugiere según el tipo; se puede cambiar.
                  onPress={() => cambiar({ tipoCitaId: t.id, duracionMin: t.duracionMin })}
                >
                  {t.nombre}
                </Chip>
              ))}
              <Chip
                elegida={form.tipoCitaId === OTRO_TIPO}
                onPress={() => cambiar({ tipoCitaId: OTRO_TIPO })}
              >
                Otro…
              </Chip>
            </GrupoOpciones>
            {/* «Otro…»: lo que escriba queda en la lista para la próxima vez (0035). */}
            {form.tipoCitaId === OTRO_TIPO && (
              <Campo
                ref={campoTipoNuevo}
                etiqueta="Escribe el tipo de cita"
                ayuda="La próxima vez te aparece en la lista."
                placeholder="Por ejemplo: Limpieza"
                autoFocus
                autoCapitalize="sentences"
                maxLength={60}
                invalido={errorTipo}
                value={form.tipoNuevo.nombre}
                onChangeText={(nombre) => cambiar({ tipoNuevo: { ...form.tipoNuevo, nombre } })}
              />
            )}
          </View>
        )}

        {opciones.profesionales.length > 1 && (
          <GrupoOpciones titulo="Profesional">
            {opciones.profesionales.map((p) => (
              <Chip
                key={p.id}
                elegida={form.profesionalId === p.id}
                onPress={() => cambiar({ profesionalId: p.id, horaTocada: false })}
              >
                {nombreConEspecialidad(p)}
              </Chip>
            ))}
          </GrupoOpciones>
        )}

        <View style={{ gap: 6 }}>
          <Text style={estilos.titulo}>Fecha</Text>
          <View style={estilos.fecha}>
            <BotonIcono
              etiqueta="Día anterior"
              onPress={() => cambiar({ fecha: sumarDias(form.fecha, -1), horaTocada: false })}
            >
              <CaretLeftIcon color={colores.texto} size={20} weight="bold" />
            </BotonIcono>
            <Text
              accessibilityLiveRegion="polite"
              style={[tipografia.texto, { flex: 1, textAlign: 'center' }]}
            >
              {formatearDiaLargo(form.fecha)}
            </Text>
            <BotonIcono
              etiqueta="Día siguiente"
              onPress={() => cambiar({ fecha: sumarDias(form.fecha, 1), horaTocada: false })}
            >
              <CaretRightIcon color={colores.texto} size={20} weight="bold" />
            </BotonIcono>
          </View>
        </View>

        <GrupoOpciones titulo="Duración">
          {duraciones.map((min) => (
            <Chip
              key={min}
              elegida={form.duracionMin === min}
              onPress={() => cambiar({ duracionMin: min })}
            >
              {formatearDuracion(min)}
            </Chip>
          ))}
        </GrupoOpciones>

        {/* Horarios libres (0004): tocar uno pone la hora y el lugar. */}
        <View style={estilos.grupo}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            Horarios libres
          </Text>
          {!tieneHorario ? (
            <Text style={estilos.secundario}>
              {profesional?.nombre ?? 'La profesional'} no tiene horario de atención ese día. Puedes
              escribir la hora.
            </Text>
          ) : horasLibres === null ? (
            <Text style={estilos.secundario}>Buscando horarios libres…</Text>
          ) : horasLibres.length === 0 ? (
            <Text style={estilos.secundario}>
              No quedan horarios libres para una cita de esta duración ese día.
            </Text>
          ) : (
            horasLibres.map(([lugarId, horas]) => (
              <View key={lugarId} style={{ gap: 6 }}>
                <Text style={estilos.secundario}>{nombreLugar(lugarId)}</Text>
                <View accessibilityRole="radiogroup" style={estilos.fila}>
                  {horas.map((h) => {
                    const texto = formatearHora(h.inicio, ZONA)
                    return (
                      <Chip
                        key={texto}
                        numeros
                        etiqueta={`${texto} en ${nombreLugar(lugarId)}`}
                        elegida={lugarFinal === lugarId && horaFinal === texto}
                        onPress={() => cambiar({ hora: texto, lugarId, horaTocada: true })}
                      >
                        {texto}
                      </Chip>
                    )
                  })}
                </View>
              </View>
            ))
          )}
        </View>

        <View style={estilos.grupo}>
          <Campo
            etiqueta="Hora"
            keyboardType="number-pad"
            maxLength={5}
            value={horaFinal}
            invalido={horaFinal !== '' && !horaValida}
            ayuda={
              inicio && fin
                ? `De ${formatearHora(inicio, ZONA)} a ${formatearHora(fin, ZONA)}`
                : 'Escribe la hora, por ejemplo 1430.'
            }
            onChangeText={(texto) =>
              cambiar({ hora: horaEscrita(texto), lugarId: lugarFinal, horaTocada: true })
            }
            style={{ fontVariant: ['tabular-nums'] }}
          />
          <GrupoOpciones titulo="Lugar">
            {opciones.lugares.map((l) => (
              <Chip
                key={l.id}
                elegida={lugarFinal === l.id}
                onPress={() => cambiar({ lugarId: l.id, hora: horaFinal, horaTocada: true })}
              >
                {l.nombre}
              </Chip>
            ))}
          </GrupoOpciones>
        </View>

        <Campo
          etiqueta={esBloqueo ? 'Motivo' : 'Nota (opcional)'}
          placeholder={esBloqueo ? 'Por ejemplo: trámite en el banco' : undefined}
          autoCapitalize="sentences"
          autoCorrect
          multiline
          maxLength={500}
          value={form.nota}
          onChangeText={(nota) => cambiar({ nota })}
        />
      </ScrollView>

      {/* Abajo y siempre a la vista: los avisos, el error y el botón (docs/diseno.md). */}
      <View style={[estilos.pie, { paddingBottom: Math.max(margenes.bottom, 12) }]}>
        {avisos.length > 0 && !error && (
          <View accessibilityLiveRegion="polite" style={estilos.avisos}>
            <WarningIcon color={colores.aviso} size={16} weight="bold" style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 4 }}>
              {avisos.map((a, i) => (
                <Text key={i} style={[tipografia.chico, { color: colores.aviso }]}>
                  {textoDelAviso(a, {
                    lugar: nombreLugar,
                    lugarId: lugarFinal,
                    margenTrasladoMin,
                    editando: origen.tipo === 'editar',
                  })}
                </Text>
              ))}
            </View>
          </View>
        )}
        {error && <MensajeError>{error}</MensajeError>}
        <Boton cargando={guardando} onPress={() => void guardar()}>
          {guardando ? 'Guardando…' : textoGuardar}
        </Boton>
      </View>
    </KeyboardAvoidingView>
  )
}

const estilos = StyleSheet.create({
  cargando: { padding: MARGEN, gap: 12 },
  contenido: { padding: MARGEN, gap: 20, paddingBottom: 32 },
  grupo: { gap: 8 },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  titulo: { ...tipografia.chico, fontFamily: fuentes.medio },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  elegido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: TOQUE_MINIMO,
    paddingLeft: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.campo,
    backgroundColor: colores.superficie,
  },
  coincidencias: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.campo,
    backgroundColor: colores.superficie,
  },
  coincidencia: { minHeight: TOQUE_MINIMO, justifyContent: 'center', paddingHorizontal: 12 },
  fecha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pie: {
    gap: 8,
    paddingHorizontal: MARGEN,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  avisos: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.avisoFondo,
  },
})
