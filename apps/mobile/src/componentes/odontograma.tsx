import {
  ARCADAS,
  FILAS_ODONTOGRAMA,
  PREGUNTAS_EXAMEN,
  ZONA_LA_PAZ,
  calcularIndices,
  esSuperior,
  examenAlDia,
  estadoOdontograma,
  fechaEnZona,
  formatearFechaNumerica,
  textoRegistro,
  textoRespuesta,
  type RadiografiaOdontograma,
  type RegistroOdontograma,
  type TipoCodigo,
} from '@dental/core'
import type { Codigo, ExamenBucal } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { type ComponentRef, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { Diente, MuestraRayas } from '@/componentes/diente'
import { ArrowRightIcon, CheckIcon, NotePencilIcon } from '@/componentes/iconos'
import { Chip } from '@/componentes/opciones'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaOdontograma } from '@/lib/consultas'
import { colores, fuentes, radios, TOQUE_MINIMO, tipografia } from '@/tema'

export const COLOR_TEXTO: Record<TipoCodigo, string> = {
  hallazgo: colores.odontogramaRojo,
  realizado: colores.odontogramaAzul,
}

/** Abre la pieza (o la fila: la permanente y su temporal) para ver y cargar registros. */
export const abrirPieza = (pacienteId: string, piezas: number[]) =>
  router.push({
    pathname: '/odontograma/pieza',
    params: { paciente: pacienteId, piezas: piezas.join(',') },
  })

/** Marcar un hallazgo como tratado (0021): el formulario de registro con el hallazgo elegido. */
export const tratarHallazgo = (pacienteId: string, hallazgo: RegistroOdontograma) =>
  router.push({
    pathname: '/odontograma/registro',
    params: { paciente: pacienteId, pieza: String(hallazgo.pieza), tratar: hallazgo.id },
  })

/** "Rx del 03/03/2026" o "Rx del 03/03/2026 y del 10/03/2026". */
export const textoRx = (rx: RadiografiaOdontograma[]) =>
  `Rx ${rx.map((r) => `del ${formatearFechaNumerica(r.fecha)}`).join(' y ')}`

/** "Pieza 36: C II-OM (caries), nota: sensibilidad, Rx del 03/03/2026" o "Pieza 36, sin registros". */
function descripcion(
  pieza: number,
  registros: RegistroOdontograma[],
  rx: RadiografiaOdontograma[],
  codigos: Map<string, Codigo>,
) {
  const textos = registros.flatMap((r) => {
    const c = r.codigoId ? codigos.get(r.codigoId) : undefined
    if (c) return [`${textoRegistro(r, c)} (${c.nombre.toLowerCase()})`]
    return r.nota ? [`nota: ${r.nota}`] : []
  })
  if (rx.length) textos.push(textoRx(rx))
  return textos.length ? `Pieza ${pieza}: ${textos.join(', ')}` : `Pieza ${pieza}, sin registros`
}

/** En la ficha del paciente: cuánto hay a tratar, los índices y el botón al odontograma (0020). */
export function ResumenOdontograma({ pacienteId }: { pacienteId: string }) {
  const odontograma = useQuery(consultaOdontograma(pacienteId))
  const datos = odontograma.data
  // Lo pendiente es el plan de tratamiento; lo tratado ya no cuenta (0021).
  const estado = datos && estadoOdontograma(datos.registros, datos.codigos)
  const aTratar = estado?.pendientes.length ?? 0
  const indices = datos && estado && calcularIndices(estado.vigentes, datos.codigos)

  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Odontograma
      </Text>
      {odontograma.isError ? (
        <MensajeError>No pudimos leer el odontograma. Revisa tu conexión.</MensajeError>
      ) : datos && indices ? (
        <Text style={[estilos.secundario, estilos.cifras]}>
          {datos.registros.length === 0
            ? 'Sin registros todavía.'
            : `${aTratar === 1 ? '1 hallazgo' : `${aTratar} hallazgos`} a tratar · CPO-D ${indices.cpod.total} · ceo-d ${indices.ceod.total}`}
        </Text>
      ) : (
        <Esqueleto alto={20} />
      )}
      <Boton
        variante="secundario"
        onPress={() => router.push({ pathname: '/odontograma', params: { paciente: pacienteId } })}
        icono={(color) => <ArrowRightIcon color={color} size={20} weight="bold" />}
      >
        Abrir odontograma
      </Boton>
    </View>
  )
}

/** CPO-D (permanentes) y ceo-d (temporales), de lo vigente (0020). */
export function Indices({ indices }: { indices: ReturnType<typeof calcularIndices> }) {
  return (
    <View style={estilos.indices}>
      <Text style={[tipografia.chico, estilos.cifras]}>
        <Text style={{ fontFamily: fuentes.semi }}>CPO-D {indices.cpod.total}</Text>
        <Text style={{ color: colores.textoSecundario }}>
          {'  '}C {indices.cpod.c} · P {indices.cpod.p} · O {indices.cpod.o}
        </Text>
      </Text>
      <Text style={[tipografia.chico, estilos.cifras]}>
        <Text style={{ fontFamily: fuentes.semi }}>ceo-d {indices.ceod.total}</Text>
        <Text style={{ color: colores.textoSecundario }}>
          {'  '}c {indices.ceod.c} · e {indices.ceod.e} · o {indices.ceod.o}
        </Text>
      </Text>
    </View>
  )
}

export function Leyenda() {
  return (
    <View style={estilos.leyenda}>
      <View style={estilos.muestra}>
        {/* Con rayas, como en el gráfico: no se distingue solo por el color. */}
        <MuestraRayas />
        <Text style={tipografia.chico}>A tratar</Text>
      </View>
      <View style={estilos.muestra}>
        <View style={estilos.cuadroAzul} />
        <Text style={tipografia.chico}>Hecho o en buen estado</Text>
      </View>
    </View>
  )
}

interface Vista {
  /** Al tocar una pieza o una fila. null en un día anterior, que es solo para mirar. */
  onElegir: ((piezas: number[]) => void) | null
  porPieza: Map<number, RegistroOdontograma[]>
  rxPorPieza: Map<number, RadiografiaOdontograma[]>
  codigos: Map<string, Codigo>
}

/**
 * El gráfico de cinco caras, como en la hoja de papel: las 16 piezas de cada
 * arcada a lo ancho y las temporales pegadas a la línea media.
 */
export function Grafico(props: Vista) {
  const [ancho, setAncho] = useState(0)
  // Dos mitades de 8 columnas, con 8 px en la línea media.
  const columna = ancho ? (ancho - 8) / 16 : 0
  const lado = Math.min(40, Math.max(columna - 2, 0))

  const fila = (lista: readonly number[], temporal: boolean) => {
    const mitades = [lista.slice(0, lista.length / 2), lista.slice(lista.length / 2)]
    // Las temporales son 5 por mitad: se completan con huecos lejos de la línea media.
    const huecos = temporal ? Array.from({ length: 8 - lista.length / 2 }, (_, i) => i) : []
    return (
      <View style={estilos.filaGrafico}>
        {mitades.map((mitad, i) => (
          <View key={i} style={estilos.mitad}>
            {i === 0 && huecos.map((h) => <View key={`h${h}`} style={{ flex: 1 }} />)}
            {mitad.map((p) => (
              <BotonDiente key={p} pieza={p} lado={lado} {...props} />
            ))}
            {i === 1 && huecos.map((h) => <View key={`h${h}`} style={{ flex: 1 }} />)}
          </View>
        ))}
      </View>
    )
  }

  return (
    <View
      accessibilityLabel="Gráfico del odontograma"
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      style={estilos.grafico}
    >
      {ancho > 0 && (
        <>
          {fila(ARCADAS.superiorPermanente, false)}
          {fila(ARCADAS.superiorTemporal, true)}
          <View style={estilos.oclusal} />
          {fila(ARCADAS.inferiorTemporal, true)}
          {fila(ARCADAS.inferiorPermanente, false)}
        </>
      )}
    </View>
  )
}

function BotonDiente({
  onElegir,
  pieza,
  lado,
  porPieza,
  rxPorPieza,
  codigos,
}: Vista & { pieza: number; lado: number }) {
  const registros = porPieza.get(pieza) ?? []
  const rx = rxPorPieza.get(pieza) ?? []
  // Los códigos que se dibujan como texto van escritos debajo o encima del diente.
  const textos = registros.flatMap((r) => {
    const c = r.codigoId ? codigos.get(r.codigoId) : undefined
    return c?.simbolo === 'texto' ? [{ id: r.id, texto: c.abreviatura, tipo: c.tipo }] : []
  })
  // Un punto gris avisa que la pieza tiene una nota.
  const tieneNota = registros.some((r) => r.codigoId === null)
  const superior = esSuperior(pieza)
  const numero = <Text style={estilos.numero}>{pieza}</Text>
  const etiquetas = (
    <View style={estilos.etiquetas}>
      {textos.map((t) => (
        <Text
          key={t.id}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[estilos.etiqueta, { color: COLOR_TEXTO[t.tipo] }]}
        >
          {t.texto}
        </Text>
      ))}
      {tieneNota && <Text style={[estilos.etiqueta, { color: colores.textoSecundario }]}>•</Text>}
      {rx.length > 0 && <Text style={estilos.etiqueta}>Rx</Text>}
    </View>
  )
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={descripcion(pieza, registros, rx, codigos)}
      disabled={!onElegir}
      onPress={() => onElegir?.([pieza])}
      style={({ pressed }) => [estilos.diente, pressed && { backgroundColor: colores.muted }]}
    >
      {superior ? numero : etiquetas}
      <Diente pieza={pieza} registros={registros} codigos={codigos} lado={lado} />
      {superior ? etiquetas : numero}
    </Pressable>
  )
}

/** La tabla de la ficha en papel: por fila, la permanente y su temporal. Filas de 44 px o más. */
export function Tabla({ onElegir, porPieza, rxPorPieza, codigos }: Vista) {
  // Los textos de una columna (hallazgos o realizados) de las piezas de la fila.
  const columna = (piezas: number[], tipo: TipoCodigo) =>
    piezas.flatMap((p) =>
      (porPieza.get(p) ?? []).flatMap((r) => {
        const c = r.codigoId ? codigos.get(r.codigoId) : undefined
        if (c?.tipo !== tipo) return []
        // En una fila con temporal, lo de la temporal lleva su número.
        const prefijo = piezas.length > 1 && p === piezas[1] ? `${p} ` : ''
        return [{ id: r.id, texto: prefijo + textoRegistro(r, c) }]
      }),
    )
  // Las notas solas van debajo, a lo ancho.
  const notas = (piezas: number[]) =>
    piezas.flatMap((p) =>
      (porPieza.get(p) ?? []).flatMap((r) => {
        if (r.codigoId !== null || !r.nota) return []
        const prefijo = piezas.length > 1 && p === piezas[1] ? `${p}: ` : ''
        return [{ id: r.id, texto: prefijo + r.nota }]
      }),
    )

  return (
    <View style={estilos.tabla}>
      <View
        style={[estilos.filaTabla, estilos.cabeceraTabla]}
        importantForAccessibility="no-hide-descendants"
      >
        <Text style={[estilos.celdaPieza, estilos.titulo]}>Pieza</Text>
        <Text style={[estilos.celda, estilos.titulo]}>A tratar</Text>
        <Text style={[estilos.celda, estilos.titulo]}>Hecho</Text>
        <Text style={[estilos.celdaRx, estilos.titulo]}>Rx</Text>
      </View>
      {FILAS_ODONTOGRAMA.map(({ permanente, temporal }, i) => {
        const piezas = temporal ? [permanente, temporal] : [permanente]
        const hallazgos = columna(piezas, 'hallazgo')
        const realizados = columna(piezas, 'realizado')
        const notasDeLaFila = notas(piezas)
        // Como en papel: un ✓ si se tomó la radiografía (0023).
        const conRx = piezas.filter((p) => rxPorPieza.has(p))
        const etiqueta = [
          `Pieza ${permanente}${temporal ? ` y ${temporal}` : ''}`,
          hallazgos.length ? `A tratar: ${hallazgos.map((h) => h.texto).join(', ')}` : '',
          realizados.length ? `Hecho: ${realizados.map((h) => h.texto).join(', ')}` : '',
          ...conRx.map(
            (p) => `${textoRx(rxPorPieza.get(p) ?? [])}${piezas.length > 1 ? ` (pieza ${p})` : ''}`,
          ),
          ...notasDeLaFila.map((n) => `Nota: ${n.texto}`),
        ]
          .filter(Boolean)
          .join('. ')
        return (
          <Pressable
            key={permanente}
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
            disabled={!onElegir}
            onPress={() => onElegir?.(piezas)}
            style={({ pressed }) => [
              estilos.filaTabla,
              i > 0 && estilos.separada,
              pressed && { backgroundColor: colores.muted },
            ]}
          >
            <Text style={[estilos.celdaPieza, estilos.cifras]}>
              <Text style={{ fontFamily: fuentes.medio }}>{permanente}</Text>
              {temporal && <Text style={{ color: colores.textoSecundario }}> · {temporal}</Text>}
            </Text>
            <View style={estilos.celda}>
              {hallazgos.map((h) => (
                <Text key={h.id} style={[tipografia.chico, { color: colores.odontogramaRojo }]}>
                  {h.texto}
                </Text>
              ))}
            </View>
            <View style={estilos.celda}>
              {realizados.map((h) => (
                <Text key={h.id} style={[tipografia.chico, { color: colores.odontogramaAzul }]}>
                  {h.texto}
                </Text>
              ))}
            </View>
            <View style={estilos.celdaRx}>
              {conRx.map((p) => (
                <View key={p} style={estilos.rx}>
                  {/* En una fila con temporal, la de la temporal lleva su número. */}
                  {piezas.length > 1 && p === piezas[1] && (
                    <Text style={[tipografia.badge, { color: colores.textoSecundario }]}>{p}</Text>
                  )}
                  <CheckIcon color={colores.texto} size={16} weight="bold" />
                </View>
              ))}
            </View>
            {notasDeLaFila.length > 0 && (
              <View style={estilos.notas}>
                {notasDeLaFila.map((n) => (
                  <Text key={n.id} style={estilos.secundario}>
                    Nota: {n.texto}
                  </Text>
                ))}
              </View>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}

/** Hallazgos sin tratar, por pieza (0021). Sale de los registros: no se guarda aparte. */
export function PlanDeTratamiento({
  pacienteId,
  pendientes,
  codigos,
  dia,
}: {
  pacienteId: string
  pendientes: RegistroOdontograma[]
  codigos: Map<string, Codigo>
  /** Un día anterior: lo que estaba pendiente entonces, sin botones. */
  dia: string | null
}) {
  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        {dia ? `Pendiente al ${formatearFechaNumerica(dia)}` : 'Plan de tratamiento'}
      </Text>
      {pendientes.length === 0 ? (
        <Text style={estilos.secundario}>No hay hallazgos pendientes.</Text>
      ) : (
        <View style={estilos.lista}>
          {pendientes.map((r, i) => {
            const c = r.codigoId ? codigos.get(r.codigoId) : undefined
            if (!c) return null
            const texto = textoRegistro(r, c)
            return (
              <View key={r.id} style={[estilos.entrada, i > 0 && estilos.separada]}>
                <Text style={[tipografia.chico, { flex: 1 }]}>
                  <Text style={[estilos.cifras, { fontFamily: fuentes.medio }]}>
                    Pieza {r.pieza}
                  </Text>
                  {' · '}
                  <Text style={{ fontFamily: fuentes.medio, color: colores.odontogramaRojo }}>
                    {texto}
                  </Text>{' '}
                  {c.nombre}
                  {r.nota && <Text style={{ color: colores.textoSecundario }}> · {r.nota}</Text>}
                </Text>
                {!dia && (
                  <Boton
                    variante="secundario"
                    etiqueta={`Marcar ${texto} de la pieza ${r.pieza} como tratado`}
                    onPress={() => tratarHallazgo(pacienteId, r)}
                    icono={(color) => <CheckIcon color={color} size={16} weight="bold" />}
                  >
                    Tratar
                  </Boton>
                )}
              </View>
            )
          })}
        </View>
      )}
    </View>
  )
}

/**
 * Ver la boca como estaba un día con registros, del odontograma inicial a hoy
 * (0047). Sin control deslizante nativo: cada día es una opción
 * que se toca, como en «Agendar» (0039), y la fila se desliza de lado.
 */
export function LineaDeTiempo({
  fechas,
  dia,
  onCambiar,
}: {
  /** Los días con registros, del más viejo al más nuevo. */
  fechas: string[]
  /** El día elegido, o null si es hoy. */
  dia: string | null
  onCambiar: (dia: string | null) => void
}) {
  const fila = useRef<ComponentRef<typeof ScrollView>>(null)
  const ultima = fechas.length - 1
  const etiqueta = (i: number) => {
    const fecha = formatearFechaNumerica(fechas[i] ?? '')
    if (i === ultima) return `Hoy (último registro, ${fecha})`
    return i === 0 ? `${fecha} (inicial)` : fecha
  }
  return (
    <View style={{ gap: 8 }}>
      <Text style={estilos.tituloLinea}>Ver la boca al</Text>
      <ScrollView
        ref={fila}
        horizontal
        showsHorizontalScrollIndicator={false}
        // Empieza mostrando hoy, que está al final.
        onContentSizeChange={() => {
          if (!dia) fila.current?.scrollToEnd({ animated: false })
        }}
        accessibilityRole="radiogroup"
        accessibilityLabel="Ver la boca al"
        contentContainerStyle={estilos.fechas}
      >
        {fechas.map((fecha, i) => (
          <Chip
            key={fecha}
            numeros
            elegida={i === ultima ? dia === null : dia === fecha}
            etiqueta={etiqueta(i)}
            onPress={() => onCambiar(i === ultima ? null : fecha)}
          >
            {i === ultima ? 'Hoy' : formatearFechaNumerica(fecha)}
          </Chip>
        ))}
      </ScrollView>
      {dia && (
        <View style={estilos.pasado}>
          <Text style={[tipografia.chico, { flex: 1 }]}>
            Así estaba el {formatearFechaNumerica(dia)}. Es solo para mirar.
          </Text>
          <Boton variante="secundario" onPress={() => onCambiar(null)}>
            Volver a hoy
          </Boton>
        </View>
      )}
    </View>
  )
}

/** Higiene, oclusión y observaciones (0024). Cada vez que se guarda queda una versión nueva. */
export function SeccionExamenBucal({
  pacienteId,
  examenes,
  dia,
}: {
  pacienteId: string
  /** De la versión más nueva a la más vieja. */
  examenes: ExamenBucal[]
  /** Un día anterior: la versión vigente entonces, solo para mirar. */
  dia: string | null
}) {
  const examen = dia ? examenAlDia(examenes, dia) : (examenes[0] ?? null)
  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Examen bucal
      </Text>
      {examen ? (
        <>
          <View style={estilos.lista}>
            {PREGUNTAS_EXAMEN.map(({ campo, texto }, i) => (
              <View key={campo} style={[estilos.respuesta, i > 0 && estilos.separada]}>
                <Text style={[estilos.secundario, { flex: 1 }]}>{texto}</Text>
                <Text
                  style={[
                    tipografia.chico,
                    examen[campo] === null
                      ? { color: colores.textoSecundario }
                      : { fontFamily: fuentes.medio },
                  ]}
                >
                  {textoRespuesta(examen[campo])}
                </Text>
              </View>
            ))}
            <View style={[estilos.entradaTexto, estilos.separada]}>
              <Text style={estilos.secundario}>Oclusión</Text>
              <Text style={tipografia.chico}>{examen.oclusion ?? 'Sin dato'}</Text>
            </View>
            <View style={[estilos.entradaTexto, estilos.separada]}>
              <Text style={estilos.secundario}>Observaciones</Text>
              <Text style={tipografia.chico}>{examen.observaciones ?? 'Sin dato'}</Text>
            </View>
          </View>
          <Text style={[estilos.secundario, estilos.cifras]}>
            Actualizado el {formatearFechaNumerica(fechaEnZona(examen.actualizado, ZONA_LA_PAZ))}
            {examen.profesional && ` por ${examen.profesional}`}
          </Text>
        </>
      ) : (
        <Text style={estilos.secundario}>
          {dia
            ? 'Todavía no tenía examen bucal.'
            : 'Todavía no tiene examen bucal: higiene, oclusión y observaciones.'}
        </Text>
      )}
      {!dia && (
        <Boton
          variante="secundario"
          onPress={() =>
            router.push({ pathname: '/odontograma/examen', params: { paciente: pacienteId } })
          }
          icono={(color) => <NotePencilIcon color={color} size={20} weight="bold" />}
        >
          {examen ? 'Actualizar examen bucal' : 'Cargar examen bucal'}
        </Boton>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: colores.borde },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  titulo: { ...tipografia.badge, color: colores.textoSecundario },
  cifras: { fontVariant: ['tabular-nums'] },
  indices: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 4 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  muestra: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cuadroAzul: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: colores.odontogramaAzul,
  },
  grafico: {
    gap: 4,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.superficie,
  },
  filaGrafico: { flexDirection: 'row', gap: 8 },
  mitad: { flex: 1, flexDirection: 'row' },
  oclusal: { height: 1, marginVertical: 4, backgroundColor: colores.borde },
  diente: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
    borderRadius: radios.campo,
  },
  numero: { ...tipografia.badge, color: colores.textoSecundario, fontVariant: ['tabular-nums'] },
  etiquetas: { minHeight: 14, alignItems: 'center' },
  etiqueta: { fontFamily: fuentes.medio, fontSize: 11, lineHeight: 14, color: colores.texto },
  tabla: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.superficie,
  },
  cabeceraTabla: { minHeight: 0, paddingVertical: 8 },
  filaTabla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    minHeight: TOQUE_MINIMO,
    paddingHorizontal: 12,
    paddingVertical: 12,
    columnGap: 8,
  },
  celdaPieza: { ...tipografia.chico, width: 56 },
  celda: { flex: 1 },
  celdaRx: { width: 32, alignItems: 'flex-end' },
  rx: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  notas: { width: '100%', paddingLeft: 64, paddingTop: 4 },
  lista: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.superficie,
  },
  entrada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  respuesta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  entradaTexto: { gap: 2, paddingHorizontal: 12, paddingVertical: 8 },
  separada: { borderTopWidth: 1, borderTopColor: colores.borde },
  tituloLinea: { ...tipografia.chico, fontFamily: fuentes.medio },
  fechas: { gap: 8 },
  pasado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.avisoFondo,
  },
})
