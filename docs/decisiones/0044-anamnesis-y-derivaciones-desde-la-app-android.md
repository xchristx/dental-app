# 0044: Anamnesis y derivaciones desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. La [0045](0045-odontograma-desde-la-app-android.md) lleva el odontograma a la app.
- **Cambia:** el alcance de la [0043](0043-pagos-y-archivos-desde-la-app-android.md). La anamnesis (0018) y las derivaciones (0019) ya no son solo de la web.

## Contexto

Desde la 0042, la app muestra las alergias antes de atender. Pero si nunca se preguntaron, el aviso decía que se cargaban desde la web. La anamnesis se completa en la primera cita, con el paciente sentado enfrente: es justo cuando ella tiene el celular y no la computadora.

Con las derivaciones pasa algo parecido. Otro profesional le manda un paciente, o ella lo manda a una colega, y lo quiere anotar en el momento.

## Decisión

- **La ficha del paciente suma la anamnesis y las derivaciones**, después de las citas y antes de los pagos. Arriba, junto al nombre, va el aviso de alergias, igual que en la web y en el detalle de la cita.
- **Anamnesis**, con las mismas reglas que la web (0018):
  - Se ve la versión vigente, con la fecha y quién la actualizó.
  - Cada vez que se guarda queda una versión nueva, con su propio id; la anterior no se borra.
  - «Sin alergias conocidas» es una casilla. Si se marca, se vacía el campo de alergias; si se escribe una alergia, se desmarca. Postgres no deja guardar las dos cosas juntas.
- **Derivaciones**, con las mismas reglas que la web (0019):
  - «Derivado por» o «Derivado a».
  - Quién: una profesional de la organización o «Alguien de afuera», con su nombre. En el celular se elige con un toque, como en «Agendar» (0039), sin lista desplegable.
  - Se corrigen y se borran (borrado suave), con confirmación.
- Los formularios se abren a pantalla completa, con el botón fijo encima del teclado, como en la 0043.
- No hay código compartido nuevo: las acciones ya estaban en `@dental/datos` desde la 0042.

## Consecuencias

- No hay módulos nativos nuevos.
- La evolución se sigue escribiendo desde la cita (0042). En la ficha de la web también se puede escribir sin cita, eligiendo la fecha. Eso y el odontograma siguen solo en la web, junto con los ajustes.
- La ficha de Play cuenta lo de la anamnesis y las derivaciones.
