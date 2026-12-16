import { Pressable } from 'react-native'
import { SignOutIcon } from '@/componentes/iconos'
import { salir } from '@/lib/sesion'
import { colores, TOQUE_MINIMO } from '@/tema'

/** Cierra la sesión. Solo ícono, con su nombre para el lector de pantalla. */
export function BotonSalir() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Salir"
      onPress={() => void salir()}
      hitSlop={8}
      style={{
        minWidth: TOQUE_MINIMO,
        minHeight: TOQUE_MINIMO,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SignOutIcon color={colores.textoSecundario} size={20} weight="bold" />
    </Pressable>
  )
}
