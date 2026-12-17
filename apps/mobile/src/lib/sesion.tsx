import type { Session } from '@supabase/supabase-js'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { queryClient } from './consultas'
import { CUENTA_DEMO, GOOGLE_HABILITADO, HAY_DEMO, type Ambiente } from './config'
import {
  ambienteActivo,
  ambientesConfigurados,
  clienteDe,
  leerAmbienteGuardado,
  suscribirAmbiente,
  supabase,
  usarAmbiente,
} from './supabase'
import { parametrosDeUrl } from './url'

interface EstadoSesion {
  /** undefined mientras se lee la sesión guardada en el celular. */
  sesion: Session | null | undefined
  /** La demo o la cuenta del consultorio (0049). */
  ambiente: Ambiente
}

const ContextoSesion = createContext<EstadoSesion>({ sesion: undefined, ambiente: 'cuenta' })

/**
 * Lleva la sesión de Supabase a React: entrar y salir cambian las pantallas.
 * Cada ambiente tiene su sesión; vale la del ambiente al que se entró.
 */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const ambiente = useSyncExternalStore(suscribirAmbiente, ambienteActivo)
  const [ambienteLeido, setAmbienteLeido] = useState(false)
  const [sesiones, setSesiones] = useState<Partial<Record<Ambiente, Session | null>>>({})

  useEffect(() => {
    let vigente = true
    void leerAmbienteGuardado().then(() => vigente && setAmbienteLeido(true))
    const bajas = ambientesConfigurados.map((a) => {
      const cliente = clienteDe(a)
      if (!cliente) return () => {}
      void cliente.auth.getSession().then(({ data }) => {
        if (vigente) setSesiones((s) => ({ ...s, [a]: data.session }))
      })
      const { data } = cliente.auth.onAuthStateChange((_evento, nueva) =>
        setSesiones((s) => ({ ...s, [a]: nueva })),
      )
      return () => data.subscription.unsubscribe()
    })
    return () => {
      vigente = false
      for (const baja of bajas) baja()
    }
  }, [])

  const sesion = ambienteLeido ? sesiones[ambiente] : undefined
  return <ContextoSesion.Provider value={{ sesion, ambiente }}>{children}</ContextoSesion.Provider>
}

export const useSesion = () => useContext(ContextoSesion)

/** Con error null no se muestra nada: por ejemplo, si cerró la página de Google. */
export type ResultadoEntrar = { ok: true } | { ok: false; error: string | null }

const ERROR_CONEXION = 'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.'
const ERROR_GOOGLE = 'No pudimos entrar con Google. Inténtalo de nuevo.'
const SIN_ACCESO =
  'Esa cuenta de Google todavía no tiene acceso. Pídele una invitación a quien administra la agenda.'

// Queda en el registro de Android. Nunca se registran el correo ni la contraseña.
function registrarError(
  accion: string,
  error: { code?: string | undefined; status?: number | undefined; message: string },
) {
  console.error(
    `[${accion}] código=${error.code ?? '-'} estado=${error.status ?? '-'}: ${error.message}`,
  )
}

/** Correo y contraseña: la cuenta del consultorio. */
export async function entrarConCorreo(
  correo: string,
  contrasena: string,
): Promise<ResultadoEntrar> {
  if (!correo.trim() || !contrasena) {
    return { ok: false, error: 'Escribe tu correo y tu contraseña.' }
  }
  await usarAmbiente('cuenta')
  const { error } = await supabase.auth.signInWithPassword({
    email: correo.trim(),
    password: contrasena,
  })
  if (error) {
    if (error.code !== 'invalid_credentials') registrarError('entrar', error)
    return {
      ok: false,
      error:
        error.code === 'invalid_credentials'
          ? 'El correo o la contraseña no son correctos.'
          : ERROR_CONEXION,
    }
  }
  return { ok: true }
}

export async function entrarComoDemo(): Promise<ResultadoEntrar> {
  if (!HAY_DEMO) {
    return { ok: false, error: 'La entrada de demostración no está disponible.' }
  }
  await usarAmbiente('demo')
  const { error } = await supabase.auth.signInWithPassword({
    email: CUENTA_DEMO.correo,
    password: CUENTA_DEMO.contrasena,
  })
  if (error) {
    registrarError('entrar-demo', error)
    return { ok: false, error: ERROR_CONEXION }
  }
  return { ok: true }
}

/**
 * Google, en una pestaña del navegador del sistema (0049). Vuelve a la app
 * con sifel://auth/callback y un código que se cambia por la sesión. Sin
 * registro público (0030), una cuenta sin invitación vuelve con un error.
 */
export async function entrarConGoogle(): Promise<ResultadoEntrar> {
  const cliente = clienteDe('cuenta')
  if (!GOOGLE_HABILITADO || !cliente) return { ok: false, error: ERROR_GOOGLE }

  const vuelta = Linking.createURL('auth/callback')
  const { data, error } = await cliente.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: vuelta, skipBrowserRedirect: true },
  })
  if (error || !data.url) {
    registrarError('entrar-google', error ?? { message: 'Supabase no devolvió la URL de Google.' })
    return { ok: false, error: ERROR_CONEXION }
  }

  const resultado = await WebBrowser.openAuthSessionAsync(data.url, vuelta)
  if (resultado.type !== 'success') return { ok: false, error: null }

  const parametros = parametrosDeUrl(resultado.url)
  const motivo = parametros.get('error_description') ?? parametros.get('error')
  if (motivo) {
    registrarError('entrar-google', { message: motivo })
    return { ok: false, error: /signups? not allowed/i.test(motivo) ? SIN_ACCESO : ERROR_GOOGLE }
  }
  const codigo = parametros.get('code')
  if (!codigo) return { ok: false, error: ERROR_GOOGLE }

  await usarAmbiente('cuenta')
  const cambio = await cliente.auth.exchangeCodeForSession(codigo)
  if (cambio.error) {
    registrarError('entrar-google', cambio.error)
    return { ok: false, error: ERROR_GOOGLE }
  }
  return { ok: true }
}

/** Cierra la sesión y borra de la caché los datos de esta usuaria. */
export async function salir() {
  await supabase.auth.signOut()
  queryClient.clear()
}
