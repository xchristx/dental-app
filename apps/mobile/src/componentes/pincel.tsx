import {
  ZONA_LA_PAZ,
  errorDeRegistro,
  fechaEnZona,
  textoRegistro,
  type Cara,
  type TipoCodigo,
} from '@dental/core'
import type { Codigo } from '@dental/datos'
import { randomUUID } from 'expo-crypto'
import { useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Boton } from '@/componentes/boton'
import { CarasGrandes } from '@/componentes/diente'
import { ArrowCounterClockwiseIcon, PaintBrushIcon } from '@/componentes/iconos'
import { Chip, GrupoOpciones } from '@/componentes/opciones'
import { MensajeError } from '@/componentes/varios'
import { registroAgregado, registroAnulado } from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, sombraHoja, tipografia, veloHoja } from '@/tema'

const ROMANOS = ['I', 'II', 'III', 'IV']

const GRUPOS: { tipo: TipoCodigo; titulo: string }[] = [
  { tipo: 'hallazgo', titulo: 'Hallazgos (rojo, a tratar)' },
  { tipo: 'realizado', titulo: 'Realizados (azul, hecho o en buen estado)' },
]

/**
 * Modo pincel, como en la web (0047): se elige el código una vez y se tocan
 * piezas seguidas en el gráfico. Sin caras se agrega al instante; con caras
 * se abre una hoja para elegirlas. Lo último agregado se puede deshacer.
 */
export function usePincel({
  codigos,
  pacienteId,
  organizacionId,
  onActivar,
}: {
  codigos: Codigo[]
  pacienteId: string
  organizacionId: string
  /** Al encender el pincel: pasa al gráfico. */
  onActivar: () => void
}) {
  // null: apagado. '': encendido, sin código elegido todavía.
  const [codigoId, setCodigoId] = useState<string | null>(null)
  const [grado, setGrado] = useState<number | null>(null)
  const [piezaConCaras, setPiezaConCaras] = useState<number | null>(null)
  const [caras, setCaras] = useState<Cara[]>([])
  const [ultimo, setUltimo] = useState<{ id: string; texto: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Cuántos guardados hay en curso: los toques seguidos no esperan al anterior, como en la web.
  const [enCurso, setEnCurso] = useState(0)
  const pendiente = enCurso > 0
  // Los guardados pueden terminar en otro orden: «Deshacer» apunta a la
  // última pieza que se tocó, no a la última que terminó de guardarse.
  const toques = useRef(0)
  const mostrado = useRef(0)

  const codigo = codigos.find((c) => c.id === codigoId)
  const activo = codigoId !== null

  async function agregar(pieza: number, carasElegidas: Cara[] | null) {
    if (!codigo) return
    const datos = {
      id: randomUUID(),
      pacienteId,
      codigoId: codigo.id,
      resuelveId: null,
      pieza,
      caras: carasElegidas,
      grado: codigo.usaGrado ? grado : null,
      nota: null,
      fecha: fechaEnZona(new Date(), ZONA_LA_PAZ),
    }
    const falta = errorDeRegistro(codigo, datos)
    if (falta) {
      setError(falta)
      return
    }
    setError(null)
    const toque = ++toques.current
    setEnCurso((n) => n + 1)
    const r = await registroAgregado(datos, organizacionId)
    setEnCurso((n) => n - 1)
    if (!r.ok) {
      setError(r.error)
      return
    }
    if (toque > mostrado.current) {
      mostrado.current = toque
      setUltimo({ id: datos.id, texto: `${textoRegistro(datos, codigo)} en la ${pieza}` })
    }
    setPiezaConCaras(null)
  }

  /** Tocar una pieza con el pincel encendido. */
  function tocar(pieza: number) {
    if (!codigo) {
      setError('Elige primero qué vas a marcar.')
      return
    }
    if (codigo.porCaras) {
      setCaras([])
      setError(null)
      setPiezaConCaras(pieza)
    } else void agregar(pieza, null)
  }

  async function deshacer() {
    if (!ultimo) return
    setEnCurso((n) => n + 1)
    const r = await registroAnulado(ultimo.id)
    setEnCurso((n) => n - 1)
    if (r.ok) setUltimo(null)
    else setError(r.error)
  }

  function terminar() {
    setCodigoId(null)
    setGrado(null)
    setUltimo(null)
    setError(null)
    setPiezaConCaras(null)
  }

  const boton = (
    <Boton
      variante={activo ? 'principal' : 'secundario'}
      etiqueta={activo ? 'Pincel encendido. Tócalo para terminar.' : 'Pincel'}
      onPress={() => {
        if (activo) terminar()
        else {
          setCodigoId('')
          onActivar()
        }
      }}
      icono={(color) => <PaintBrushIcon color={color} size={20} weight="bold" />}
    >
      Pincel
    </Boton>
  )

  const barra = activo && (
    <View style={estilos.barra}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        Marcar con el pincel
      </Text>
      {GRUPOS.map(({ tipo, titulo }) => (
        <GrupoOpciones key={tipo} titulo={titulo}>
          {codigos
            .filter((c) => c.activo && c.tipo === tipo)
            .map((c) => (
              // Solo la abreviatura, para que el gráfico quede cerca; el nombre va abajo.
              <Chip
                key={c.id}
                elegida={codigoId === c.id}
                etiqueta={`${c.abreviatura}, ${c.nombre}`}
                onPress={() => {
                  setCodigoId(c.id)
                  setGrado(null)
                  setError(null)
                }}
              >
                {c.abreviatura}
              </Chip>
            ))}
        </GrupoOpciones>
      ))}
      {codigo?.usaGrado && (
        <GrupoOpciones titulo="Grado">
          <Chip elegida={grado === null} onPress={() => setGrado(null)}>
            Sin grado
          </Chip>
          {ROMANOS.map((romano, i) => (
            <Chip
              key={romano}
              elegida={grado === i + 1}
              etiqueta={`Grado ${romano}`}
              onPress={() => setGrado(i + 1)}
            >
              {romano}
            </Chip>
          ))}
        </GrupoOpciones>
      )}
      <Text style={tipografia.chico}>
        {codigo ? (
          <>
            <Text style={{ fontFamily: fuentes.medio }}>
              {codigo.abreviatura} · {codigo.nombre}
            </Text>
            {codigo.porCaras
              ? '. Toca una pieza en el gráfico y elige las caras.'
              : '. Cada pieza que toques en el gráfico se marca al instante.'}
          </>
        ) : (
          'Elige qué marcar y después toca las piezas en el gráfico.'
        )}
      </Text>
      <Boton variante="secundario" onPress={terminar}>
        Terminar
      </Boton>
    </View>
  )

  // Debajo del gráfico, donde se está tocando: lo último que se agregó o el error.
  const estado = activo && (error || ultimo) && piezaConCaras === null && (
    <View accessibilityLiveRegion="polite">
      {error ? (
        <MensajeError>{error}</MensajeError>
      ) : (
        ultimo && (
          <View style={estilos.ultimo}>
            <Text style={[tipografia.chico, { flex: 1 }]}>Agregado {ultimo.texto}.</Text>
            <Boton
              variante="fantasma"
              deshabilitado={pendiente}
              etiqueta={`Deshacer ${ultimo.texto}`}
              onPress={() => void deshacer()}
              icono={(color) => <ArrowCounterClockwiseIcon color={color} size={16} weight="bold" />}
            >
              Deshacer
            </Boton>
          </View>
        )
      )}
    </View>
  )

  const hoja = (
    <HojaCaras
      pieza={piezaConCaras}
      codigo={codigo}
      grado={grado}
      caras={caras}
      error={error}
      pendiente={pendiente}
      onCaras={(nuevas) => {
        setError(null)
        setCaras(nuevas)
      }}
      onCerrar={() => {
        setPiezaConCaras(null)
        setError(null)
      }}
      onAgregar={(pieza) => void agregar(pieza, caras)}
    />
  )

  return { activo, tocar, terminar, boton, barra, estado, hoja }
}

/** Elegir las caras de la pieza tocada con un código que va por caras. */
function HojaCaras({
  pieza,
  codigo,
  grado,
  caras,
  error,
  pendiente,
  onCaras,
  onCerrar,
  onAgregar,
}: {
  pieza: number | null
  codigo: Codigo | undefined
  grado: number | null
  caras: Cara[]
  error: string | null
  pendiente: boolean
  onCaras: (caras: Cara[]) => void
  onCerrar: () => void
  onAgregar: (pieza: number) => void
}) {
  const margenes = useSafeAreaInsets()
  return (
    <Modal
      visible={pieza !== null && codigo !== undefined}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCerrar}
    >
      <View style={estilos.fondo}>
        {/* Tocar afuera cierra la hoja, como el botón «Atrás». */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          onPress={onCerrar}
          style={{ flex: 1 }}
        />
        {pieza !== null && codigo && (
          <View style={[estilos.hoja, { paddingBottom: Math.max(margenes.bottom, 12) + 8 }]}>
            <ScrollView contentContainerStyle={{ gap: 16 }}>
              <View style={{ gap: 4 }}>
                <Text
                  accessibilityRole="header"
                  style={[tipografia.tituloHoja, { color: colores.texto }]}
                >
                  Pieza {pieza}
                </Text>
                <Text style={estilos.secundario}>
                  {codigo.abreviatura} · {codigo.nombre}
                  {grado && ` · grado ${ROMANOS[grado - 1]}`}
                </Text>
              </View>
              <CarasGrandes pieza={pieza} caras={caras} tipo={codigo.tipo} onCambiar={onCaras} />
            </ScrollView>
            {error && <MensajeError>{error}</MensajeError>}
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}>
                <Boton variante="secundario" deshabilitado={pendiente} onPress={onCerrar}>
                  Cancelar
                </Boton>
              </View>
              <View style={{ flex: 2 }}>
                <Boton
                  cargando={pendiente}
                  deshabilitado={pendiente}
                  onPress={() => onAgregar(pieza)}
                >
                  {pendiente ? 'Guardando…' : `Agregar a la pieza ${pieza}`}
                </Boton>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  )
}

const estilos = StyleSheet.create({
  titulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  barra: {
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.superficie,
  },
  ultimo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.muted,
  },
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: veloHoja },
  hoja: {
    maxHeight: '85%',
    gap: 12,
    padding: MARGEN,
    borderTopLeftRadius: radios.hoja,
    borderTopRightRadius: radios.hoja,
    backgroundColor: colores.superficie,
    ...sombraHoja,
  },
  fila: { flexDirection: 'row', gap: 8 },
})
