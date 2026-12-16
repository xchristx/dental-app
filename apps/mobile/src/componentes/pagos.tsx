import {
  formatearFechaNumerica,
  formatearMonto,
  NOMBRE_FORMA_PAGO,
  numeroDeRecibo,
  planillaDePagos,
} from '@dental/core'
import type { Presupuesto } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router, Stack } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Boton } from '@/componentes/boton'
import { CoinsIcon, PlusIcon, SlidersHorizontalIcon } from '@/componentes/iconos'
import { Esqueleto, MensajeError } from '@/componentes/varios'
import { consultaPagos, presupuestoAnulado } from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, TOQUE_MINIMO, tipografia } from '@/tema'

/** Presupuestos y planilla de pagos del paciente (0026), en su ficha. */
export function SeccionPagos({ pacienteId }: { pacienteId: string }) {
  const pagos = useQuery(consultaPagos(pacienteId))

  return (
    <View style={estilos.grupo}>
      <Text accessibilityRole="header" style={estilos.subtitulo}>
        Pagos
      </Text>
      {pagos.isError ? (
        <MensajeError>No pudimos leer los pagos. Revisa tu conexión.</MensajeError>
      ) : !pagos.data ? (
        <Esqueleto alto={120} />
      ) : pagos.data.presupuestos.length === 0 ? (
        <Text style={estilos.secundario}>
          Sin presupuestos. Carga el costo total del tratamiento para llevar la planilla de pagos.
        </Text>
      ) : (
        pagos.data.presupuestos.map((p) => (
          <TarjetaPresupuesto key={p.id} pacienteId={pacienteId} presupuesto={p} />
        ))
      )}
      {pagos.data && (
        <Boton
          variante="secundario"
          onPress={() =>
            router.push({ pathname: '/pagos/presupuesto', params: { paciente: pacienteId } })
          }
          icono={(color) => <PlusIcon color={color} size={20} weight="bold" />}
        >
          Nuevo presupuesto
        </Boton>
      )}
    </View>
  )
}

function TarjetaPresupuesto({
  pacienteId,
  presupuesto: p,
}: {
  pacienteId: string
  presupuesto: Presupuesto
}) {
  const { filas, saldo, pagado } = planillaDePagos(p.totalCentavos, p.movimientos)
  const [anulando, setAnulando] = useState(false)
  const [pendiente, setPendiente] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const params = { paciente: pacienteId, presupuesto: p.id }
  const cuotas = [
    p.cuotaInicialCentavos && `Cuota inicial ${formatearMonto(p.cuotaInicialCentavos)}`,
    p.cuotaSugeridaCentavos && `cuotas de ${formatearMonto(p.cuotaSugeridaCentavos)}`,
  ].filter(Boolean)

  async function anular() {
    setPendiente(true)
    const resultado = await presupuestoAnulado(p.id)
    setPendiente(false)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.cabecera}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {p.descripcion}
          </Text>
          <Text style={[estilos.secundario, estilos.cifras]}>
            Desde el {formatearFechaNumerica(p.fecha)}
            {p.profesional && ` · ${p.profesional}`}
          </Text>
        </View>
        {saldo === 0 && (
          <View style={estilos.pagado}>
            <Text style={[tipografia.chico, { fontFamily: fuentes.medio }]}>Pagado</Text>
          </View>
        )}
      </View>

      <View style={estilos.totales}>
        <Dato etiqueta="Total" valor={formatearMonto(p.totalCentavos)} />
        <Dato etiqueta="Pagado" valor={formatearMonto(pagado)} />
        <Dato etiqueta="Saldo" valor={formatearMonto(saldo)} fuerte />
      </View>
      {cuotas.length > 0 && (
        <Text style={[estilos.secundario, estilos.cifras]}>{cuotas.join(' y ')}</Text>
      )}

      {filas.length > 0 && (
        // La planilla de papel en filas: el saldo anterior es el actual de la
        // fila de arriba, así que en el celular solo va el actual.
        <View accessibilityLabel={`Planilla de pagos de ${p.descripcion}`} style={estilos.planilla}>
          {filas.map(({ movimiento: m, saldoActual }, i) => (
            <View key={m.id} style={[estilos.fila, i > 0 && estilos.separada]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[estilos.secundario, estilos.cifras]}>
                  {formatearFechaNumerica(m.fecha)}
                </Text>
                {m.tipo === 'pago' ? (
                  <>
                    <Text style={[estilos.fuerte, estilos.cifras]}>
                      {formatearMonto(m.montoCentavos)}
                    </Text>
                    <View style={estilos.formaPago}>
                      {m.formaPago && (
                        <Text style={estilos.secundario}>{NOMBRE_FORMA_PAGO[m.formaPago]}</Text>
                      )}
                      {m.numeroRecibo && (
                        <EnlaceRecibo
                          numero={m.numeroRecibo}
                          onPress={() =>
                            router.push({
                              pathname: '/pagos/recibo',
                              params: { paciente: pacienteId, movimiento: m.id },
                            })
                          }
                        />
                      )}
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={[estilos.fuerte, estilos.cifras]}>
                      Ajuste {formatearMonto(m.montoCentavos, { signo: true })}
                    </Text>
                    {m.motivo && <Text style={estilos.secundario}>{m.motivo}</Text>}
                  </>
                )}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text style={estilos.secundario}>Saldo</Text>
                <Text style={[estilos.fuerte, estilos.cifras]}>{formatearMonto(saldoActual)}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {anulando ? (
        <View style={estilos.confirmar}>
          <Text style={[tipografia.chico, { color: colores.peligro }]}>
            ¿Anular este presupuesto? Úsalo solo si se cargó por error.
          </Text>
          <View style={estilos.botones}>
            <View style={{ flex: 1 }}>
              <Boton
                variante="secundario"
                deshabilitado={pendiente}
                onPress={() => setAnulando(false)}
              >
                No
              </Boton>
            </View>
            <View style={{ flex: 1 }}>
              <Boton variante="peligro" cargando={pendiente} onPress={() => void anular()}>
                Sí, anular
              </Boton>
            </View>
          </View>
        </View>
      ) : (
        <View style={estilos.botones}>
          {saldo > 0 && (
            <View style={{ flex: 1 }}>
              <Boton
                etiqueta={`Registrar pago de ${p.descripcion}`}
                onPress={() => router.push({ pathname: '/pagos/pago', params })}
                icono={(color) => <CoinsIcon color={color} size={20} weight="bold" />}
              >
                Registrar pago
              </Boton>
            </View>
          )}
          <View style={{ flex: saldo > 0 ? 0 : 1 }}>
            <Boton
              variante="secundario"
              etiqueta={`Ajuste de ${p.descripcion}`}
              onPress={() => router.push({ pathname: '/pagos/ajuste', params })}
              icono={(color) => <SlidersHorizontalIcon color={color} size={20} weight="bold" />}
            >
              Ajuste
            </Boton>
          </View>
          {p.movimientos.length === 0 && (
            <Boton variante="fantasma" onPress={() => setAnulando(true)}>
              Anular
            </Boton>
          )}
        </View>
      )}
      {error && <MensajeError>{error}</MensajeError>}
    </View>
  )
}

function Dato({
  etiqueta,
  valor,
  fuerte = false,
}: {
  etiqueta: string
  valor: string
  fuerte?: boolean
}) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={estilos.secundario}>{etiqueta}</Text>
      <Text
        style={[
          estilos.cifras,
          fuerte ? { ...tipografia.texto, fontFamily: fuentes.semi } : estilos.fuerte,
        ]}
      >
        {valor}
      </Text>
    </View>
  )
}

/** El N.º de recibo de la planilla: abre el recibo para mandarlo (0028). */
function EnlaceRecibo({ numero, onPress }: { numero: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Ver el recibo ${numeroDeRecibo(numero)}`}
      onPress={onPress}
      // El texto es chico: el área de toque llega a los 44 px.
      hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }}
    >
      <Text style={[estilos.secundario, estilos.enlace]}>{numeroDeRecibo(numero)}</Text>
    </Pressable>
  )
}

/** Mientras se leen los pagos en una pantalla de pagos, o si no se encontró. */
export function CargandoPagos({ titulo, error }: { titulo: string; error: boolean }) {
  return (
    <View style={{ padding: MARGEN, gap: 12 }}>
      <Stack.Screen options={{ title: titulo }} />
      {error ? (
        <MensajeError>
          No pudimos leer los pagos. Revisa tu conexión y vuelve a abrir la ficha.
        </MensajeError>
      ) : (
        <>
          <Esqueleto alto={48} />
          <Esqueleto alto={160} />
        </>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: colores.borde },
  subtitulo: { ...tipografia.texto, fontFamily: fuentes.semi },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  titulo: { ...tipografia.texto, fontFamily: fuentes.medio },
  fuerte: { ...tipografia.chico, fontFamily: fuentes.medio, color: colores.texto },
  cifras: { fontVariant: ['tabular-nums'] },
  tarjeta: {
    gap: 12,
    padding: 12,
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  cabecera: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pagado: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colores.muted,
  },
  totales: { flexDirection: 'row', gap: 8 },
  planilla: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colores.borde },
  fila: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  separada: { borderTopWidth: 1, borderTopColor: colores.borde },
  formaPago: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  enlace: { textDecorationLine: 'underline', fontVariant: ['tabular-nums'] },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: TOQUE_MINIMO },
  confirmar: {
    gap: 8,
    padding: 12,
    borderRadius: radios.tarjeta,
    backgroundColor: colores.peligroFondo,
  },
})
