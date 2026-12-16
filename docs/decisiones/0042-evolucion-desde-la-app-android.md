# 0042: Evolución y alergias desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. Pagos y archivos llegan a la app en la [0043](0043-pagos-y-archivos-desde-la-app-android.md).
- **Cambia:** el alcance de la [0041](0041-llegada-tarde-y-pacientes-desde-la-app-android.md). Escribir qué se hizo en una cita (0018) ya no es solo de la web.

## Contexto

En la web, el detalle de una cita atendida tiene «Escribir qué se hizo»: la evolución queda ligada a la cita. En la app no estaba, y es justo al terminar de atender, con el celular en la mano, cuando ella lo anota. Lo que no se anota en ese momento después se olvida.

El detalle de la cita en la web también muestra las alergias del paciente antes de atenderlo. En la app no aparecían.

## Decisión

- **Escribir qué se hizo desde la cita atendida**, con las mismas reglas que la web (0018):
  - La evolución queda ligada a la cita y con su fecha. Desde el celular no se elige otra cita ni otra fecha; eso se hace en la web.
  - Quien la escribió la puede corregir o borrar el mismo día (`evolucionEditable`). Después, para aclarar algo, se agrega otra. Postgres lo controla igual (`evoluciones_reglas`).
  - El formulario se abre a pantalla completa, con el botón fijo encima del teclado, como «Agendar» (0039).
- **Las alergias**, arriba en el detalle de la cita, igual que en la web:
  - en rojo si tiene;
  - como dato si no tiene alergias conocidas;
  - como aviso si nunca se preguntó.
  La anamnesis se sigue cargando en la web.
- **La lógica es la misma de la web.** Pasan a `@dental/datos` (0038):
  - la lectura de la historia clínica (`historiaDePaciente`);
  - las acciones de anamnesis, evolución y derivaciones, con los mensajes de los errores de Postgres.
  La web queda con envoltorios que refrescan sus consultas.

## Consecuencias

- No hay módulos nativos nuevos.
- Anamnesis, derivaciones, odontograma, pagos, archivos y ajustes siguen en la web. Como sus acciones ya están en el paquete, sumarlas a la app es solo la interfaz.
- La ficha de Play cuenta que se puede anotar qué se hizo.
