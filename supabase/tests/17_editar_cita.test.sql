-- Editar una cita (0036): el horario se corrige mientras la cita está
-- agendada o confirmada. Si cambia la hora, se borran el recordatorio y la
-- confirmación. "Extender" y "Deshacer «Llegó»" siguen funcionando.
-- Las fechas son relativas a now(): la prueba no depende del día en que corre.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

-- Datos inventados, cargados como superusuario
insert into auth.users (id, email, aud, role) values
  ('f0000000-0000-4000-8000-000000000001', 'admin@ejemplo.test', 'authenticated', 'authenticated');

insert into public.organizaciones (id, nombre) values
  ('a0000000-0000-4000-8000-000000000001', 'Organización A');

insert into public.profesionales (id, organization_id, nombre) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Profesional A');

insert into public.miembros (organization_id, user_id, rol, profesional_id) values
  ('a0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'admin',
   'b0000000-0000-4000-8000-000000000001');

insert into public.lugares (id, organization_id, nombre, controla_sillon) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Clínica', false),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Consultorio', false);

insert into public.pacientes (id, organization_id, nombre) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Paciente A');

insert into public.citas
  (id, organization_id, profesional_id, lugar_id, paciente_id, estado, inicio, fin,
   recordatorio_enviado_at, llegada_at) values
  -- 1. Confirmada dentro de tres días, con el recordatorio enviado
  ('e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'confirmada',
   now() + interval '3 days', now() + interval '3 days 1 hour', now() - interval '1 hour', null),
  -- 2. Agendada hace tres días (nadie marcó qué pasó)
  ('e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'agendada',
   now() - interval '3 days', now() - interval '3 days' + interval '1 hour', null, null),
  -- 3. Atendida ayer
  ('e0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'atendida',
   now() - interval '1 day', now() - interval '1 day' + interval '1 hour', null,
   now() - interval '1 day'),
  -- 4. Cancelada dentro de cinco días
  ('e0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'cancelada',
   now() + interval '5 days', now() + interval '5 days 1 hour', null, null),
  -- 5. No asistió hace dos días
  ('e0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'no_asistio',
   now() - interval '2 days', now() - interval '2 days' + interval '1 hour', null, null),
  -- 6. Agendada dentro de seis días: la otra cita con la que se choca
  ('e0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'agendada',
   now() + interval '6 days', now() + interval '6 days 1 hour', null, null),
  -- 7. Atendida ahora: llegó hace 10 minutos a una cita que empezó hace 20
  ('e0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'atendida',
   now() - interval '20 minutes', now() + interval '40 minutes', null,
   now() - interval '10 minutes'),
  -- 8. Confirmada dentro de ocho días
  ('e0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 'confirmada',
   now() + interval '8 days', now() + interval '8 days 1 hour', null, null);

-- Bloqueo dentro de cuatro días
insert into public.citas (id, organization_id, profesional_id, lugar_id, nota, inicio, fin) values
  ('e0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Trámite', now() + interval '4 days', now() + interval '4 days 1 hour');

-- Como la admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "f0000000-0000-4000-8000-000000000001", "role": "authenticated"}', true);

-- Corregir la hora de una cita confirmada
select lives_ok(
  $$ update public.citas
     set inicio = inicio + interval '12 hours', fin = fin + interval '12 hours'
     where id = 'e0000000-0000-4000-8000-000000000001' $$,
  'Se corrige la hora de una cita confirmada'
);
select is(
  (select estado from public.citas where id = 'e0000000-0000-4000-8000-000000000001'),
  'agendada',
  'Con otra hora, la confirmación vuelve a agendada'
);
select is(
  (select recordatorio_enviado_at from public.citas where id = 'e0000000-0000-4000-8000-000000000001'),
  null,
  'Con otra hora, el recordatorio se vuelve a enviar'
);

-- Cambiar otra cosa no toca la confirmación
select lives_ok(
  $$ update public.citas
     set fin = fin + interval '30 minutes', lugar_id = 'c0000000-0000-4000-8000-000000000002',
         nota = 'Trae sus radiografías'
     where id = 'e0000000-0000-4000-8000-000000000008' $$,
  'Se corrigen la duración, el lugar y la nota de una cita confirmada'
);
select is(
  (select estado from public.citas where id = 'e0000000-0000-4000-8000-000000000008'),
  'confirmada',
  'Sin cambiar la hora, sigue confirmada'
);

-- Una cita agendada se edita aunque su hora ya haya pasado
select lives_ok(
  $$ update public.citas
     set inicio = inicio - interval '1 hour', fin = fin - interval '1 hour'
     where id = 'e0000000-0000-4000-8000-000000000002' $$,
  'Se corrige una cita agendada que ya pasó'
);

-- Un bloqueo también se edita
select lives_ok(
  $$ update public.citas
     set inicio = inicio + interval '2 hours', fin = fin + interval '2 hours'
     where id = 'e0000000-0000-4000-8000-000000000009' $$,
  'Se corrige la hora de un bloqueo'
);

-- Las citas que ya no están activas no se editan
select throws_ok(
  $$ update public.citas
     set inicio = inicio + interval '1 hour', fin = fin + interval '1 hour'
     where id = 'e0000000-0000-4000-8000-000000000003' $$,
  'RT012', 'Esta cita ya no se puede cambiar. Si hace falta, reagéndala.',
  'No se edita una cita atendida'
);
select throws_ok(
  $$ update public.citas set fin = fin + interval '30 minutes'
     where id = 'e0000000-0000-4000-8000-000000000003' $$,
  'RT012', null,
  'No se alarga una cita atendida sin pasar por "Extender"'
);
select throws_ok(
  $$ update public.citas
     set inicio = inicio + interval '1 hour', fin = fin + interval '1 hour'
     where id = 'e0000000-0000-4000-8000-000000000004' $$,
  'RT012', null,
  'No se edita una cita cancelada'
);
select throws_ok(
  $$ update public.citas set lugar_id = 'c0000000-0000-4000-8000-000000000002'
     where id = 'e0000000-0000-4000-8000-000000000005' $$,
  'RT012', null,
  'No se edita una cita a la que no vino'
);

-- Los choques siguen valiendo al editar
select throws_ok(
  $$ update public.citas
     set inicio = now() + interval '6 days 30 minutes', fin = now() + interval '6 days 90 minutes'
     where id = 'e0000000-0000-4000-8000-000000000001' $$,
  '23P01', null,
  'Editar no deja pisar otra cita'
);

-- Extender por llegada tarde (0013) y deshacer "Llegó" no son editar
select lives_ok(
  $$ update public.citas
     set fin_previsto = fin, fin = now() - interval '10 minutes' + interval '1 hour'
     where id = 'e0000000-0000-4000-8000-000000000007' $$,
  '"Extender" sigue funcionando en una cita atendida'
);
select lives_ok(
  $$ update public.citas
     set estado = 'agendada', llegada_at = null, fin = fin_previsto, fin_previsto = null
     where id = 'e0000000-0000-4000-8000-000000000007' $$,
  '"Deshacer «Llegó»" sigue funcionando después de extender'
);
select is(
  (select fin from public.citas where id = 'e0000000-0000-4000-8000-000000000007'),
  now() + interval '40 minutes',
  'Deshacer «Llegó» vuelve al fin acordado'
);

select * from finish();
rollback;
