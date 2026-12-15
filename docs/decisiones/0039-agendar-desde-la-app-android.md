# 0039: Agendar desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. Reagendar y editar se suman en la [0040](0040-reagendar-y-editar-desde-la-app-android.md).
- **Cambia:** el alcance de la [0037](0037-app-android-primera-version.md). Agendar y guardar el celular del paciente ya no son solo de la web.

## Contexto

La primera versión de la app (0037) solo mostraba la agenda y cambiaba estados. Para agendar había que ir a la web. En el celular es justo donde ella agenda: cuando un paciente le escribe o la llama. Tampoco se podía guardar el celular de un paciente, y sin celular no hay recordatorio por WhatsApp.

## Decisión

- **Agendar una cita o un bloqueo desde el celular**, con las mismas reglas que la web: paciente de la lista o nuevo, tipo de la lista o «Otro…» (0035), profesional, fecha, duración, horarios libres (0004), lugar y nota o motivo. Los avisos que no bloquean (hora pasada, fuera de horario, traslado) se muestran igual que en la web, y el botón pasa a «Agendar igual». Los choques los impide Postgres (0002), y la app dice con qué cita choca (`describirChoque`).
- **La lógica es la misma de la web**, no una copia:
  - `agendarCita`, `opcionesParaAgendar`, `ocupacionDelDia`, `pacientesParaAgendar`, `guardarTelefono`, `organizacionDelUsuario` y `tipoDeLaCita` pasan a `@dental/datos` (0038). La web queda con envoltorios que refrescan sus consultas.
  - El texto de cada aviso pasa a `@dental/core` (`textoDelAviso`), con tests.
- **Formulario pensado para el dedo**, no una copia del de la web:
  - Las listas desplegables son opciones de un toque (`Chip`): tipo, profesional, duración y lugar.
  - La fecha se cambia con flechas de día, como en la agenda, y la hora se elige tocando un horario libre. Si hace falta otra, se escribe con el teclado numérico («1430» se ve «14:30»). Así no hace falta un selector nativo de fecha y hora.
  - Se abre a pantalla completa (`presentation: 'modal'`), con el botón fijo abajo, encima del teclado.
- **Teclado:** con edge-to-edge, Android ya no achica la ventana cuando aparece el teclado. Se usa `KeyboardAvoidingView` con `behavior="padding"` y el alto del encabezado (`useHeaderHeight`), como indica la guía de Expo. Si más adelante hay formularios más largos, el siguiente paso es `react-native-keyboard-controller`, que necesita Reanimated.
- **Ids generados en el cliente** (0003) con `randomUUID` de `expo-crypto`: Hermes no trae `crypto.randomUUID`.
- **Guardar el celular del paciente** desde el detalle de la cita (si no tiene, en lugar del recordatorio) y desde la ficha. Al guardarlo aparece «Enviar recordatorio».
- **El día de la agenda va en la ruta** (`/?fecha=2026-12-16`). Al guardar, la app vuelve a la agenda en el día de la cita nueva.

## Consecuencias

- `expo-crypto` es un módulo nativo: la app de desarrollo se vuelve a compilar (`pnpm --filter @dental/mobile android`) y la próxima versión de Play sale con un `eas build` nuevo.
- Reagendar, editar, historia clínica, odontograma, pagos, archivos y ajustes siguen en la web.
- La ficha de Play y las capturas cuentan que se puede agendar.
