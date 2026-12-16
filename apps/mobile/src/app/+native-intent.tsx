/**
 * Enlaces que abren la app desde afuera (Expo Router). La vuelta de Google,
 * sifel://auth/callback, la atiende entrarConGoogle (0049): aquí solo se
 * evita que el router busque una pantalla con ese nombre.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    return path.includes('auth/callback') ? '/' : path
  } catch {
    return '/'
  }
}
