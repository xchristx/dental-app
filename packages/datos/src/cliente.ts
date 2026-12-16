import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './tipos-db'

/**
 * El cliente de Supabase de cada app (la web y la de Android). Cada una crea
 * el suyo, con su forma de guardar la sesión, y lo pasa a estas funciones
 * (0038). RLS decide qué datos puede ver y cambiar cada usuaria.
 */
export type Supabase = SupabaseClient<Database>

/** Los id vienen de la URL o de la base: se revisan antes de ir a Postgres. */
export const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Profesional asociada a la usuaria que entró (0007). Puede no tener ninguna. */
export async function profesionalDelUsuario(supabase: Supabase): Promise<string | null> {
  const { data: sesion } = await supabase.auth.getClaims()
  const usuario = sesion?.claims.sub
  if (!usuario) return null

  const { data } = await supabase
    .from('miembros')
    .select('profesional_id')
    .eq('user_id', usuario)
    .is('deleted_at', null)
    .maybeSingle()
  return data?.profesional_id ?? null
}

export const SIN_AGENDA = 'Tu usuario no tiene acceso a ninguna agenda.'

/** La organización de la usuaria que entró. null si no tiene ninguna. */
export async function organizacionDelUsuario(supabase: Supabase): Promise<string | null> {
  const { data } = await supabase.rpc('org_ids_del_usuario')
  return Array.isArray(data) && typeof data[0] === 'string' ? data[0] : null
}
