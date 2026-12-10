# 0035: Agregar un tipo de cita desde el formulario

- **Fecha:** 2026-12-09
- **Estado:** aceptada
- **Completa:** el catálogo editable de `tipos_cita` (esquema de la agenda).

## Contexto

La dentista que prueba la app pidió poder escribir en «Nueva cita» un tipo que no está en la lista, y que la próxima vez le aparezca como opción. `tipos_cita` ya es un catálogo por organización, pero no había forma de agregarle tipos desde la app: la lista era la que cargaba el alta.

## Decisión

- La lista de «Tipo de cita» sigue siendo un `<select>` nativo (en el celular abre el selector del sistema) y termina con **«Otro…»**. Al elegirla aparece un campo para escribir el tipo.
- Al guardar la cita, el tipo escrito se agrega a `tipos_cita` con la **duración elegida en el formulario**. Desde ahí es un tipo más de la lista.
- Si lo escrito ya existe, sin contar mayúsculas ni tildes («cirugia» es «Cirugía»), se usa el que ya está y no se crea otro (`tipoPorNombre` de `@dental/core`). El índice único `tipos_cita_nombre_unico` lo impide en Postgres; si otra pestaña lo creó al mismo tiempo, se usa ese.
- El nombre se guarda sin espacios de más y con mayúscula inicial (`nombreDeTipo`).
- El id del tipo nuevo lo genera el cliente (0003): reintentar no lo duplica.
- Vale para agendar, reagendar (0012) y editar (0036).
- No es atómico con la cita: si el tipo se crea y la cita choca, el tipo queda en la lista. Es lo que se busca (que esté la próxima vez), así que no hace falta una función de Postgres.

## Consecuencias

- Todavía no hay pantalla para renombrar o quitar tipos. Si se escribe uno mal, queda en la lista hasta que exista esa pantalla (en Ajustes) o se corrija a mano.
- Cualquier usuario de la organización puede agregar tipos, como ya permitía RLS.
