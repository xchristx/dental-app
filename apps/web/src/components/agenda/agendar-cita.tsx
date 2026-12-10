import { useEffect, useId, useMemo, useRef, useState, useTransition } from 'react'
import { useIr } from '@/lib/navegacion'
import { CalendarPlusIcon, UserPlusIcon, WarningIcon, XIcon } from '@phosphor-icons/react'
import {
  avisosDeCita,
  coincideBusqueda,
  esFechaValida,
  esHoraValida,
  fechaEnZona,
  formatearDiaLargo,
  formatearHora,
  horasSugeridas,
  huecosLibres,
  instanteLocal,
  lugarSugerido,
  nombreConEspecialidad,
  tipoPorNombre,
  tramosDelDia,
  type AvisoCita,
  type CitaOcupada,
  type Fecha,
  type Hueco,
} from '@dental/core'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  agendarCita,
  editarCita,
  ocupacionDelDia,
  pacientesParaAgendar,
  reagendarCita,
  type PacienteParaAgendar,
} from '@/lib/agenda/acciones'
import type { OpcionesAgendar } from '@/lib/agenda/opciones'
import { ZONA } from '@/lib/agenda/zona'
import { cn } from '@/lib/utils'

const DURACIONES = [15, 30, 45, 60, 90, 120, 150, 180]

/** Cuántos horarios libres se muestran por lugar. */
const MAX_HORAS_POR_LUGAR = 8

const claseCampo =
  'border-input bg-card h-11 w-full rounded-sm border px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

/** Valor de «Otro…» en la lista de tipos: se escribe uno que no está (0035). */
const OTRO_TIPO = '__otro'

const ERROR_TIPO = 'Escribe el tipo de cita o elige uno de la lista.'

type Modo = 'paciente' | 'bloqueo'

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

/** La cita que se reagenda (0012): el formulario empieza con sus datos. */
export interface DatosReagendar {
  citaId: string
  paciente: string
  profesionalId: string
  lugarId: string
  tipoCitaId: string | null
  duracionMin: number
  nota: string | null
  inicio: Date
  /** Cómo queda la original al reagendar. */
  quedaComo: 'cancelada' | 'no_asistio'
}

/** La cita que se corrige (0036): el formulario empieza con sus datos y su hora. */
export interface DatosEditar {
  citaId: string
  /** null en un bloqueo. */
  paciente: string | null
  profesionalId: string
  lugarId: string
  tipoCitaId: string | null
  duracionMin: number
  nota: string | null
  inicio: Date
}

function formularioInicial(
  opciones: OpcionesAgendar,
  fecha: Fecha,
  reagendar?: DatosReagendar,
  editar?: DatosEditar,
): Formulario {
  const tipoNuevo = { id: crypto.randomUUID(), nombre: '' }
  const desde = reagendar ?? editar
  if (desde) {
    return {
      // Al editar, la cita es la misma.
      id: editar ? editar.citaId : crypto.randomUUID(),
      modo: editar && editar.paciente === null ? 'bloqueo' : 'paciente',
      pacienteId: null,
      pacienteNuevo: null,
      busqueda: '',
      profesionalId: desde.profesionalId,
      lugarId: desde.lugarId,
      tipoCitaId: desde.tipoCitaId ?? '',
      tipoNuevo,
      fecha,
      hora: formatearHora(desde.inicio, ZONA),
      // Al editar se muestra la hora que tiene; al reagendar, el primer horario libre.
      horaTocada: editar !== undefined,
      duracionMin: desde.duracionMin,
      nota: desde.nota ?? '',
    }
  }
  const tipo = opciones.tiposCita[0]
  const profesionalId = opciones.profesionalPropia ?? opciones.profesionales[0]?.id ?? ''
  return {
    id: crypto.randomUUID(),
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

function sumarMinutos(hora: string, minutos: number) {
  const [h = 0, m = 0] = hora.split(':').map(Number)
  const total = (h * 60 + m + minutos) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Botones "Agendar" (fijo abajo en el celular, en el encabezado desde tablet) y su formulario. */
export function AgendarCita({ opciones, fecha }: { opciones: OpcionesAgendar; fecha: Fecha }) {
  const [abierto, setAbierto] = useState(false)
  // Cada vez que se abre, el formulario empieza de cero.
  const [vez, setVez] = useState(0)
  const ir = useIr()

  function abrir() {
    setVez((v) => v + 1)
    setAbierto(true)
  }

  return (
    <>
      {/* Desde tablet: en el encabezado */}
      <Button className="hidden md:inline-flex" onClick={abrir}>
        <CalendarPlusIcon weight="bold" />
        Agendar
      </Button>

      {/* Celular: fijo abajo, encima de la barra de navegación */}
      <div className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 md:hidden">
        <Button size="lg" className="w-full" onClick={abrir}>
          <CalendarPlusIcon weight="bold" />
          Agendar
        </Button>
      </div>

      <FormularioCita
        key={vez}
        opciones={opciones}
        fecha={fecha}
        abierto={abierto}
        onOpenChange={setAbierto}
        onGuardada={(guardada) => {
          setAbierto(false)
          if (guardada.fecha !== fecha) void ir(`/?fecha=${guardada.fecha}`)
        }}
      />
    </>
  )
}

/**
 * Formulario de una cita nueva, de un bloqueo, de una cita reagendada (0012)
 * o de una cita que se corrige (0036). Muestra los horarios libres del día y
 * avisa de traslados (0004).
 */
export function FormularioCita({
  opciones,
  fecha,
  abierto,
  onOpenChange,
  onGuardada,
  reagendar,
  editar,
}: {
  opciones: OpcionesAgendar
  /** Día con el que empieza el formulario. */
  fecha: Fecha
  abierto: boolean
  onOpenChange: (abierto: boolean) => void
  onGuardada: (cita: { id: string; fecha: Fecha }) => void
  reagendar?: DatosReagendar
  editar?: DatosEditar
}) {
  const [form, setForm] = useState(() => formularioInicial(opciones, fecha, reagendar, editar))
  const [error, setError] = useState<string | null>(null)
  // Si el error es del tipo escrito en «Otro…», se marca ese campo.
  const [errorTipo, setErrorTipo] = useState(false)
  const [guardando, iniciarGuardado] = useTransition()
  const ids = useId()
  const campoTipoNuevo = useRef<HTMLInputElement>(null)
  // Al reagendar o editar, el paciente es el de la cita.
  const conPacienteFijo = reagendar !== undefined || editar !== undefined

  // La lista de pacientes se pide al abrir el formulario: no viaja con cada
  // semana de la agenda. Al reagendar o editar no hace falta.
  const [pacientes, setPacientes] = useState<PacienteParaAgendar[] | null>(null)
  const [sinPacientes, setSinPacientes] = useState(false)
  useEffect(() => {
    if (!abierto || conPacienteFijo || pacientes) return
    let vigente = true
    pacientesParaAgendar()
      .then((lista) => vigente && setPacientes(lista))
      // Sin la lista se puede agendar igual a un paciente nuevo.
      .catch(() => vigente && setSinPacientes(true))
    return () => {
      vigente = false
    }
  }, [abierto, conPacienteFijo, pacientes])

  // Al cambiar algo, el aviso anterior ya no aplica.
  const cambiar = (cambios: Partial<Formulario>) => {
    setError(null)
    setErrorTipo(false)
    setForm((f) => ({ ...f, ...cambios }))
  }

  const coincidencias = useMemo(() => {
    // "lucia" encuentra a Lucía; "ana per", a Ana Pérez.
    if (form.busqueda.trim().length < 2) return []
    return (pacientes ?? []).filter((p) => coincideBusqueda(p.nombre, form.busqueda)).slice(0, 6)
  }, [form.busqueda, pacientes])

  const pacienteElegido = pacientes?.find((p) => p.id === form.pacienteId)
  const duraciones = DURACIONES.includes(form.duracionMin)
    ? DURACIONES
    : [...DURACIONES, form.duracionMin].sort((a, b) => a - b)

  // Citas del día elegido (de todas las profesionales), para huecos y avisos.
  const [ocupacion, setOcupacion] = useState<{
    fecha: Fecha
    citas: (CitaOcupada & { id: string })[]
  } | null>(null)
  useEffect(() => {
    if (!abierto || !esFechaValida(form.fecha)) return
    let vigente = true
    const fechaPedida = form.fecha
    ocupacionDelDia(fechaPedida)
      .then((citas) => {
        if (!vigente) return
        setOcupacion({
          fecha: fechaPedida,
          citas: citas.map((c) => ({ ...c, inicio: new Date(c.inicio), fin: new Date(c.fin) })),
        })
      })
      // Sin huecos sugeridos se puede agendar igual; Postgres sigue impidiendo los choques.
      .catch(() => vigente && setOcupacion({ fecha: fechaPedida, citas: [] }))
    return () => {
      vigente = false
    }
  }, [abierto, form.fecha])

  // Al reagendar o editar, el horario de la cita misma queda libre: no cuenta.
  const citaPropia = reagendar?.citaId ?? editar?.citaId
  const citasDelDia =
    ocupacion?.fecha === form.fecha ? ocupacion.citas.filter((c) => c.id !== citaPropia) : null
  const profesional = opciones.profesionales.find((p) => p.id === form.profesionalId)
  const margenTrasladoMin = profesional?.margenTrasladoMin ?? 30
  const nombreLugar = (id: string) =>
    opciones.lugares.find((l) => l.id === id)?.nombre ?? 'otro lugar'

  const tieneHorario = useMemo(
    () =>
      esFechaValida(form.fecha) &&
      tramosDelDia(opciones.horarios, form.profesionalId, form.fecha, ZONA).length > 0,
    [opciones.horarios, form.profesionalId, form.fecha],
  )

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

  // Avisos que no bloquean (0004 y 0013). En un bloqueo no aplican.
  const avisos = useMemo(() => {
    if (form.modo !== 'paciente' || !citasDelDia || !esHoraValida(horaFinal)) return []
    const inicio = instanteLocal(form.fecha, horaFinal, ZONA)
    const lista = avisosDeCita(
      {
        profesionalId: form.profesionalId,
        lugarId: lugarFinal,
        inicio,
        fin: new Date(inicio.getTime() + form.duracionMin * 60_000),
      },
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
    return reagendar ? lista.filter((a) => a.tipo !== 'en_el_pasado') : lista
  }, [form, horaFinal, lugarFinal, citasDelDia, margenTrasladoMin, opciones.horarios, reagendar])

  function textoAviso(aviso: AvisoCita) {
    if (aviso.tipo === 'en_el_pasado') {
      return editar
        ? 'Esa hora ya pasó.'
        : 'Esa hora ya pasó. Puedes agendarla igual para anotar una cita que ya ocurrió.'
    }
    if (aviso.tipo === 'fuera_de_horario') {
      return `Está fuera del horario de atención en ${nombreLugar(lugarFinal)} ese día.`
    }
    const otro = nombreLugar(aviso.otroLugarId)
    const cuando = aviso.posicion === 'antes' ? 'Justo antes' : 'Justo después'
    const tiempo =
      aviso.minutosLibres === 0
        ? 'no queda tiempo para el traslado'
        : `quedan ${aviso.minutosLibres} min para el traslado`
    return `${cuando} hay una cita en ${otro}: ${tiempo} (el margen es de ${margenTrasladoMin} min).`
  }

  /**
   * El tipo que se guarda. Si escribió en «Otro…» uno que ya existe
   * («cirugia»), se usa ese; si no, se crea (0035). null si falta escribirlo.
   */
  function tipoParaGuardar(): {
    tipoCitaId: string | null
    tipoNuevo: { id: string; nombre: string } | null
  } | null {
    if (form.modo === 'bloqueo') return { tipoCitaId: null, tipoNuevo: null }
    if (form.tipoCitaId !== OTRO_TIPO) {
      return { tipoCitaId: form.tipoCitaId || null, tipoNuevo: null }
    }
    if (form.tipoNuevo.nombre.trim().length < 2) return null
    const existente = tipoPorNombre(opciones.tiposCita, form.tipoNuevo.nombre)
    return existente
      ? { tipoCitaId: existente.id, tipoNuevo: null }
      : { tipoCitaId: null, tipoNuevo: form.tipoNuevo }
  }

  function guardar(evento: React.FormEvent) {
    evento.preventDefault()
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
      hora: horaFinal,
      duracionMin: form.duracionMin,
      nota: form.nota,
    }

    if (editar) {
      iniciarGuardado(async () => {
        const resultado = await editarCita({ id: editar.citaId, ...datos })
        if (!resultado.ok) setError(resultado.error)
        else onGuardada({ id: resultado.id, fecha: resultado.fecha })
      })
      return
    }

    if (reagendar) {
      if (esHoraValida(horaFinal) && instanteLocal(form.fecha, horaFinal, ZONA) <= new Date()) {
        setError('Elige un horario que todavía no haya pasado.')
        return
      }
      iniciarGuardado(async () => {
        const resultado = await reagendarCita({
          citaOriginalId: reagendar.citaId,
          id: form.id,
          ...datos,
        })
        if (!resultado.ok) setError(resultado.error)
        else onGuardada({ id: resultado.id, fecha: resultado.fecha })
      })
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

    iniciarGuardado(async () => {
      const resultado = await agendarCita({ id: form.id, paciente, ...datos })
      if (!resultado.ok) {
        setError(resultado.error)
        return
      }
      onGuardada({ id: form.id, fecha: resultado.fecha })
    })
  }

  const titulo = editar
    ? editar.paciente
      ? `Editar la cita de ${editar.paciente}`
      : 'Editar bloqueo'
    : reagendar
      ? `Reagendar a ${reagendar.paciente}`
      : form.modo === 'bloqueo'
        ? 'Nuevo bloqueo'
        : 'Nueva cita'
  const descripcion = editar
    ? editar.paciente
      ? 'Corrige la fecha, la hora u otro dato. Si cambias la hora, vuelve a enviarle el recordatorio.'
      : 'Corrige la fecha, la hora o el motivo.'
    : reagendar
      ? `La cita del ${formatearDiaLargo(fechaEnZona(reagendar.inicio, ZONA)).toLowerCase()} a las ${formatearHora(reagendar.inicio, ZONA)} queda ${reagendar.quedaComo === 'cancelada' ? 'cancelada' : 'como «No asistió»'}.`
      : form.modo === 'bloqueo'
        ? 'Un tiempo en que no atiendes: un trámite, la clínica, un viaje.'
        : 'Si el horario choca con otra cita, te avisamos al guardar.'
  const textoGuardar = editar
    ? avisos.length > 0
      ? 'Guardar igual'
      : 'Guardar cambios'
    : form.modo === 'bloqueo'
      ? 'Guardar bloqueo'
      : `${reagendar ? 'Reagendar' : 'Agendar'}${avisos.length > 0 ? ' igual' : ''}`

  return (
    <Sheet open={abierto} onOpenChange={onOpenChange}>
      <SheetContent>
        <form onSubmit={guardar} className="flex min-h-full flex-col" noValidate>
          <SheetHeader>
            <SheetTitle>{titulo}</SheetTitle>
            <SheetDescription>{descripcion}</SheetDescription>
          </SheetHeader>

          <div className="flex flex-col gap-5 px-4 py-3 md:px-6">
            {/* Cita o bloqueo */}
            {!conPacienteFijo && (
              <div
                role="radiogroup"
                aria-label="Qué vas a agendar"
                className="bg-muted grid grid-cols-2 gap-1 rounded-sm p-1"
              >
                {(['paciente', 'bloqueo'] as const).map((modo) => (
                  <button
                    key={modo}
                    type="button"
                    role="radio"
                    aria-checked={form.modo === modo}
                    onClick={() => cambiar({ modo })}
                    className={cn(
                      'h-9 rounded-sm text-sm font-medium transition-colors duration-150',
                      form.modo === modo ? 'bg-card text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {modo === 'paciente' ? 'Cita con paciente' : 'Bloqueo'}
                  </button>
                ))}
              </div>
            )}

            {/* Al reagendar o editar, el paciente es el de la cita. */}
            {form.modo === 'paciente' && !conPacienteFijo && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1.5 text-sm font-medium">Paciente</legend>

                {pacienteElegido || form.pacienteNuevo ? (
                  <div className="border-border bg-card flex items-center justify-between gap-2 rounded-sm border py-1 pl-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {pacienteElegido?.nombre ?? form.pacienteNuevo?.nombre}
                      </p>
                      {form.pacienteNuevo && (
                        <p className="text-muted-foreground text-sm">Paciente nuevo</p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Cambiar paciente"
                      onClick={() => cambiar({ pacienteId: null, pacienteNuevo: null })}
                    >
                      <XIcon weight="bold" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <input
                      type="search"
                      aria-label="Buscar paciente"
                      placeholder="Escribe el nombre"
                      autoComplete="off"
                      value={form.busqueda}
                      onChange={(e) => cambiar({ busqueda: e.target.value })}
                      className={claseCampo}
                    />
                    {coincidencias.length > 0 && (
                      <ul className="border-border bg-card divide-border divide-y rounded-sm border">
                        {coincidencias.map((p) => (
                          <li key={p.id}>
                            <button
                              type="button"
                              onClick={() => cambiar({ pacienteId: p.id, busqueda: '' })}
                              className="hover:bg-muted flex min-h-11 w-full items-center px-3 text-left"
                            >
                              {p.nombre}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {form.busqueda.trim().length >= 2 && pacientes === null && (
                      <p className="text-muted-foreground text-sm" role="status">
                        {sinPacientes
                          ? 'No pudimos cargar la lista de pacientes. Puedes agregarlo como nuevo.'
                          : 'Buscando pacientes…'}
                      </p>
                    )}
                    {form.busqueda.trim().length >= 2 && (pacientes !== null || sinPacientes) && (
                      <Button
                        type="button"
                        variant="outline"
                        className="justify-start"
                        onClick={() =>
                          cambiar({
                            pacienteNuevo: {
                              id: crypto.randomUUID(),
                              nombre: form.busqueda.trim(),
                              telefono: '',
                            },
                            busqueda: '',
                          })
                        }
                      >
                        <UserPlusIcon weight="bold" />
                        <span className="truncate">
                          Agregar «{form.busqueda.trim()}» como paciente nuevo
                        </span>
                      </Button>
                    )}
                  </>
                )}

                {form.pacienteNuevo && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Teléfono (opcional)
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="Para enviarle recordatorios por WhatsApp"
                      value={form.pacienteNuevo.telefono}
                      onChange={(e) =>
                        cambiar({
                          pacienteNuevo: form.pacienteNuevo && {
                            ...form.pacienteNuevo,
                            telefono: e.target.value,
                          },
                        })
                      }
                      className={claseCampo}
                    />
                  </label>
                )}
              </fieldset>
            )}

            {form.modo === 'paciente' && (
              <div className="flex flex-col gap-2">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Tipo de cita
                  <select
                    name="tipo"
                    value={form.tipoCitaId}
                    aria-controls={`${ids}-tipo-nuevo`}
                    aria-expanded={form.tipoCitaId === OTRO_TIPO}
                    onChange={(e) => {
                      const tipo = opciones.tiposCita.find((t) => t.id === e.target.value)
                      // La duración se sugiere según el tipo; se puede cambiar.
                      cambiar({
                        tipoCitaId: e.target.value,
                        duracionMin: tipo?.duracionMin ?? form.duracionMin,
                      })
                    }}
                    className={claseCampo}
                  >
                    {/* Una cita sin tipo (o una lista vacía) no muestra otro tipo como elegido. */}
                    {(form.tipoCitaId === '' || opciones.tiposCita.length === 0) && (
                      <option value="">Sin tipo</option>
                    )}
                    {opciones.tiposCita.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre}
                      </option>
                    ))}
                    <option value={OTRO_TIPO}>Otro…</option>
                  </select>
                </label>
                {/* «Otro…»: lo que escriba queda en la lista para la próxima vez (0035). */}
                {form.tipoCitaId === OTRO_TIPO && (
                  <label
                    id={`${ids}-tipo-nuevo`}
                    className="flex flex-col gap-1.5 text-sm font-medium"
                  >
                    Escribe el tipo de cita
                    <input
                      ref={campoTipoNuevo}
                      type="text"
                      name="tipo-nuevo"
                      // Aparece porque lo pidió al elegir «Otro…»: el foco va a escribir.
                      autoFocus
                      required
                      maxLength={60}
                      autoComplete="off"
                      autoCapitalize="sentences"
                      enterKeyHint="done"
                      placeholder="Por ejemplo: Limpieza"
                      value={form.tipoNuevo.nombre}
                      aria-invalid={errorTipo || undefined}
                      aria-describedby={errorTipo ? `${ids}-error` : `${ids}-tipo-ayuda`}
                      onChange={(e) =>
                        cambiar({ tipoNuevo: { ...form.tipoNuevo, nombre: e.target.value } })
                      }
                      className={claseCampo}
                    />
                    <span id={`${ids}-tipo-ayuda`} className="text-muted-foreground font-normal">
                      La próxima vez te aparece en la lista.
                    </span>
                  </label>
                )}
              </div>
            )}

            {opciones.profesionales.length > 1 && (
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Profesional
                <select
                  value={form.profesionalId}
                  onChange={(e) => cambiar({ profesionalId: e.target.value, horaTocada: false })}
                  className={claseCampo}
                >
                  {opciones.profesionales.map((p) => (
                    <option key={p.id} value={p.id}>
                      {nombreConEspecialidad(p)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Fecha
                <input
                  type="date"
                  required
                  value={form.fecha}
                  onChange={(e) => cambiar({ fecha: e.target.value, horaTocada: false })}
                  className={claseCampo}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Duración
                <select
                  value={form.duracionMin}
                  onChange={(e) => cambiar({ duracionMin: Number(e.target.value) })}
                  className={claseCampo}
                >
                  {duraciones.map((min) => (
                    <option key={min} value={min}>
                      {min < 60
                        ? `${min} min`
                        : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Horarios libres (0004): tocar uno pone la hora y el lugar. */}
            <section aria-labelledby={`${ids}-libres`} className="flex flex-col gap-2">
              <h3 id={`${ids}-libres`} className="text-sm font-medium">
                Horarios libres
              </h3>
              {!tieneHorario ? (
                <p className="text-muted-foreground text-sm">
                  {profesional?.nombre ?? 'La profesional'} no tiene horario de atención ese día.
                  Puedes elegir la hora a mano.
                </p>
              ) : horasLibres === null ? (
                <p className="text-muted-foreground text-sm">Buscando horarios libres…</p>
              ) : horasLibres.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No quedan horarios libres para una cita de esta duración ese día.
                </p>
              ) : (
                horasLibres.map(([lugarId, horas]) => (
                  <div key={lugarId} className="flex flex-col gap-1.5">
                    <p className="text-muted-foreground text-sm">{nombreLugar(lugarId)}</p>
                    <div className="flex flex-wrap gap-2">
                      {horas.map((h) => {
                        const texto = formatearHora(h.inicio, ZONA)
                        const elegida = lugarFinal === lugarId && horaFinal === texto
                        return (
                          <button
                            key={texto}
                            type="button"
                            aria-pressed={elegida}
                            onClick={() => cambiar({ hora: texto, lugarId, horaTocada: true })}
                            className={cn(
                              'h-11 rounded-sm border px-3 text-sm tabular-nums transition-colors duration-150',
                              elegida
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'border-border bg-card hover:bg-muted',
                            )}
                          >
                            {texto}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))
              )}
            </section>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Hora
                <input
                  type="time"
                  required
                  step={300}
                  value={horaFinal}
                  onChange={(e) =>
                    cambiar({ hora: e.target.value, lugarId: lugarFinal, horaTocada: true })
                  }
                  className={claseCampo}
                  aria-describedby={`${ids}-horario`}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Lugar
                <select
                  value={lugarFinal}
                  onChange={(e) =>
                    cambiar({ lugarId: e.target.value, hora: horaFinal, horaTocada: true })
                  }
                  className={claseCampo}
                >
                  {opciones.lugares.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p id={`${ids}-horario`} className="text-muted-foreground -mt-3 text-sm tabular-nums">
              De {horaFinal} a {sumarMinutos(horaFinal, form.duracionMin)}
            </p>

            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {form.modo === 'bloqueo' ? 'Motivo' : 'Nota (opcional)'}
              <textarea
                rows={2}
                value={form.nota}
                placeholder={form.modo === 'bloqueo' ? 'Por ejemplo: trámite en el banco' : ''}
                onChange={(e) => cambiar({ nota: e.target.value })}
                className={cn(claseCampo, 'h-auto py-2')}
              />
            </label>
          </div>

          <SheetFooter className="border-border bg-popover sticky bottom-0 border-t">
            {/* Avisos que no bloquean: banda amarilla y "Agendar igual" (docs/diseno.md). */}
            {avisos.length > 0 && !error && (
              <div className="bg-warning-bg text-warning flex gap-2 rounded-lg px-4 py-3 text-sm">
                <WarningIcon weight="bold" className="mt-0.5 size-4 shrink-0" />
                <ul className="flex flex-col gap-1">
                  {avisos.map((a, i) => (
                    <li key={i}>{textoAviso(a)}</li>
                  ))}
                </ul>
              </div>
            )}
            {error && (
              <p
                id={`${ids}-error`}
                role="alert"
                className="bg-destructive-bg text-destructive rounded-lg px-4 py-3 text-sm"
              >
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={guardando}>
              {guardando ? 'Guardando…' : textoGuardar}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
