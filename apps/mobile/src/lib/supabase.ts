import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@dental/datos'
import { AppState } from 'react-native'
import { configSupabase } from './config'

const { url, clavePublica } = configSupabase()

/**
 * El único cliente de Supabase de la app: habla directo con la base, igual que
 * la web (0017). La sesión queda guardada en el celular, así no se pide entrar
 * cada día (0007). RLS decide qué datos puede ver y cambiar cada usuaria.
 */
export const supabase = createClient<Database>(url, clavePublica, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    // En la app no hay URL de la que leer una sesión.
    detectSessionInUrl: false,
  },
})

// Con la app en segundo plano no corren los temporizadores: la sesión se
// renueva solo mientras está abierta, y al volver se revisa enseguida.
AppState.addEventListener('change', (estado) => {
  if (estado === 'active') void supabase.auth.startAutoRefresh()
  else void supabase.auth.stopAutoRefresh()
})
