// Variables públicas: Expo las incrusta al compilar. Ninguna es secreta.
// Ver apps/mobile/.env.example. Se leen con process.env.EXPO_PUBLIC_* escrito
// completo, porque Expo solo reemplaza los nombres literales.

/**
 * Los dos ambientes de la app (0049): la demo, con datos inventados, y la
 * cuenta del consultorio (producción). En desarrollo, los dos apuntan al
 * Supabase local.
 */
export type Ambiente = 'demo' | 'cuenta'

export interface ConfigAmbiente {
  url: string
  clavePublica: string
}

function ambiente(url: string | undefined, clavePublica: string | undefined) {
  return url && clavePublica ? { url, clavePublica } : null
}

export const AMBIENTES: Record<Ambiente, ConfigAmbiente | null> = {
  cuenta: ambiente(
    process.env.EXPO_PUBLIC_SUPABASE_URL,
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
  demo: ambiente(
    process.env.EXPO_PUBLIC_DEMO_SUPABASE_URL,
    process.env.EXPO_PUBLIC_DEMO_SUPABASE_PUBLISHABLE_KEY,
  ),
}

if (!AMBIENTES.cuenta && !AMBIENTES.demo) {
  throw new Error(
    'Falta la URL y la clave de Supabase de la cuenta o de la demo. Ver apps/mobile/.env.example.',
  )
}

/**
 * La cuenta del botón «Entrar como demo». Es pública a propósito (está en
 * supabase/seed.sql) y solo existe en la demo.
 */
export const CUENTA_DEMO = {
  correo: process.env.EXPO_PUBLIC_DEMO_EMAIL ?? '',
  contrasena: process.env.EXPO_PUBLIC_DEMO_PASSWORD ?? '',
}

/** Se ve «Entrar como demo»: hay demo y su cuenta. */
export const HAY_DEMO = !!AMBIENTES.demo && !!CUENTA_DEMO.correo && !!CUENTA_DEMO.contrasena

/** Se ve el correo y la contraseña de la cuenta del consultorio. */
export const HAY_CUENTA = !!AMBIENTES.cuenta

/**
 * Se ve «Entrar con Google». Google está configurado solo en producción
 * (0030); en la demo diría que la cuenta no tiene acceso.
 */
export const GOOGLE_HABILITADO = HAY_CUENTA && process.env.EXPO_PUBLIC_GOOGLE_HABILITADO === 'true'
