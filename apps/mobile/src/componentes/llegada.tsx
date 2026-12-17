import { avisoDeLlegadaTarde, esHoraValida, formatearHora, ZONA_LA_PAZ } from '@dental/core'
import type { CitaAgenda, OpcionesAgendar, ResultadoCita } from '@dental/datos'
import { useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { Campo } from '@/componentes/campo'
import { WarningIcon, WhatsappLogoIcon } from '@/componentes/iconos'
import { MensajeError } from '@/componentes/varios'
import { horaCompleta, horaEscrita } from '@/lib/escritura'
import { extender, llegadaCorregida } from '@/lib/consultas'
import { colores, fuentes, radios, tipografia } from '@/tema'

/**
 * Llegó tarde (0013): si se la atiende completa, a qué hora termina y a quién
 * atrasa. Ofrece extender la cita (si no atrasa a nadie) o avisar por WhatsApp
 * al paciente que sigue. «Mantener el horario» lo esconde hasta volver a abrir.
 */
export function AvisoLlegadaTarde({
  cita,
  citasDelDia,
  opciones,
  pendiente,
  ejecutar,
}: {
  cita: CitaAgenda
  citasDelDia: CitaAgenda[]
  opciones: OpcionesAgendar
  /** La acción del detalle que está en curso, para deshabilitar los botones. */
  pendiente: string | null
  ejecutar: (clave: string, accion: () => Promise<ResultadoCita>) => Promise<void>
}) {
  const [descartado, setDescartado] = useState(false)
  const ocupado = pendiente !== null
  const aviso = avisoDeLlegadaTarde(cita, {
    citas: citasDelDia,
    controlaSillon: (id) => opciones.lugares.find((l) => l.id === id)?.controlaSillon ?? false,
    margenTrasladoMin:
      opciones.profesionales.find((p) => p.id === cita.profesionalId)?.margenTrasladoMin ?? 30,
    ahora: new Date(),
    zona: ZONA_LA_PAZ,
  })
  if (descartado || !aviso) return null

  return (
    <View accessibilityLabel="Llegada tarde" style={estilos.aviso}>
      <View style={estilos.fila}>
        <WarningIcon color={colores.aviso} size={16} weight="bold" style={{ marginTop: 2 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[estilos.texto, estilos.titulo]}>{aviso.llegada}.</Text>
          <Text style={estilos.texto}>{aviso.termina}</Text>
          <Text style={estilos.texto}>{aviso.siguiente}</Text>
          {aviso.avisar && !aviso.avisar.enlace && (
            <Text style={estilos.texto}>
              {aviso.avisar.nombre} no tiene celular guardado para avisarle.
            </Text>
          )}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        {aviso.extender && (
          <Boton
            variante="secundario"
            cargando={pendiente === 'extender'}
            deshabilitado={ocupado}
            onPress={() => void ejecutar('extender', () => extender(cita.id))}
          >
            {aviso.extender}
          </Boton>
        )}
        {aviso.avisar?.enlace && (
          <Boton
            variante="secundario"
            deshabilitado={ocupado}
            onPress={() => {
              const enlace = aviso.avisar?.enlace
              if (enlace) void Linking.openURL(enlace)
            }}
            icono={(color) => <WhatsappLogoIcon color={color} size={20} weight="bold" />}
          >
            {`Avisar a ${aviso.avisar.nombre}`}
          </Boton>
        )}
        <Boton variante="fantasma" deshabilitado={ocupado} onPress={() => setDescartado(true)}>
          Mantener el horario
        </Boton>
      </View>
    </View>
  )
}

/**
 * Corregir la hora real de llegada, si tocó «Llegó» tarde o antes de tiempo.
 * Se escribe con el teclado numérico («1005» se ve «10:05»).
 */
export function CorregirLlegada({ cita }: { cita: CitaAgenda & { llegada: Date } }) {
  const guardada = formatearHora(cita.llegada, ZONA_LA_PAZ)
  const [hora, setHora] = useState(guardada)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const completa = horaCompleta(hora)

  async function guardar() {
    if (!esHoraValida(completa)) {
      setError('Escribe la hora con cuatro cifras, por ejemplo 1005.')
      return
    }
    setError(null)
    setGuardando(true)
    const resultado = await llegadaCorregida(cita.id, completa)
    setGuardando(false)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={[estilos.fila, { alignItems: 'flex-end' }]}>
        <View style={{ flex: 1 }}>
          <Campo
            etiqueta="Hora de llegada"
            keyboardType="number-pad"
            value={hora}
            invalido={error !== null}
            onChangeText={(texto) => {
              setHora(horaEscrita(texto))
              setError(null)
            }}
            onSubmitEditing={() => void guardar()}
            returnKeyType="done"
            maxLength={5}
            style={{ fontVariant: ['tabular-nums'] }}
          />
        </View>
        <Boton
          variante="secundario"
          cargando={guardando}
          deshabilitado={completa === guardada}
          onPress={() => void guardar()}
        >
          Corregir
        </Boton>
      </View>
      {error && <MensajeError>{error}</MensajeError>}
    </View>
  )
}

const estilos = StyleSheet.create({
  aviso: {
    gap: 12,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.avisoFondo,
  },
  fila: { flexDirection: 'row', gap: 8 },
  texto: { ...tipografia.chico, color: colores.aviso },
  titulo: { fontFamily: fuentes.medio },
})
