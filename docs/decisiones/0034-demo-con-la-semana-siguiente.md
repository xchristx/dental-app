# 0034: La demo también tiene citas en la semana siguiente

- **Fecha:** 2026-11-30
- **Estado:** aceptada
- **Completa:** la [0015](0015-demo-se-reinicia-cada-dia.md) (la demo se reinicia cada día).

## Contexto

La 0015 programa el reinicio de la demo a las 04:00 de La Paz, y el seed ubica las citas en la semana en que corre. En la práctica, GitHub arranca los workflows programados entre 8 y 10 horas tarde, y a veces no los corre. El lunes 30 de noviembre, a media mañana, el reinicio todavía no había corrido: la demo mostraba la semana anterior y la agenda de esa semana estaba vacía.

El seed no puede cargar la semana siguiente: las pruebas de punta a punta la usan como espacio vacío para agendar, reagendar y buscar horarios libres.

## Decisión

- Después del seed, el workflow "Reiniciar la demo" aplica `supabase/demo/semana-siguiente.sql`. El script copia las citas de la semana actual a la siguiente, todas pendientes: las atendidas pasan a agendadas, las confirmadas siguen confirmadas y las canceladas no se copian.
- Solo se aplica en la demo. El local y las pruebas usan el seed tal como está.

## Consecuencias

- Si el reinicio se atrasa o no corre, el lunes la demo muestra las citas que el último reinicio dejó en esa semana.
- Los fines de semana, la semana siguiente ya tiene citas pendientes (la 0015 decía que había que agendar una nueva para verlas).
- Las citas copiadas no tienen historia clínica: son citas futuras.
- En el local, la semana siguiente sigue vacía, como esperan las pruebas.
