import { calcularLlegada, formatearHora, formatearLlegada, ZONA_LA_PAZ } from '@dental/core'
import type { CitaAgenda } from '@dental/datos'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { badges, colores, fuentes, lugares, radios, tipografia } from '@/tema'

/**
 * Una cita en la agenda del día, como `BloqueCita` de la web: fondo pálido y
 * borde izquierdo de 3 px del color del lugar. Al tocarla abre su detalle.
 */
export function BloqueCita({ cita, onPress }: { cita: CitaAgenda; onPress: () => void }) {
  const lugar = lugares[cita.lugar.color]
  const badge = badges[cita.estado]
  const esBloqueo = cita.paciente === null
  const cancelada = cita.estado === 'cancelada'
  const horario = `${formatearHora(cita.inicio, ZONA_LA_PAZ)} – ${formatearHora(cita.fin, ZONA_LA_PAZ)}`
  const titulo = esBloqueo ? (cita.nota ?? 'Ocupada') : cita.paciente
  const detalle = `${esBloqueo ? 'Bloqueo' : (cita.tipo ?? 'Cita')} · ${cita.lugar.nombre}`

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${horario}, ${titulo}, ${detalle}${badge ? `, ${badge.texto}` : ''}`}
      accessibilityHint="Abre el detalle de la cita"
      onPress={onPress}
      style={({ pressed }) => [
        estilos.bloque,
        {
          backgroundColor: lugar.fondo,
          borderLeftColor: lugar.texto,
          opacity: cancelada ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={estilos.fila}>
        <Text style={estilos.hora}>{horario}</Text>
        {badge && (
          <Text style={[estilos.badge, { backgroundColor: badge.fondo, color: badge.color }]}>
            {badge.texto}
          </Text>
        )}
      </View>
      <Text style={[estilos.titulo, cancelada && estilos.tachado]}>{titulo}</Text>
      <Text style={[tipografia.chico, { color: lugar.texto }]}>{detalle}</Text>
      {cita.otraProfesional && <Text style={estilos.secundario}>{cita.otraProfesional}</Text>}
      {cita.estado === 'atendida' && cita.llegada && (
        <Text style={[estilos.secundario, { marginTop: 4 }]}>
          {formatearLlegada(calcularLlegada(cita.inicio, cita.llegada))}
        </Text>
      )}
    </Pressable>
  )
}

/**
 * Badge de estado fuera de la agenda (detalle y ficha), sobre fondo blanco:
 * el de `agendada` y `cancelada` es blanco, así que ahí pasa a `muted`.
 */
export function Badge({ texto, fondo, color }: { texto: string; fondo: string; color: string }) {
  const sobreBlanco = fondo === colores.superficie ? colores.muted : fondo
  return <Text style={[estilos.badge, { backgroundColor: sobreBlanco, color }]}>{texto}</Text>
}

const estilos = StyleSheet.create({
  bloque: { borderRadius: radios.tarjeta, borderLeftWidth: 3, padding: 12 },
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hora: { ...tipografia.chico, color: colores.textoSecundario, fontVariant: ['tabular-nums'] },
  badge: {
    ...tipografia.badge,
    borderRadius: radios.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  titulo: { ...tipografia.texto, fontFamily: fuentes.medio, marginTop: 4 },
  tachado: { textDecorationLine: 'line-through' },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
})
