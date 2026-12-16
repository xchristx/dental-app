import {
  evolucionEditable,
  fechaEnZona,
  formatearFechaNumerica,
  resumenAlergias,
  ZONA_LA_PAZ,
} from '@dental/core'
import type { Anamnesis, CitaDelPaciente, Derivacion, Evolucion } from '@dental/datos'
import { router } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { NotePencilIcon, PencilSimpleIcon, PlusIcon, WarningIcon } from '@/componentes/iconos'
import { useSesion } from '@/lib/sesion'
import { colores, fuentes, radios, tipografia } from '@/tema'

/**
 * Lo primero que hay que saber antes de atender (0018): en rojo si tiene
 * alergias, como dato si no tiene alergias conocidas y como aviso si nunca
 * se preguntó. Las alergias se cargan en la web.
 */
export function AvisoAlergias({ anamnesis }: { anamnesis: Anamnesis | null }) {
  const resumen = resumenAlergias(anamnesis)
  if (resumen.tipo === 'sin_alergias') {
    return <Text style={estilos.secundario}>Sin alergias conocidas</Text>
  }
  const conAlergias = resumen.tipo === 'alergias'
  const color = conAlergias ? colores.peligro : colores.aviso
  return (
    <View
      style={[
        estilos.aviso,
        { backgroundColor: conAlergias ? colores.peligroFondo : colores.avisoFondo },
      ]}
    >
      <WarningIcon color={color} size={16} weight="bold" style={{ marginTop: 2 }} />
      <Text style={[tipografia.chico, { color, flex: 1 }]}>
        {conAlergias ? (
          <>
            <Text style={{ fontFamily: fuentes.medio }}>Alergias:</Text> {resumen.texto}
          </>
        ) : (
          'Alergias sin registrar. Pregúntale y cárgalas en la anamnesis.'
        )}
      </Text>
    </View>
  )
}

/**
 * Qué se hizo en esta cita (0018). Quien la escribió la puede corregir el
 * mismo día; después, para aclarar algo, se agrega otra.
 */
export function EvolucionDeLaCita({
  evoluciones,
  usuarioId,
  onEscribir,
}: {
  evoluciones: Evolucion[]
  usuarioId: string | null
  /** Sin argumento, escribe una nueva; con una evolución, la corrige. */
  onEscribir: (evolucion?: Evolucion) => void
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        Evolución
      </Text>
      {evoluciones.length > 0 && (
        <ListaEvoluciones evoluciones={evoluciones} usuarioId={usuarioId} onCorregir={onEscribir} />
      )}
      <Boton
        variante="secundario"
        onPress={() => onEscribir()}
        icono={(color) => <NotePencilIcon color={color} size={20} weight="bold" />}
      >
        {evoluciones.length > 0 ? 'Agregar otra' : 'Escribir qué se hizo'}
      </Boton>
    </View>
  )
}

/**
 * Todo lo que se hizo, de lo más nuevo a lo más viejo (0018), en la ficha. Se
 * escribe sin cita o ligada a una cita atendida, con su fecha (0046).
 */
export function SeccionEvolucion({
  pacienteId,
  evoluciones,
  citas,
}: {
  pacienteId: string
  evoluciones: Evolucion[]
  /** Las citas del paciente: para abrir la de cada evolución. */
  citas: CitaDelPaciente[]
}) {
  const { sesion } = useSesion()
  const fechaDeCita = new Map(citas.map((c) => [c.id, fechaEnZona(c.inicio, ZONA_LA_PAZ)]))
  const abrir = (evolucion?: Evolucion) =>
    router.push({
      pathname: '/evolucion',
      params: { paciente: pacienteId, ...(evolucion ? { evolucion: evolucion.id } : {}) },
    })
  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Evolución
      </Text>
      {evoluciones.length === 0 ? (
        <Text style={estilos.secundario}>
          Todavía no hay nada escrito. Anota aquí lo que se hizo en cada cita.
        </Text>
      ) : (
        <ListaEvoluciones
          evoluciones={evoluciones}
          usuarioId={sesion?.user.id ?? null}
          onCorregir={abrir}
          onVerCita={(citaId) => {
            const fecha = fechaDeCita.get(citaId)
            if (fecha) router.push({ pathname: '/cita/[id]', params: { id: citaId, fecha } })
          }}
          tieneCita={(citaId) => fechaDeCita.has(citaId)}
        />
      )}
      <Boton
        variante="secundario"
        onPress={() => abrir()}
        icono={(color) => <PlusIcon color={color} size={20} weight="bold" />}
      >
        Agregar evolución
      </Boton>
    </View>
  )
}

/** Entradas de la evolución. Las del mismo día y propias se pueden corregir. */
function ListaEvoluciones({
  evoluciones,
  usuarioId,
  onCorregir,
  onVerCita,
  tieneCita,
}: {
  evoluciones: Evolucion[]
  usuarioId: string | null
  onCorregir: (evolucion: Evolucion) => void
  /** En la ficha: abre la cita de la entrada. */
  onVerCita?: (citaId: string) => void
  tieneCita?: (citaId: string) => boolean
}) {
  const ahora = new Date()
  return (
    <View style={estilos.lista}>
      {evoluciones.map((e, i) => {
        const fecha = formatearFechaNumerica(e.fecha)
        const conCita = e.citaId !== null && onVerCita && tieneCita?.(e.citaId)
        return (
          <View key={e.id} style={[estilos.entrada, i > 0 && estilos.separada]}>
            <View style={estilos.cabecera}>
              <Text style={[estilos.secundario, { flex: 1, fontVariant: ['tabular-nums'] }]}>
                {fecha}
                {e.profesional && ` · ${e.profesional}`}
              </Text>
              {conCita && e.citaId && (
                <Boton
                  variante="fantasma"
                  etiqueta={`Ver la cita del ${fecha}`}
                  onPress={() => onVerCita(e.citaId ?? '')}
                >
                  Ver cita
                </Boton>
              )}
              {evolucionEditable(e, usuarioId, ahora) && (
                <Boton
                  variante="fantasma"
                  etiqueta={`Corregir la evolución del ${fecha}`}
                  onPress={() => onCorregir(e)}
                  icono={(color) => <PencilSimpleIcon color={color} size={16} weight="bold" />}
                >
                  Corregir
                </Boton>
              )}
            </View>
            <Text style={tipografia.texto}>{e.texto}</Text>
          </View>
        )
      })}
    </View>
  )
}

const SECCIONES = [
  { campo: 'antecedentesPersonales', titulo: 'Antecedentes personales' },
  { campo: 'antecedentesFamiliares', titulo: 'Antecedentes familiares' },
  { campo: 'alergias', titulo: 'Alergias' },
  { campo: 'medicamentos', titulo: 'Medicamentos' },
] as const

/** La anamnesis vigente en la ficha (0018), con el botón para actualizarla. */
export function SeccionAnamnesis({
  pacienteId,
  anamnesis,
}: {
  pacienteId: string
  anamnesis: Anamnesis | null
}) {
  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Anamnesis
      </Text>
      {anamnesis ? (
        <>
          <View style={estilos.lista}>
            {SECCIONES.map(({ campo, titulo }, i) => {
              const texto =
                campo === 'alergias' && !anamnesis.alergias && anamnesis.sinAlergias
                  ? 'Sin alergias conocidas'
                  : anamnesis[campo]
              return (
                <View key={campo} style={[estilos.entrada, i > 0 && estilos.separada]}>
                  <Text style={estilos.secundario}>{titulo}</Text>
                  <Text style={tipografia.texto}>{texto ?? 'Sin dato'}</Text>
                </View>
              )
            })}
          </View>
          <Text style={[estilos.secundario, { fontVariant: ['tabular-nums'] }]}>
            Actualizada el {formatearFechaNumerica(fechaEnZona(anamnesis.actualizada, ZONA_LA_PAZ))}
            {anamnesis.profesional && ` por ${anamnesis.profesional}`}
          </Text>
        </>
      ) : (
        <Text style={estilos.secundario}>
          Todavía no tiene anamnesis: antecedentes, alergias y medicamentos.
        </Text>
      )}
      <Boton
        variante="secundario"
        onPress={() => router.push({ pathname: '/anamnesis', params: { paciente: pacienteId } })}
        icono={(color) => <NotePencilIcon color={color} size={20} weight="bold" />}
      >
        {anamnesis ? 'Actualizar anamnesis' : 'Cargar anamnesis'}
      </Boton>
    </View>
  )
}

/** Quién mandó al paciente y a quién se lo mandó (0019). */
export function SeccionDerivaciones({
  pacienteId,
  derivaciones,
}: {
  pacienteId: string
  derivaciones: Derivacion[]
}) {
  const abrir = (derivacion?: string) =>
    router.push({
      pathname: '/derivacion',
      params: { paciente: pacienteId, ...(derivacion ? { derivacion } : {}) },
    })
  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Derivaciones
      </Text>
      {derivaciones.length === 0 ? (
        <Text style={estilos.secundario}>
          Sin derivaciones. Anota quién te lo mandó o a quién lo mandaste.
        </Text>
      ) : (
        <View style={estilos.lista}>
          {derivaciones.map((d, i) => (
            <View key={d.id} style={[estilos.entrada, i > 0 && estilos.separada]}>
              <View style={estilos.cabecera}>
                <Text style={[tipografia.texto, { flex: 1 }]}>
                  <Text style={{ color: colores.textoSecundario }}>
                    {d.sentido === 'recibida' ? 'Derivado por' : 'Derivado a'}
                  </Text>{' '}
                  <Text style={{ fontFamily: fuentes.medio }}>{d.quien}</Text>
                </Text>
                <Boton
                  variante="fantasma"
                  etiqueta={`Corregir la derivación del ${formatearFechaNumerica(d.fecha)}`}
                  onPress={() => abrir(d.id)}
                  icono={(color) => <PencilSimpleIcon color={color} size={16} weight="bold" />}
                >
                  Corregir
                </Boton>
              </View>
              <Text style={[estilos.secundario, { fontVariant: ['tabular-nums'] }]}>
                {formatearFechaNumerica(d.fecha)}
                {d.motivo && ` · ${d.motivo}`}
              </Text>
            </View>
          ))}
        </View>
      )}
      <Boton
        variante="secundario"
        onPress={() => abrir()}
        icono={(color) => <PlusIcon color={color} size={20} weight="bold" />}
      >
        Agregar derivación
      </Boton>
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: colores.borde },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  titulo: { ...tipografia.texto, fontFamily: fuentes.medio },
  aviso: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radios.tarjeta },
  lista: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.superficie,
  },
  entrada: { gap: 4, paddingHorizontal: 12, paddingVertical: 10 },
  separada: { borderTopWidth: 1, borderTopColor: colores.borde },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
