# 0040: Reagendar y editar desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. La llegada tarde y crear o editar pacientes se suman en la [0041](0041-llegada-tarde-y-pacientes-desde-la-app-android.md).
- **Cambia:** el alcance de la [0039](0039-agendar-desde-la-app-android.md). Reagendar (0012) y editar (0036) ya no son solo de la web.

## Contexto

Con la 0039 la app ya agenda, pero si un paciente pedía otro día o no venía, había que ir a la web para reagendarlo. Tampoco se podía corregir una hora mal escrita. Las dos cosas pasan en el mismo momento que agendar: cuando el paciente escribe o llama, y ella tiene el celular en la mano.

## Decisión

- **Las mismas reglas que la web:**
  - Reagendar deja la cita original cancelada, o como «No asistió» si su hora ya pasó (`estadoAlReagendar`), y crea la nueva con el RPC `reagendar_cita` (0012).
  - Editar cambia la misma cita mientras está agendada o confirmada, aunque su hora haya pasado (`puedeEditar`). Si cambia la hora, Postgres borra la confirmación y el recordatorio enviado (0036).
- **La lógica es la misma de la web**, no una copia. `reagendarCita` y `editarCita` pasan a `@dental/datos` (0038), y la web queda con envoltorios que refrescan sus consultas.
- **El mismo formulario de agendar** (`/agendar?accion=reagendar|editar&cita=…&dia=…`):
  - En lugar de elegir paciente o bloqueo, muestra a quién se mueve y qué pasa con la cita original.
  - Editar abre en el día y la hora de la cita.
  - Reagendar abre en el día de la cita, o en hoy si ese día ya pasó. Propone el primer horario libre con la misma duración.
  - En los dos casos, el horario de la propia cita no cuenta como ocupado.
- **En el detalle de la cita:**
  - «Editar» y «Reagendar» aparecen debajo de los cambios de estado.
  - Si la cita ya no ocupa la agenda (cancelada o «No asistió»), «Reagendar» pasa a ser el botón principal, arriba.
  - Una cita ya reagendada no muestra acciones, solo el enlace «Reagendada para …».
  - La cita nueva muestra «Reagendada desde …». Los dos enlaces llevan de una cita a la otra (`enlacesDeLaSemana`).
- **Al guardar**, la app vuelve a la agenda en el día de la cita y abre su detalle, para que se vea el resultado.

## Consecuencias

- No hay módulos nativos nuevos: la app de desarrollo no se vuelve a compilar.
- Historia clínica, odontograma, pagos, archivos y ajustes siguen en la web.
- La ficha de Play cuenta que se puede reagendar y corregir una cita.
