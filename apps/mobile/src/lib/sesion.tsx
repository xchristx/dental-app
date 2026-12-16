import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { queryClient } from './consultas'
import { CUENTA_DEMO, ES_DEMO } from './config'
import { supabase } from './supabase'

interface EstadoSesion {
  /** undefined mientras se lee la sesión guardada en el celular. */
  sesion: Session | null | undefined
}

const ContextoSesion = createContext<EstadoSesion>({ sesion: undefined })

/** Lleva la sesión de Supabase a React: entrar y salir cambian las pantallas. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSesion(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva))
    return () => data.subscription.unsubscribe()
  }, [])

  return <ContextoSesion.Provider value={{ sesion }}>{children}</ContextoSesion.Provider>
}

export const useSesion = () => useContext(ContextoSesion)

export type ResultadoEntrar = { ok: true } | { ok: false; error: string }

const ERROR_CONEXION = 'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.'

// Queda en el registro de Android. Nunca se registran el correo ni la contraseña.
function registrarError(
  accion: string,
  error: { code?: string | undefined; status?: number | undefined; message: string },
) {
  console.error(
    `[${accion}] código=${error.code ?? '-'} estado=${error.status ?? '-'}: ${error.message}`,
  )
}

export async function entrarConCorreo(
  correo: string,
  contrasena: string,
): Promise<ResultadoEntrar> {
  if (!correo.trim() || !contrasena) {
    return { ok: false, error: 'Escribe tu correo y tu contraseña.' }
  }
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
  if (!ES_DEMO || !CUENTA_DEMO.correo || !CUENTA_DEMO.contrasena) {
    return { ok: false, error: 'La entrada de demostración no está disponible.' }
  }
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

/** Cierra la sesión y borra de la caché los datos de esta usuaria. */
export async function salir() {
  await supabase.auth.signOut()
  queryClient.clear()
}
