# 0046: Evolución sin cita desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. El pincel y la línea de tiempo se suman en la [0047](0047-pincel-y-linea-de-tiempo-desde-la-app-android.md).
- **Cambia:** el alcance de la [0045](0045-odontograma-desde-la-app-android.md). Escribir la evolución desde la ficha ya no es solo de la web.

## Contexto

Desde la 0042, la app escribe la evolución desde la cita atendida. Pero no todo lo que se hace pasa por una cita de la agenda: una llamada de control, una cita que se anotó en papel o algo que se olvidó escribir ese día. En la web eso se escribe desde la ficha del paciente (0018), eligiendo la cita o ninguna, y la fecha.

## Decisión

- **La ficha del paciente suma la sección «Evolución»**, con todo lo escrito, de lo más nuevo a lo más viejo. Va en el mismo orden que la web: anamnesis, odontograma, evolución, derivaciones, pagos y archivos.
- **«Agregar evolución»** abre el formulario a pantalla completa (0043):
  - «Cita (opcional)»: «Sin cita» o una de las citas atendidas del paciente, de la más nueva a la más vieja. Se elige con un toque (0039). Al elegir una cita, la fecha pasa a ser la de la cita.
  - «Fecha», escrita como día/mes/año. Por defecto, hoy.
  - «Qué se hizo».
- **Corregir y borrar** siguen la regla de la 0018: solo quien la escribió y solo el mismo día. Desde la ficha también se puede cambiar la cita y la fecha, como en la web.
- **«Ver cita»** abre la cita de cada evolución que está ligada a una.
- Desde la cita (0042) no cambia nada: la evolución queda ligada a esa cita y con su fecha. Las dos entradas usan la misma pantalla, que ahora se arma con `FormularioModal`.

## Consecuencias

- No hay código compartido nuevo ni módulos nativos: `guardarEvolucion` ya estaba en `@dental/datos` (0042).
- De lo que hace la web para atender, en la app faltan solo el pincel y la línea de tiempo del odontograma. También faltan los ajustes, que son de la administradora.
