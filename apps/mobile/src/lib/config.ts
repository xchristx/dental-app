// Variables públicas: Expo las incrusta al compilar. Ninguna es secreta.
// Ver apps/mobile/.env.example. Se leen con process.env.EXPO_PUBLIC_* escrito
// completo, porque Expo solo reemplaza los nombres literales.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const clavePublica = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY

export function configSupabase() {
  if (!url || !clavePublica) {
    throw new Error(
      'Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Ver apps/mobile/.env.example.',
    )
  }
  return { url, clavePublica }
}

/** La demo muestra datos inventados y permite entrar sin cuenta. */
export const ES_DEMO = process.env.EXPO_PUBLIC_ES_DEMO === 'true'

/**
 * La cuenta del botón "Entrar como demo". Es pública a propósito (está en
 * supabase/seed.sql) y solo existe en la demo. En producción va vacía.
 */
export const CUENTA_DEMO = {
  correo: process.env.EXPO_PUBLIC_DEMO_EMAIL ?? '',
  contrasena: process.env.EXPO_PUBLIC_DEMO_PASSWORD ?? '',
}
