-- =====================================================================
-- Pawly Partner — выходные дни, отпуск и обеденный перерыв
--   • клиника в Pawly Partner (вкладка «Услуги») указывает перерыв, например 13:00–14:00,
--     и дни, когда не работает: праздники, отпуск, ремонт
--   • хозяин в Pawly не видит это время свободным
--   • база сама не даст записаться в перерыв или в выходной
-- Уже сделанные записи на эти дни остаются: клиника переносит или отменяет их сама.
-- Запускать в Supabase → SQL Editor ПОСЛЕ work_hours.sql и visit_close.sql. Безопасно запускать повторно.
-- =====================================================================

alter table public.work_hours add column if not exists break_from text;
alter table public.work_hours add column if not exists break_to   text;
alter table public.work_hours add column if not exists days_off   jsonb not null default '[]'::jsonb;

alter table public.work_hours drop constraint if exists work_hours_break;
alter table public.work_hours add constraint work_hours_break check (
  (break_from is null and break_to is null)
  or (break_from ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and break_to ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$'
      and open_from <= break_from and break_from < break_to and break_to <= open_to));

-- days_off: [{"from": "2026-12-31", "to": "2027-01-02", "note": "Новый год"}, …]
create or replace function public.work_hours_check_days_off() returns trigger
language plpgsql set search_path = public as $$
declare x jsonb;
begin
  if jsonb_typeof(new.days_off) <> 'array' or jsonb_array_length(new.days_off) > 40 then
    raise exception 'bad days off';
  end if;
  for x in select * from jsonb_array_elements(new.days_off) loop
    if jsonb_typeof(x) <> 'object'
       or coalesce(x->>'from', '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(x->>'to', '') !~ '^\d{4}-\d{2}-\d{2}$'
       or char_length(coalesce(x->>'note', '')) > 60 then
      raise exception 'bad days off';
    end if;
    if (x->>'from')::date > (x->>'to')::date or (x->>'to')::date > (x->>'from')::date + 366 then
      raise exception 'bad days off';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists work_hours_days_off on public.work_hours;
create trigger work_hours_days_off before insert or update on public.work_hours
  for each row execute function public.work_hours_check_days_off();

-- закрыта ли клиника в этот день (выходной по графику или отмеченный отпуск)
create or replace function public.is_day_off(wh public.work_hours, p_date date)
returns boolean language sql immutable as $$
  select not (extract(isodow from p_date)::smallint = any(wh.days))
      or exists (select 1 from jsonb_array_elements(wh.days_off) x
                 where p_date between (x->>'from')::date and (x->>'to')::date);
$$;

-- запись: всё из visit_close.sql + перерыв и выходные дни
create or replace function public.create_booking(p_service uuid, p_pet_name text, p_pet_species text,
                                                 p_date date, p_time text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; bid uuid; me uuid := auth.uid(); wh public.work_hours;
        local_now timestamp := now() at time zone 'Asia/Yerevan';
begin
  if me is null then raise exception 'auth required'; end if;
  if not exists (select 1 from public.profiles where id = me and role = 'owner') then
    raise exception 'clients only';
  end if;
  select * into s from public.services where id = p_service;
  if not found then raise exception 'service not found'; end if;
  if s.specialist_id = me then raise exception 'cannot book yourself'; end if;
  if not public.is_active_provider(s.specialist_id) then raise exception 'provider not available'; end if;
  if p_date < local_now::date then raise exception 'date is in the past'; end if;
  if p_date > local_now::date + 90 then raise exception 'date too far'; end if;
  if coalesce(p_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'bad time'; end if;
  if p_date = local_now::date and p_time <= to_char(local_now, 'HH24:MI') then raise exception 'time passed'; end if;
  -- часы работы, перерыв, выходные и занятое время (если клиника их указала)
  select * into wh from public.work_hours where provider_id = s.specialist_id;
  if found then
    if public.is_day_off(wh, p_date) then raise exception 'closed day'; end if;
    if p_time < wh.open_from or p_time >= wh.open_to then raise exception 'closed time'; end if;
    if wh.break_from is not null and p_time >= wh.break_from and p_time < wh.break_to then raise exception 'closed time'; end if;
    if (select count(*) from public.bookings
        where specialist_id = s.specialist_id and date = p_date and time = p_time
          and status in ('requested','accepted')) >= wh.capacity then
      raise exception 'slot taken';
    end if;
  end if;
  if (select count(*) from public.bookings
      where client_id = me and specialist_id = s.specialist_id and status = 'requested') >= 3 then
    raise exception 'too many open requests';
  end if;
  if (select count(*) from public.bookings
      where client_id = me and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too many bookings today';
  end if;
  insert into public.bookings (client_id, specialist_id, service_id, service_name, price,
                               pet_name, pet_species, date, time, comment)
  values (me, s.specialist_id, s.id, s.name, s.price,
          left(coalesce(p_pet_name, ''), 60), left(coalesce(p_pet_species, ''), 20),
          p_date, p_time, left(coalesce(p_comment, ''), 1000))
  returning id into bid;
  return bid;
end $$;
revoke execute on function public.create_booking(uuid, text, text, date, text, text) from public, anon;
grant  execute on function public.create_booking(uuid, text, text, date, text, text) to authenticated;
