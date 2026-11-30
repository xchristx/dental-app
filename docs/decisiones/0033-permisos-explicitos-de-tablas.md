# 0033: Permisos explícitos de las tablas

- **Fecha:** 2026-11-29
- **Estado:** aceptada
- **Detalla:** la [0030](0030-produccion.md), que creó `sifel-prod`.

## Contexto

En Supabase, RLS decide qué filas ve cada usuario, pero antes Postgres pide permiso sobre la tabla (`grant select`, `insert`, `update`). Las migraciones daban esos permisos por hechos: el local y la demo los reciben por defecto en `public`, para `anon`, `authenticated` y `service_role`, y cada migración solo quitaba lo que no correspondía (borrar, editar pagos...).

`sifel-prod` se creó con la opción de Supabase que no expone automáticamente las tablas nuevas a la Data API. Las migraciones se aplicaron sin error, pero las tablas quedaron sin ningún permiso. Al entrar con Google, toda consulta respondía 403 (`42501 permission denied for table`). Los tests no lo detectaban: corren en el local, que sí tiene los permisos por defecto.

## Decisión

- La migración `permisos_de_tablas` da los permisos explícitos, iguales a los que ya tenían el local y la demo:
  - `authenticated`: `select`, `insert` y `update` en las tablas que se editan; `select` e `insert` en las de solo agregar (anamnesis, examen bucal, pagos y archivos); en archivos, `update` solo de `deleted_at`.
  - `service_role`: todo.
  - `anon`: nada. La app no consulta tablas sin sesión.
- La misma migración restablece los permisos por defecto para las tablas futuras, como en el local. Así una tabla nueva tiene los mismos permisos en todos los ambientes, y cada migración sigue quitando lo que no corresponda.
- "Publicar en producción" comprueba, después de migrar, que `authenticated` pueda leer todas las tablas de `public`. Si falta alguna, la rama `produccion` no avanza y la web nueva no se publica.

## Consecuencias

- En el local y en la demo no cambia nada. En producción, `anon` no tiene permisos en las tablas (en la demo sí, aunque RLS no le deja ver filas).
- No hace falta cambiar la opción en el panel de Supabase: el esquema ya no depende de ella.
