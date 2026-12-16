import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist'
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader'
import { QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { queryClient } from '@/lib/consultas'
import { ProveedorSesion, useSesion } from '@/lib/sesion'
import { colores, fuentes } from '@/tema'

// La pantalla de inicio queda hasta que estén las fuentes y se sepa si hay sesión.
void SplashScreen.preventAutoHideAsync()

export default function Raiz() {
  return (
    <QueryClientProvider client={queryClient}>
      <ProveedorSesion>
        <Navegacion />
      </ProveedorSesion>
    </QueryClientProvider>
  )
}

function Navegacion() {
  const [fuentesListas] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Newsreader_400Regular,
  })
  const { sesion } = useSesion()
  const listo = fuentesListas && sesion !== undefined

  useEffect(() => {
    if (listo) SplashScreen.hide()
  }, [listo])

  if (!listo) return null

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colores.fondo },
          headerShadowVisible: false,
          headerTintColor: colores.texto,
          headerTitleStyle: { fontFamily: fuentes.medio },
          contentStyle: { backgroundColor: colores.fondo },
        }}
      >
        <Stack.Protected guard={!sesion}>
          <Stack.Screen name="entrar" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!sesion}>
          <Stack.Screen name="(pestanas)" options={{ headerShown: false }} />
          {/* El detalle se abre como hoja inferior, como en la web en el celular (0009). */}
          <Stack.Screen
            name="cita/[id]"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetAllowedDetents: [0.75, 1],
              sheetCornerRadius: 12,
              contentStyle: { backgroundColor: colores.superficie },
            }}
          />
          <Stack.Screen name="paciente/[id]" options={{ title: 'Paciente' }} />
          {/* Agendar ocupa toda la pantalla: es un formulario largo y con teclado (0039). */}
          <Stack.Screen name="agendar" options={{ presentation: 'modal', title: 'Nueva cita' }} />
          <Stack.Screen
            name="editar-paciente"
            options={{ presentation: 'modal', title: 'Nuevo paciente' }}
          />
          <Stack.Screen
            name="evolucion"
            options={{ presentation: 'modal', title: 'Qué se hizo' }}
          />
          {/* Anamnesis y derivaciones (0044). */}
          <Stack.Screen name="anamnesis" options={{ presentation: 'modal', title: 'Anamnesis' }} />
          <Stack.Screen
            name="derivacion"
            options={{ presentation: 'modal', title: 'Derivación' }}
          />
          {/* Pagos y archivos (0043): formularios en modal, como agendar. */}
          <Stack.Screen
            name="pagos/presupuesto"
            options={{ presentation: 'modal', title: 'Nuevo presupuesto' }}
          />
          <Stack.Screen
            name="pagos/pago"
            options={{ presentation: 'modal', title: 'Registrar pago' }}
          />
          <Stack.Screen name="pagos/ajuste" options={{ presentation: 'modal', title: 'Ajuste' }} />
          <Stack.Screen name="pagos/recibo" options={{ presentation: 'modal', title: 'Recibo' }} />
          <Stack.Screen
            name="archivos/subir"
            options={{ presentation: 'modal', title: 'Subir archivo' }}
          />
          <Stack.Screen name="archivos/[id]" options={{ title: 'Archivo' }} />
          {/* Odontograma (0045): la pantalla y la pieza se apilan; los formularios, en modal. */}
          <Stack.Screen name="odontograma" options={{ title: 'Odontograma' }} />
          <Stack.Screen name="odontograma/pieza" options={{ title: 'Pieza' }} />
          <Stack.Screen
            name="odontograma/registro"
            options={{ presentation: 'modal', title: 'Agregar' }}
          />
          <Stack.Screen name="odontograma/rx" options={{ presentation: 'modal', title: 'Rx' }} />
          <Stack.Screen
            name="odontograma/nota"
            options={{ presentation: 'modal', title: 'Nota' }}
          />
          <Stack.Screen
            name="odontograma/examen"
            options={{ presentation: 'modal', title: 'Examen bucal' }}
          />
        </Stack.Protected>
      </Stack>
    </>
  )
}
