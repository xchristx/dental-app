-- Editar una cita (decisión 0036): corregir la fecha, la hora, la duración, el
-- lugar o la profesional de una cita sin reagendarla. Se agrega a citas_reglas:
--
-- - El horario solo cambia mientras la cita está agendada o confirmada (RT012).
--   "Extender" (0013) y "Deshacer «Llegó»" cambian el fin con fin_previsto, y
--   no cuentan como editar.
-- - Si cambia la hora de inicio, el recordatorio enviado ya no vale (decía otra
--   hora) y una cita confirmada vuelve a agendada (el paciente confirmó otra hora).
--
-- El resto de la función es igual a la de 20261122040304_reglas_de_negocio.sql.

create or replace function public.citas_reglas()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ahora constant timestamptz := now();
  zona constant text := 'America/La_Paz';
  es_bloqueo boolean;
  permitidos text[];
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  -- Una cita nueva siempre empieza agendada, sin llegada ni recordatorio.
  if tg_op = 'INSERT' then
    if new.estado <> 'agendada' or new.llegada_at is not null
      or new.recordatorio_enviado_at is not null or new.fin_previsto is not null then
      raise exception 'Una cita nueva empieza como agendada.' using errcode = 'RT010';
    end if;
    return new;
  end if;

  -- Editar el horario (0036): solo una cita activa. Debe coincidir con
  -- puedeEditar de @dental/core.
  if new.inicio is distinct from old.inicio
    or new.profesional_id is distinct from old.profesional_id
    or new.lugar_id is distinct from old.lugar_id
    or (new.fin is distinct from old.fin
      and old.fin_previsto is null and new.fin_previsto is null) then
    if old.estado not in ('agendada', 'confirmada') then
      raise exception 'Esta cita ya no se puede cambiar. Si hace falta, reagéndala.'
        using errcode = 'RT012';
    end if;
    -- Con otra hora, el recordatorio y la confirmación eran de la hora anterior.
    if new.inicio is distinct from old.inicio then
      new.recordatorio_enviado_at := null;
      if new.estado = 'confirmada' then
        new.estado := 'agendada';
      end if;
    end if;
  end if;

  -- Cambio de estado: transiciones de la 0005 y reglas de tiempo de la 0013.
  -- Debe coincidir con estadosSiguientes y motivoPorHora de @dental/core.
  if new.estado is distinct from old.estado then
    es_bloqueo := new.paciente_id is null;
    permitidos := case
      when es_bloqueo and old.estado = 'agendada' then array['cancelada']
      when es_bloqueo and old.estado = 'cancelada' then array['agendada']
      when es_bloqueo then array[]::text[]
      when old.estado = 'agendada' then array['confirmada', 'atendida', 'no_asistio', 'cancelada']
      when old.estado = 'confirmada' then array['agendada', 'atendida', 'no_asistio', 'cancelada']
      else array['agendada']
    end;
    if not new.estado = any (permitidos) then
      raise exception 'La cita ya cambió. Recarga la página.' using errcode = 'RT001';
    end if;

    if new.estado = 'confirmada' and ahora >= old.inicio then
      raise exception 'La cita ya empezó: ya no hace falta confirmarla.' using errcode = 'RT002';
    end if;
    if new.estado = 'atendida'
      and (ahora at time zone zona)::date < (old.inicio at time zone zona)::date then
      raise exception 'Todavía no es el día de la cita.' using errcode = 'RT003';
    end if;
    if new.estado = 'no_asistio' and ahora < old.inicio then
      raise exception 'La cita todavía no empieza.' using errcode = 'RT004';
    end if;

    -- Reactivar una cita ya reagendada dejaría al paciente con dos citas (0012).
    if new.estado = 'agendada' and exists (
      select 1 from public.citas c
      where c.reagendada_desde = new.id and c.deleted_at is null
    ) then
      raise exception 'Esta cita ya se reagendó. Si hace falta, cambia o cancela la cita nueva.'
        using errcode = 'RT005';
    end if;

    -- "Llegó" guarda la hora de la base, no la del dispositivo.
    if new.estado = 'atendida' and new.llegada_at is null then
      new.llegada_at := ahora;
    end if;
  end if;

  -- La hora de llegada solo existe en una cita atendida y no puede ser futura.
  -- Un minuto de tolerancia por la diferencia de reloj con el dispositivo.
  if new.llegada_at is distinct from old.llegada_at and new.llegada_at is not null then
    if new.estado <> 'atendida' then
      raise exception 'Primero marca que llegó.' using errcode = 'RT006';
    end if;
    if new.llegada_at > ahora + interval '1 minute' then
      raise exception 'La hora de llegada no puede ser más tarde que ahora.' using errcode = 'RT007';
    end if;
  end if;

  -- El recordatorio tiene sentido mientras la cita está activa y no empezó.
  if new.recordatorio_enviado_at is distinct from old.recordatorio_enviado_at
    and new.recordatorio_enviado_at is not null then
    if old.estado not in ('agendada', 'confirmada') or ahora >= old.inicio then
      raise exception 'Esta cita ya empezó o no está activa.' using errcode = 'RT008';
    end if;
    new.recordatorio_enviado_at := ahora;
  end if;

  -- Extender por llegada tarde: como mucho, la duración acordada contada desde
  -- que llegó (finSiSeAtiendeCompleta de @dental/core).
  if new.fin is distinct from old.fin and new.fin_previsto is not null then
    if new.estado <> 'atendida' or new.llegada_at is null then
      raise exception 'Primero marca que llegó.' using errcode = 'RT006';
    end if;
    if new.fin > greatest(new.llegada_at, new.inicio) + (new.fin_previsto - new.inicio) then
      raise exception 'No se puede extender más que la duración acordada desde la llegada.'
        using errcode = 'RT009';
    end if;
  end if;

  return new;
end;
$$;
