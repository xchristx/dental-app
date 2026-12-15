# 0038: Paquete de datos compartido entre la web y la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada
- **Completa:** la [0017](0017-spa-con-vite.md) (la web habla directo con Supabase) y la [0001](0001-stack.md) (`packages/core` sin React ni Supabase).

## Contexto

La app Android (0037) lee y cambia las mismas citas y pacientes que la web. Las consultas vivían en `apps/web/src/lib`, atadas al cliente de Supabase de la web. Copiarlas a la app dejaba dos versiones de las mismas reglas (por ejemplo, qué pasa con la llegada al deshacer «Llegó»), que tarde o temprano se separan. `@dental/core` no puede tenerlas porque no depende de Supabase.

## Decisión

- Un paquete nuevo, **`packages/datos` (`@dental/datos`)**, con:
  - los tipos de la base (`tipos-db.ts`, que genera `pnpm db:types`);
  - las consultas y acciones que usan las dos apps: citas del día y de la semana, enlaces de reagenda, cambiar el estado de una cita, marcar el recordatorio enviado, la lista de pacientes y la ficha.
- Cada función recibe **el cliente de Supabase como primer parámetro**. Cada app crea el suyo, con su forma de guardar la sesión (el navegador o AsyncStorage).
- El paquete depende de `@dental/core` y de `@supabase/supabase-js`, pero **no de React** ni de TanStack Query. Refrescar la caché después de un cambio lo hace cada app.
- La web deja envoltorios finos en `apps/web/src/lib` que pasan su cliente, así las pantallas no cambiaron.
- Lo que solo usa la web (agendar, reagendar, editar, ajustes, historia, odontograma, pagos) se queda en la web por ahora. Pasa a `@dental/datos` cuando la app Android lo necesite.

## Consecuencias

- Una regla de las acciones se cambia en un solo lugar y vale para las dos apps.
- `@dental/core` sigue sin Supabase: la lógica pura se prueba sin red.
