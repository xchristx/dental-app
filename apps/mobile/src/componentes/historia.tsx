import { evolucionEditable, formatearFechaNumerica, resumenAlergias } from '@dental/core'
import type { Anamnesis, Evolucion } from '@dental/datos'
import { StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { NotePencilIcon, PencilSimpleIcon, WarningIcon } from '@/componentes/iconos'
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
          'Alergias sin registrar. Pregúntale y cárgalas en la anamnesis, desde la web.'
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

const estilos = StyleSheet.create({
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
