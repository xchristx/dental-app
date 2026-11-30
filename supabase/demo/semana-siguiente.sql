-- Solo para la demo (decisión 0034). El workflow "Reiniciar la demo" lo aplica
-- después del seed; el local y las pruebas no lo usan, porque las pruebas de
-- punta a punta necesitan la semana siguiente vacía.
--
-- Copia las citas de la semana actual a la siguiente, todas pendientes. Así, si
-- GitHub atrasa o se salta un reinicio, el lunes la agenda no aparece vacía.
insert into public.citas (
  id, organization_id, profesional_id, lugar_id, paciente_id, tipo_cita_id,
  nota, inicio, fin, estado
)
select
  gen_random_uuid(), organization_id, profesional_id, lugar_id, paciente_id, tipo_cita_id,
  nota,
  inicio + interval '7 days',
  fin + interval '7 days',
  -- Las atendidas de esta semana, la siguiente todavía están agendadas.
  case estado when 'confirmada' then 'confirmada' else 'agendada' end
from public.citas
where organization_id = '10000000-0000-4000-8000-000000000001'
  and deleted_at is null
  and estado <> 'cancelada'
  and (inicio at time zone 'America/La_Paz')::date
      between date_trunc('week', now() at time zone 'America/La_Paz')::date
          and date_trunc('week', now() at time zone 'America/La_Paz')::date + 6;
