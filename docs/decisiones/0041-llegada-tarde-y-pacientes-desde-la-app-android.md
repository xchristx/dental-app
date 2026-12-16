# 0041: Llegada tarde y pacientes desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. La evolución y las alergias se suman en la [0042](0042-evolucion-desde-la-app-android.md).
- **Cambia:** el alcance de la [0040](0040-reagendar-y-editar-desde-la-app-android.md). La llegada tarde (0013) y crear o editar un paciente ya no son solo de la web.

## Contexto

En la app, «Llegó» guardaba la hora, pero ahí terminaba. Si el paciente llegaba tarde, ella no veía a quién atrasaba ni podía extender la cita. Tampoco podía corregir la hora de llegada si tocaba «Llegó» un rato después. Las dos cosas pasan en el consultorio, con el celular en la mano.

Con los pacientes pasaba algo parecido. Uno nuevo solo se creaba al agendarle una cita, y en la ficha solo se podía agregar el celular. Un nombre mal escrito o la fecha de nacimiento había que cambiarlos en la web.

## Decisión

- **Llegada tarde, con las mismas reglas que la web (0013):**
  - El detalle de una cita atendida con llegada tarde muestra a qué hora termina si se atiende completa y a quién atrasa.
  - Si no atrasa a nadie, ofrece «Extender hasta las …».
  - Si atrasa al paciente que sigue, ofrece «Avisar a …» por WhatsApp con el mensaje ya escrito.
  - «Mantener el horario» esconde el aviso.
  - La hora de llegada se corrige con el teclado numérico («2010» se ve «20:10»).
  - Una cita extendida muestra cuál era el fin acordado.
- **El texto del aviso es uno solo.** `avisoDeLlegadaTarde` pasa a `@dental/core`, con tests, y lo usan la web y la app. `corregirLlegada` y `extenderCita` pasan a `@dental/datos` (0038).
- **Crear y editar un paciente:** nombre, celular y fecha de nacimiento, igual que en la web.
  - Se crea con «Agregar paciente», fijo abajo en la lista, como «Agendar» en la agenda.
  - Se edita con el lápiz del encabezado de la ficha.
  - `guardarPaciente` pasa a `@dental/datos`, con la validación de `DatosPaciente`.
  - Un paciente nuevo lleva a su ficha.
- **La fecha de nacimiento se escribe con el teclado numérico, en día, mes y año:** «15031990» se ve «15/03/1990», como en las hojas que ella llena. Así no hace falta un selector nativo de fecha (0039). Si la fecha no existe, la app lo avisa antes de guardar.

## Consecuencias

- No hay módulos nativos nuevos.
- Historia clínica, odontograma, pagos, archivos y ajustes siguen en la web. La anamnesis se carga desde la web, y el formulario del paciente lo dice.
- La ficha de Play cuenta lo de la llegada tarde y que se pueden agregar pacientes.
