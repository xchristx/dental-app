import {
  evolucionEditable,
  fechaEnZona,
  formatearFechaNumerica,
  resumenAlergias,
  ZONA_LA_PAZ,
} from '@dental/core'
import type { Anamnesis, Derivacion, Evolucion } from '@dental/datos'
import { router } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { NotePencilIcon, PencilSimpleIcon, PlusIcon, WarningIcon } from '@/componentes/iconos'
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
  const ahora = new Date()
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        Evolución
      </Text>
      {evoluciones.length > 0 && (
        <View style={estilos.lista}>
          {evoluciones.map((e, i) => (
            <View key={e.id} style={[estilos.entrada, i > 0 && estilos.separada]}>
              <View style={estilos.cabecera}>
                <Text style={[estilos.secundario, { flex: 1, fontVariant: ['tabular-nums'] }]}>
                  {formatearFechaNumerica(e.fecha)}
                  {e.profesional && ` · ${e.profesional}`}
                </Text>
                {evolucionEditable(e, usuarioId, ahora) && (
                  <Boton
                    variante="fantasma"
                    etiqueta={`Corregir la evolución del ${formatearFechaNumerica(e.fecha)}`}
                    onPress={() => onEscribir(e)}
                    icono={(color) => <PencilSimpleIcon color={color} size={16} weight="bold" />}
                  >
                    Corregir
                  </Boton>
                )}
              </View>
              <Text style={tipografia.texto}>{e.texto}</Text>
            </View>
          ))}
        </View>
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
