import { Tabs } from 'expo-router'
import { CalendarBlankIcon, GearSixIcon, UsersIcon } from '@/componentes/iconos'
import { colores, fuentes } from '@/tema'

// Barra inferior con ícono y texto, como la web en el celular (0009):
// Agenda, Pacientes y Ajustes, donde está «Salir» (0048).
export default function Pestanas() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colores.fondo },
        headerShadowVisible: false,
        // El título de cada página va en Newsreader, como `titulo-pagina` en la web (0032).
        headerTitleStyle: { fontFamily: fuentes.titulo, fontSize: 30, color: colores.texto },
        sceneStyle: { backgroundColor: colores.fondo },
        tabBarStyle: {
          backgroundColor: colores.superficie,
          borderTopColor: colores.borde,
          borderTopWidth: 1,
          elevation: 0,
        },
        tabBarActiveTintColor: colores.texto,
        tabBarInactiveTintColor: colores.textoSecundario,
        tabBarLabelStyle: { fontFamily: fuentes.medio, fontSize: 14 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Agenda',
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <CalendarBlankIcon color={colorIcono(focused)} size={20} weight="bold" />
          ),
        }}
      />
      <Tabs.Screen
        name="pacientes"
        options={{
          title: 'Pacientes',
          tabBarIcon: ({ focused }) => (
            <UsersIcon color={colorIcono(focused)} size={20} weight="bold" />
          ),
        }}
      />
      <Tabs.Screen
        name="ajustes"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ focused }) => (
            <GearSixIcon color={colorIcono(focused)} size={20} weight="bold" />
          ),
        }}
      />
    </Tabs>
  )
}

const colorIcono = (activa: boolean) => (activa ? colores.texto : colores.textoSecundario)
