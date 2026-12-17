import {
  agregarRegistro,
  agregarRx,
  anularRegistro,
  anularRx,
  editarNota,
  guardarExamenBucal,
  odontogramaDePaciente,
  type ResultadoOdontograma,
  agendarCita,
  anularArchivo,
  anularPresupuesto,
  archivosDePaciente,
  borrarDerivacion,
  crearPresupuesto,
  pagosDePaciente,
  registrarAjuste,
  registrarPago,
  subirArchivo,
  borrarEvolucion,
  cambiarEstadoCita,
  citasDelDia,
  corregirLlegada,
  editarCita,
  enlacesDeLaSemana,
  extenderCita,
  guardarAnamnesis,
  guardarDerivacion,
  fichaDePaciente,
  guardarEvolucion,
  guardarPaciente,
  guardarTelefono,
  historiaDePaciente,
  listaDePacientes,
  marcarRecordatorioEnviado,
  ocupacionDelDia,
  opcionesParaAgendar,
  reagendarCita,
  type CitaAgenda,
  type ResultadoAgendar,
  type ResultadoArchivos,
  type ResultadoPagos,
  type ResultadoHistoria,
  type ResultadoPaciente,
  type ResultadoReagendar,
  type ResultadoCita,
} from '@dental/datos'
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query'
import { AppState } from 'react-native'
import type { Fecha } from '@dental/core'
import { supabase } from './supabase'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Como en la web: lo ya leído se muestra al instante y se refresca atrás.
      staleTime: 30_000,
      retry: 1,
    },
  },
})

// En React Native no hay "foco de ventana": volver a la app cuenta como foco,
// para que la agenda se refresque si cambió algo desde la web.
AppState.addEventListener('change', (estado) => focusManager.setFocused(estado === 'active'))
// Sin un detector de red, TanStack asume que siempre hay conexión.
onlineManager.setOnline(true)

export const consultaDia = (fecha: Fecha) => ({
  queryKey: ['dia', fecha] as const,
  queryFn: () => citasDelDia(supabase, fecha),
})

export const consultaPacientes = () => ({
  queryKey: ['pacientes'] as const,
  queryFn: () => listaDePacientes(supabase),
})

export const consultaFicha = (id: string) => ({
  queryKey: ['paciente', id] as const,
  queryFn: () => fichaDePaciente(supabase, id),
})

/**
 * De qué cita viene y a cuál se reagendó cada cita del día (0012). Una cita
 * reagendada queda como historial: los cambios se hacen en la nueva.
 */
export const consultaEnlaces = (fecha: Fecha, citas: CitaAgenda[] | undefined) => ({
  queryKey: ['enlaces', fecha, citas?.map((c) => c.id).join(',') ?? ''] as const,
  queryFn: () => enlacesDeLaSemana(supabase, citas ?? []),
  enabled: citas !== undefined,
})

/** Anamnesis vigente y evolución del paciente (0018): alergias y qué se hizo en la cita. */
export const consultaHistoria = (pacienteId: string) => ({
  queryKey: ['historia', pacienteId] as const,
  queryFn: () => historiaDePaciente(supabase, pacienteId),
})

/** Presupuestos y movimientos del paciente (0026). */
export const consultaPagos = (pacienteId: string) => ({
  queryKey: ['pagos', pacienteId] as const,
  queryFn: () => pagosDePaciente(supabase, pacienteId),
})

/**
 * Radiografías, fotos y comprobantes (0027). Las URLs firmadas vencen en una
 * hora: se piden de nuevo a la media hora, como en la web.
 */
export const consultaArchivos = (pacienteId: string) => ({
  queryKey: ['archivos', pacienteId] as const,
  queryFn: () => archivosDePaciente(supabase, pacienteId),
  staleTime: 30 * 60_000,
})

/** Catálogo, registros vigentes, Rx y examen bucal del paciente (0020). */
export const consultaOdontograma = (pacienteId: string) => ({
  queryKey: ['odontograma', pacienteId] as const,
  queryFn: () => odontogramaDePaciente(supabase, pacienteId),
})

/** Profesionales, lugares, tipos y horarios: cambian poco (se editan desde la web). */
export const consultaOpciones = () => ({
  queryKey: ['opciones'] as const,
  queryFn: () => opcionesParaAgendar(supabase),
  staleTime: 5 * 60_000,
})

/** Citas de un día, de todas las profesionales, para los huecos libres y los avisos (0004). */
export const consultaOcupacion = (fecha: Fecha) => ({
  queryKey: ['ocupacion', fecha] as const,
  queryFn: async () =>
    (await ocupacionDelDia(supabase, fecha)).map((c) => ({
      ...c,
      inicio: new Date(c.inicio),
      fin: new Date(c.fin),
    })),
})

/** Después de un cambio, todo lo que se ve se vuelve a pedir. */
async function refrescarSiSalio<
  R extends
    | ResultadoCita
    | ResultadoAgendar
    | ResultadoReagendar
    | ResultadoPaciente
    | ResultadoHistoria
    | ResultadoPagos
    | ResultadoArchivos
    | ResultadoOdontograma,
>(resultado: R) {
  if (resultado.ok) await queryClient.invalidateQueries()
  return resultado
}

export const cambiarEstado = (id: string, estado: string) =>
  cambiarEstadoCita(supabase, id, estado).then(refrescarSiSalio)

export const recordatorioEnviado = (id: string) =>
  marcarRecordatorioEnviado(supabase, id).then(refrescarSiSalio)

export const agendar = (datos: unknown) => agendarCita(supabase, datos).then(refrescarSiSalio)

export const guardarCelular = (pacienteId: string, telefono: string) =>
  guardarTelefono(supabase, pacienteId, telefono).then(refrescarSiSalio)

export const reagendar = (datos: unknown) => reagendarCita(supabase, datos).then(refrescarSiSalio)

export const editar = (datos: unknown) => editarCita(supabase, datos).then(refrescarSiSalio)

export const llegadaCorregida = (id: string, hora: string) =>
  corregirLlegada(supabase, id, hora).then(refrescarSiSalio)

export const extender = (id: string) => extenderCita(supabase, id).then(refrescarSiSalio)

export const guardarFicha = (datos: unknown) =>
  guardarPaciente(supabase, datos).then(refrescarSiSalio)

export const escribirEvolucion = (datos: unknown, organizacionId: string, esNueva: boolean) =>
  guardarEvolucion(supabase, datos, organizacionId, esNueva).then(refrescarSiSalio)

export const evolucionBorrada = (id: string) => borrarEvolucion(supabase, id).then(refrescarSiSalio)

export const nuevoPresupuesto = (datos: unknown, organizacionId: string) =>
  crearPresupuesto(supabase, datos, organizacionId).then(refrescarSiSalio)

export const presupuestoAnulado = (id: string) =>
  anularPresupuesto(supabase, id).then(refrescarSiSalio)

export const nuevoPago = (datos: unknown, organizacionId: string) =>
  registrarPago(supabase, datos, organizacionId).then(refrescarSiSalio)

export const nuevoAjuste = (datos: unknown, organizacionId: string) =>
  registrarAjuste(supabase, datos, organizacionId).then(refrescarSiSalio)

export const archivoSubido = (
  preparado: Parameters<typeof subirArchivo>[1],
  datos: Parameters<typeof subirArchivo>[2],
  organizacionId: string,
) => subirArchivo(supabase, preparado, datos, organizacionId).then(refrescarSiSalio)

export const archivoAnulado = (id: string) => anularArchivo(supabase, id).then(refrescarSiSalio)

export const nuevaAnamnesis = (datos: unknown, organizacionId: string) =>
  guardarAnamnesis(supabase, datos, organizacionId).then(refrescarSiSalio)

export const derivacionGuardada = (datos: unknown, organizacionId: string, esNueva: boolean) =>
  guardarDerivacion(supabase, datos, organizacionId, esNueva).then(refrescarSiSalio)

export const derivacionBorrada = (id: string) =>
  borrarDerivacion(supabase, id).then(refrescarSiSalio)

export const registroAgregado = (datos: unknown, organizacionId: string) =>
  agregarRegistro(supabase, datos, organizacionId).then(refrescarSiSalio)

export const registroAnulado = (id: string) => anularRegistro(supabase, id).then(refrescarSiSalio)

export const notaCorregida = (id: string, nota: string, sinCodigo: boolean) =>
  editarNota(supabase, id, nota, sinCodigo).then(refrescarSiSalio)

export const rxAgregada = (datos: unknown, organizacionId: string) =>
  agregarRx(supabase, datos, organizacionId).then(refrescarSiSalio)

export const rxAnulada = (id: string) => anularRx(supabase, id).then(refrescarSiSalio)

export const nuevoExamenBucal = (datos: unknown, organizacionId: string) =>
  guardarExamenBucal(supabase, datos, organizacionId).then(refrescarSiSalio)
