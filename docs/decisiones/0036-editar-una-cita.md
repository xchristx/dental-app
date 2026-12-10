# 0036: Editar una cita

- **Fecha:** 2026-12-09
- **Estado:** aceptada
- **Completa:** la [0005](0005-estados-de-cita.md) y la [0012](0012-reagendar.md).

## Contexto

La dentista agenda a veces a las 9 pm en vez de las 9 am. Para corregirlo solo tenía «Reagendar», que deja la cita original cancelada (o como «No asistió») y crea otra. Así, un error de tipeo queda en el historial como si el paciente hubiera cambiado la cita, o como una falta que no existió.

## Decisión

- **Editar corrige un error; reagendar es un cambio real.** «Editar» cambia la misma cita y no deja historial. «Reagendar» sigue siendo para cuando el paciente pide otro día o no vino (0012).
- **Qué se edita:** fecha, hora, duración, lugar, profesional, tipo y nota (en un bloqueo, el motivo). El paciente no: si se eligió mal, se cancela y se agenda de nuevo.
- **Cuándo:** mientras la cita está `agendada` o `confirmada`, **aunque su hora ya haya pasado**. Así se corrige también el error al revés (9 am en vez de 9 pm, cuando las 9 am ya pasaron). Vale para los bloqueos. Las atendidas, canceladas y «No asistió» no se editan; una cita reagendada siempre quedó en uno de esos estados.
- **Si cambia la hora de inicio,** se borra `recordatorio_enviado_at` (el mensaje decía otra hora) y una cita confirmada vuelve a `agendada` (el paciente confirmó otra hora).
- **En Postgres:** `citas_reglas` rechaza con `RT012` un cambio de `inicio`, `fin`, `profesional_id` o `lugar_id` si la cita no está agendada o confirmada, y hace el reinicio del recordatorio y la confirmación. «Extender» y «Deshacer Llegó» (0013) cambian el fin con `fin_previsto`, y no cuentan como editar. Los choques los sigue impidiendo la restricción de exclusión.
- En la interfaz, «Editar» abre el mismo formulario de «Agendar» con los datos y la **hora que tiene la cita** (no propone el primer hueco libre, como al reagendar). Su propio horario no cuenta como ocupado.

## Consecuencias

- Riesgo aceptado: si un paciente faltó y nadie marcó «No asistió», editar la cita a otro día borra esa falta. Para que quede, se marca «No asistió» y se reagenda. La guía para la dentista explica cuándo usar cada botón.
- La futura app sin conexión (0003) puede editar con un `update` común: no hace falta una función de Postgres.
