import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@dental/datos'
import { AppState } from 'react-native'
import { AMBIENTES, type Ambiente } from './config'

type Cliente = SupabaseClient<Database>

/**
 * Un cliente por ambiente (0049): la demo y la cuenta del consultorio. Hablan
 * directo con la base, igual que la web (0017), y RLS decide qué ve cada
 * usuaria. La sesión de cada uno queda guardada aparte en el celular, así no
 * se pide entrar cada día (0007) y en desarrollo no se pisan aunque los dos
 * apunten al mismo Supabase local.
 */
const clientes: Record<Ambiente, Cliente | null> = {
  cuenta: crear('cuenta'),
  demo: crear('demo'),
}

function crear(ambiente: Ambiente): Cliente | null {
  const config = AMBIENTES[ambiente]
  if (!config) return null
  return createClient<Database>(config.url, config.clavePublica, {
    auth: {
      storage: AsyncStorage,
      storageKey: `sifel-sesion-${ambiente}`,
      persistSession: true,
      autoRefreshToken: true,
      // En la app no hay URL de la que leer una sesión.
      detectSessionInUrl: false,
      // Google vuelve con un código que solo sirve junto a lo que la app
      // guardó al salir: si otra app lee el enlace, no puede entrar.
      flowType: 'pkce',
    },
  })
}

export function clienteDe(ambiente: Ambiente): Cliente | null {
  return clientes[ambiente]
}

/** Los ambientes que esta compilación tiene configurados. */
export const ambientesConfigurados = (Object.keys(clientes) as Ambiente[]).filter(
  (a) => clientes[a] !== null,
)

const CLAVE_AMBIENTE = 'sifel-ambiente'
let activo: Ambiente = ambientesConfigurados[0] ?? 'cuenta'
const avisos = new Set<() => void>()

/** Para useSyncExternalStore: avisa cuando cambia el ambiente activo. */
export function suscribirAmbiente(aviso: () => void) {
  avisos.add(aviso)
  return () => void avisos.delete(aviso)
}

function cambiar(ambiente: Ambiente) {
  activo = ambiente
  for (const aviso of avisos) aviso()
}

/** El ambiente al que se entró la última vez, guardado en el celular. */
export async function leerAmbienteGuardado(): Promise<Ambiente> {
  const guardado = await AsyncStorage.getItem(CLAVE_AMBIENTE)
  if ((guardado === 'demo' || guardado === 'cuenta') && clientes[guardado]) cambiar(guardado)
  return activo
}

/** Cambia el ambiente activo antes de entrar. */
export async function usarAmbiente(ambiente: Ambiente) {
  cambiar(ambiente)
  await AsyncStorage.setItem(CLAVE_AMBIENTE, ambiente)
}

export const ambienteActivo = () => activo

function clienteActivo(): Cliente {
  const cliente = clientes[activo]
  if (!cliente) throw new Error(`El ambiente ${activo} no está configurado.`)
  return cliente
}

/**
 * El cliente del ambiente activo. Las consultas y acciones lo usan sin saber
 * a qué ambiente hablan: al salir y entrar en el otro, cambia solo.
 */
export const supabase = new Proxy({} as Cliente, {
  get(_destino, propiedad) {
    const cliente = clienteActivo()
    const valor: unknown = Reflect.get(cliente, propiedad, cliente)
    return typeof valor === 'function' ? valor.bind(cliente) : valor
  },
})

// Con la app en segundo plano no corren los temporizadores: la sesión se
// renueva solo mientras está abierta, y al volver se revisa enseguida.
AppState.addEventListener('change', (estado) => {
  for (const cliente of Object.values(clientes)) {
    if (!cliente) continue
    if (estado === 'active') void cliente.auth.startAutoRefresh()
    else void cliente.auth.stopAutoRefresh()
  }
})
