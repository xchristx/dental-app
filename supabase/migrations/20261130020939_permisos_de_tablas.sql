-- Permisos de las tablas para los roles de la Data API (decisión 0033).
--
-- Las migraciones anteriores daban por hechos los permisos que Supabase pone por
-- defecto en `public`. sifel-prod se creó sin exponer las tablas nuevas a la Data
-- API: no tenía ninguno y toda consulta respondía 42501 "permission denied".
--
-- Aquí se dan explícitos, iguales a los que ya tienen el local y la demo, sin
-- deshacer los revoke de cada tabla (sin borrado, pagos de solo agregar...).
-- En el local y en la demo no cambia nada. anon no recibe nada: la app no
-- consulta tablas sin sesión.

grant usage on schema public to authenticated, service_role;

-- Se agregan y se editan (el borrado es suave, con deleted_at).
grant select, insert, update on
  public.citas,
  public.derivaciones,
  public.evoluciones,
  public.horarios,
  public.lugares,
  public.miembros,
  public.odontograma_codigos,
  public.odontograma_registros,
  public.odontograma_rx,
  public.organizaciones,
  public.pacientes,
  public.presupuestos,
  public.profesionales,
  public.recibos_contador,
  public.tipos_cita
to authenticated;

-- Solo se agregan: sus migraciones les quitan el update.
grant select, insert on
  public.anamnesis,
  public.archivos,
  public.examen_bucal,
  public.movimientos_pago
to authenticated;

-- Un archivo solo se anula (0027).
grant update (deleted_at) on public.archivos to authenticated;

grant all on all tables in schema public to service_role;

-- Tablas futuras: lo mismo que el default de Supabase en el local, así una tabla
-- nueva tiene los mismos permisos en todos los ambientes. Cada migración sigue
-- quitando lo que no corresponde (delete, truncate, update).
alter default privileges in schema public
  grant all on tables to authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to authenticated, service_role;
