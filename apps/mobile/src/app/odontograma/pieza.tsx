import {
  describirPieza,
  estadoOdontograma,
  evolucionEditable,
  formatearFechaNumerica,
  textoRegistro,
  type RadiografiaOdontograma,
} from '@dental/core'
import type { Codigo, Odontograma, RegistroCargado } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArchivosLigados } from '@/componentes/archivos'
import { Boton } from '@/componentes/boton'
import { CheckIcon, NotePencilIcon, PlusIcon, ProhibitIcon } from '@/componentes/iconos'
import { COLOR_TEXTO, tratarHallazgo } from '@/componentes/odontograma'
import { Segmentado } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaOdontograma, registroAnulado, rxAnulada } from '@/lib/consultas'
import { useSesion } from '@/lib/sesion'
import { colores, fuentes, MARGEN, radios, tipografia } from '@/tema'

/**
 * Lo registrado en una pieza y sus Rx (0045). Desde la tabla llegan las dos
 * piezas de la fila (la permanente y su temporal) y se elige cuál.
 */
export default function PantallaPieza() {
  const params = useLocalSearchParams<{ paciente: string; piezas: string }>()
  const piezas = params.piezas.split(',').map(Number)
  const odontograma = useQuery(consultaOdontograma(params.paciente))
  const [pieza, setPieza] = useState(piezas[0] ?? 11)

  return (
    <>
      {odontograma.data ? (
        <Contenido
          pacienteId={params.paciente}
          datos={odontograma.data}
          piezas={piezas}
          pieza={pieza}
          onPieza={setPieza}
        />
      ) : (
        <View style={estilos.contenido}>
          {odontograma.isPending ? (
            <Esqueleto alto={200} />
          ) : (
            <MensajeError>
              {odontograma.isError
                ? 'No pudimos leer el odontograma. Revisa tu conexión.'
                : 'No encontramos ese paciente.'}
            </MensajeError>
          )}
        </View>
      )}
    </>
  )
}

function Contenido({
  pacienteId,
  datos,
  piezas,
  pieza,
  onPieza,
}: {
  pacienteId: string
  datos: Odontograma
  piezas: number[]
  pieza: number
  onPieza: (pieza: number) => void
}) {
  const margenes = useSafeAreaInsets()
  const codigos = new Map(datos.codigos.map((c) => [c.id, c]))
  const { tratadoPor } = estadoOdontograma(datos.registros, datos.codigos)
  const deLaPieza = datos.registros.filter((r) => r.pieza === pieza)
  const rxDeLaPieza = datos.rx.filter((r) => r.pieza === pieza)
  const agregar = (pathname: '/odontograma/registro' | '/odontograma/rx') =>
    router.push({ pathname, params: { paciente: pacienteId, pieza: String(pieza) } })

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={estilos.contenido}>
        <View style={{ gap: 4 }}>
          <Text
            accessibilityRole="header"
            style={[tipografia.tituloHoja, { color: colores.texto }]}
          >
            Pieza {pieza}
          </Text>
          <Text style={estilos.secundario}>{describirPieza(pieza)}</Text>
        </View>
        {piezas.length > 1 && (
          <Segmentado
            etiqueta="Pieza"
            valor={String(pieza)}
            onCambiar={(p) => onPieza(Number(p))}
            opciones={piezas.map((p) => ({
              valor: String(p),
              texto: `${p} · ${describirPieza(p).split(' · ')[0]}`,
            }))}
          />
        )}

        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={estilos.subtitulo}>
            Registrado
          </Text>
          {deLaPieza.length === 0 ? (
            <Text style={estilos.secundario}>Nada registrado en esta pieza.</Text>
          ) : (
            <View style={estilos.lista}>
              {deLaPieza.map((r, i) => (
                <FilaRegistro
                  key={r.id}
                  registro={r}
                  primera={i === 0}
                  pacienteId={pacienteId}
                  registros={datos.registros}
                  codigos={codigos}
                  tratadoCon={tratadoPor.get(r.id)}
                />
              ))}
            </View>
          )}
        </View>

        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={estilos.subtitulo}>
            Radiografías (Rx)
          </Text>
          {rxDeLaPieza.length === 0 ? (
            <Text style={estilos.secundario}>Sin Rx de esta pieza.</Text>
          ) : (
            <View style={estilos.lista}>
              {rxDeLaPieza.map((r, i) => (
                <FilaRx key={r.id} rx={r} primera={i === 0} pacienteId={pacienteId} />
              ))}
            </View>
          )}
          <Boton
            variante="secundario"
            onPress={() => agregar('/odontograma/rx')}
            icono={(color) => <CheckIcon color={color} size={20} weight="bold" />}
          >
            {`Agregar Rx a la pieza ${pieza}`}
          </Boton>
        </View>
      </ScrollView>
      <View style={[estilos.pie, { paddingBottom: Math.max(margenes.bottom, 12) }]}>
        <Boton
          onPress={() => agregar('/odontograma/registro')}
          icono={(color) => <PlusIcon color={color} size={20} weight="bold" />}
        >
          {`Agregar a la pieza ${pieza}`}
        </Boton>
      </View>
    </View>
  )
}

function FilaRegistro({
  registro: r,
  primera,
  pacienteId,
  registros,
  codigos,
  tratadoCon,
}: {
  registro: RegistroCargado
  primera: boolean
  pacienteId: string
  registros: RegistroCargado[]
  codigos: Map<string, Codigo>
  tratadoCon: RegistroCargado | undefined
}) {
  const { sesion } = useSesion()
  const [anulando, setAnulando] = useState(false)
  const [pendiente, setPendiente] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const codigoDe = (x: RegistroCargado) => (x.codigoId ? codigos.get(x.codigoId) : undefined)
  const c = codigoDe(r)
  // Una nota sola se muestra en gris, con su texto como título.
  const etiqueta = c ? textoRegistro(r, c) : 'Nota'
  const codigoTratamiento = tratadoCon ? codigoDe(tratadoCon) : undefined
  const resuelto = r.resuelveId ? registros.find((x) => x.id === r.resuelveId) : undefined
  const codigoResuelto = resuelto ? codigoDe(resuelto) : undefined
  const esPendiente = c?.tipo === 'hallazgo' && !tratadoCon
  // Corregir la nota: quien lo cargó, el mismo día (0025).
  const editable = evolucionEditable(
    { autorId: r.autorId, creadaEn: r.creadoEn },
    sesion?.user.id ?? null,
    new Date(),
  )

  async function anular() {
    setPendiente(true)
    setError(null)
    const resultado = await registroAnulado(r.id)
    setPendiente(false)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <View style={[estilos.entrada, !primera && estilos.separada]}>
      <View style={[{ gap: 2 }, tratadoCon && { opacity: 0.6 }]}>
        <Text style={tipografia.chico}>
          <Text
            style={{
              fontFamily: fuentes.medio,
              color: c ? COLOR_TEXTO[c.tipo] : colores.textoSecundario,
              textDecorationLine: tratadoCon ? 'line-through' : 'none',
            }}
          >
            {etiqueta}
          </Text>{' '}
          {c ? c.nombre : r.nota}
        </Text>
        <Text style={[estilos.secundario, estilos.cifras]}>
          {formatearFechaNumerica(r.fecha)}
          {c && r.nota && ` · ${r.nota}`}
        </Text>
        {tratadoCon && (
          <Text style={[estilos.secundario, estilos.cifras]}>
            Tratado el {formatearFechaNumerica(tratadoCon.fecha)}
            {codigoTratamiento && ` con ${textoRegistro(tratadoCon, codigoTratamiento)}`}
          </Text>
        )}
        {resuelto && codigoResuelto && (
          <Text style={estilos.secundario}>Trató {textoRegistro(resuelto, codigoResuelto)}</Text>
        )}
      </View>

      {!tratadoCon && !anulando && (
        <View style={estilos.acciones}>
          {esPendiente && (
            <Boton
              variante="secundario"
              etiqueta={`Marcar ${etiqueta} como tratado`}
              onPress={() => tratarHallazgo(pacienteId, r)}
              icono={(color) => <CheckIcon color={color} size={16} weight="bold" />}
            >
              Marcar como tratado
            </Boton>
          )}
          {editable && (
            <Boton
              variante="fantasma"
              etiqueta={c ? `Editar la nota de ${etiqueta}` : 'Editar la nota'}
              onPress={() =>
                router.push({
                  pathname: '/odontograma/nota',
                  params: { paciente: pacienteId, registro: r.id },
                })
              }
              icono={(color) => <NotePencilIcon color={color} size={16} weight="bold" />}
            >
              {r.nota ? 'Editar nota' : 'Agregar nota'}
            </Boton>
          )}
          <Boton
            variante="fantasmaPeligro"
            etiqueta={c ? `Anular ${etiqueta}` : 'Anular la nota'}
            onPress={() => setAnulando(true)}
            icono={(color) => <ProhibitIcon color={color} size={16} weight="bold" />}
          >
            Anular
          </Boton>
        </View>
      )}

      {anulando && (
        <Confirmar
          texto={`${c ? `¿Anular ${etiqueta}?` : '¿Anular la nota?'} Úsalo solo si se cargó por error.${resuelto ? ' El hallazgo que trató vuelve a quedar pendiente.' : ''}`}
          pendiente={pendiente}
          onNo={() => setAnulando(false)}
          onSi={() => void anular()}
        />
      )}
      {error && <MensajeError>{error}</MensajeError>}
    </View>
  )
}

function FilaRx({
  rx,
  primera,
  pacienteId,
}: {
  rx: RadiografiaOdontograma
  primera: boolean
  pacienteId: string
}) {
  const [anulando, setAnulando] = useState(false)
  const [pendiente, setPendiente] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fecha = formatearFechaNumerica(rx.fecha)

  async function anular() {
    setPendiente(true)
    setError(null)
    const resultado = await rxAnulada(rx.id)
    setPendiente(false)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <View style={[estilos.entrada, !primera && estilos.separada]}>
      <View style={estilos.cabecera}>
        <Text style={[tipografia.chico, estilos.cifras, { flex: 1 }]}>
          Rx del {fecha}
          {rx.nota && <Text style={{ color: colores.textoSecundario }}> · {rx.nota}</Text>}
        </Text>
        {!anulando && (
          <Boton
            variante="fantasmaPeligro"
            etiqueta={`Anular la Rx del ${fecha}`}
            onPress={() => setAnulando(true)}
            icono={(color) => <ProhibitIcon color={color} size={16} weight="bold" />}
          >
            Anular
          </Boton>
        )}
      </View>
      {anulando ? (
        <Confirmar
          texto={`¿Anular la Rx del ${fecha}? Úsalo solo si se cargó por error.`}
          pendiente={pendiente}
          onNo={() => setAnulando(false)}
          onSi={() => void anular()}
        />
      ) : (
        <ArchivosLigados
          pacienteId={pacienteId}
          rxId={rx.id}
          fecha={rx.fecha}
          nombre={`de la Rx del ${fecha}`}
        />
      )}
      {error && <MensajeError>{error}</MensajeError>}
    </View>
  )
}

function Confirmar({
  texto,
  pendiente,
  onNo,
  onSi,
}: {
  texto: string
  pendiente: boolean
  onNo: () => void
  onSi: () => void
}) {
  return (
    <View style={estilos.confirmar}>
      <Text style={[tipografia.chico, { color: colores.peligro }]}>{texto}</Text>
      <View style={estilos.fila}>
        <View style={{ flex: 1 }}>
          <Boton variante="secundario" deshabilitado={pendiente} onPress={onNo}>
            No
          </Boton>
        </View>
        <View style={{ flex: 1 }}>
          <Boton variante="peligro" cargando={pendiente} deshabilitado={pendiente} onPress={onSi}>
            Sí, anular
          </Boton>
        </View>
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, gap: 20, paddingBottom: 32 },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  cifras: { fontVariant: ['tabular-nums'] },
  lista: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.superficie,
  },
  entrada: { gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  separada: { borderTopWidth: 1, borderTopColor: colores.borde },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fila: { flexDirection: 'row', gap: 8 },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.peligroFondo,
  },
  pie: {
    paddingHorizontal: MARGEN,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
  },
})
