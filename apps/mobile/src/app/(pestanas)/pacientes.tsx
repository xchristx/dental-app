import { coincideBusqueda } from '@dental/core'
import type { PacienteLista } from '@dental/datos'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Boton } from '@/componentes/boton'
import { MagnifyingGlassIcon, UserPlusIcon } from '@/componentes/iconos'
import { Esqueleto, MensajeError, Monograma } from '@/componentes/varios'
import { consultaPacientes } from '@/lib/consultas'
import { colores, fuentes, MARGEN, radios, TOQUE_MINIMO, tipografia } from '@/tema'

/** Lista de pacientes con búsqueda por nombre, sin importar tildes ni mayúsculas. */
export default function Pacientes() {
  const pacientes = useQuery(consultaPacientes())
  const [busqueda, setBusqueda] = useState('')
  const visibles = (pacientes.data ?? []).filter((p) => coincideBusqueda(p.nombre, busqueda))

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={visibles}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={estilos.contenido}
        refreshControl={
          <RefreshControl
            refreshing={pacientes.isRefetching}
            onRefresh={() => void pacientes.refetch()}
            colors={[colores.texto]}
          />
        }
        ListHeaderComponent={
          <View style={estilos.buscador}>
            <MagnifyingGlassIcon color={colores.textoSecundario} size={20} weight="bold" />
            <TextInput
              accessibilityLabel="Buscar paciente"
              placeholder="Buscar por nombre"
              placeholderTextColor={colores.textoSecundario}
              value={busqueda}
              onChangeText={setBusqueda}
              autoCorrect={false}
              returnKeyType="search"
              style={estilos.campo}
            />
          </View>
        }
        ListEmptyComponent={
          pacientes.isError ? (
            <MensajeError>
              No pudimos leer los pacientes. Tira hacia abajo para intentar de nuevo.
            </MensajeError>
          ) : pacientes.isPending ? (
            <View style={{ gap: 8 }}>
              <Esqueleto alto={64} />
              <Esqueleto alto={64} />
              <Esqueleto alto={64} />
            </View>
          ) : (
            <Text style={estilos.vacio}>
              {busqueda ? `Nadie se llama «${busqueda.trim()}».` : 'Todavía no hay pacientes.'}
            </Text>
          )
        }
        ItemSeparatorComponent={() => <View style={estilos.separador} />}
        renderItem={({ item }) => <FilaPaciente paciente={item} />}
      />

      {/* Fijo abajo, encima de la barra de pestañas, como «Agendar» en la agenda. */}
      <View style={estilos.agregar}>
        <Boton
          onPress={() => router.push('/editar-paciente')}
          icono={(color) => <UserPlusIcon color={color} size={20} weight="bold" />}
        >
          Agregar paciente
        </Boton>
      </View>
    </View>
  )
}

function FilaPaciente({ paciente }: { paciente: PacienteLista }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paciente.nombre}
      accessibilityHint="Abre la ficha del paciente"
      onPress={() => router.push({ pathname: '/paciente/[id]', params: { id: paciente.id } })}
      style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: colores.muted }]}
    >
      <Monograma nombre={paciente.nombre} />
      <View style={{ flex: 1 }}>
        <Text style={[tipografia.texto, { fontFamily: fuentes.medio }]}>{paciente.nombre}</Text>
        {paciente.telefono && <Text style={estilos.secundario}>{paciente.telefono}</Text>}
      </View>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  contenido: { padding: MARGEN, paddingTop: 8, paddingBottom: 88 },
  agregar: { position: 'absolute', left: MARGEN, right: MARGEN, bottom: 12 },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: TOQUE_MINIMO,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: radios.campo,
    backgroundColor: colores.superficie,
  },
  campo: { ...tipografia.texto, flex: 1, minHeight: TOQUE_MINIMO },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
    borderRadius: radios.tarjeta,
  },
  separador: { height: 1, backgroundColor: colores.borde },
  secundario: { ...tipografia.chico, color: colores.textoSecundario },
  vacio: { ...tipografia.texto, color: colores.textoSecundario, textAlign: 'center', padding: 24 },
})
