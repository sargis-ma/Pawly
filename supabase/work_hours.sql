-- =====================================================================
-- Pawly — часы работы клиники/мастера и занятое время (пункт 14 из проверки)
--   • клиника указывает в Pawly Partner дни и часы работы, шаг записи и сколько
--     клиентов принимает одновременно (например, 2 врача = 2)
--   • хозяин в Pawly видит только свободное время в часы работы
--   • база сама не даст записаться в выходной, вне часов работы, на занятое
--     или уже прошедшее время
-- Если часы не указаны, всё работает как раньше.
-- Запускать в Supabase → SQL Editor ПОСЛЕ cloud_data.sql. Безопасно запускать повторно.
-- =====================================================================

create table if not exists public.work_hours (
  provider_id   uuid primary key references public.profiles(id) on delete cascade,
  days          smallint[] not null default '{1,2,3,4,5,6}',
  open_from     text not null default '09:00',
  open_to       text not null default '19:00',
  slot_minutes  smallint not null default 30,
  capacity      smallint not null default 1,
  updated_at    timestamptz not null default now()
);
alter table public.work_hours drop constraint if exists work_hours_valid;
alter table public.work_hours add constraint work_hours_valid check (
  days <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(days) between 1 and 7
  and open_from ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and open_to ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$'
  and open_from < open_to
  and slot_minutes in (10,15,20,30,45,60,90,120)
  and capacity between 1 and 20);

alter table public.work_hours enable row level security;
drop policy if exists "work_hours: public" on public.work_hours;
create policy "work_hours: public" on public.work_hours for select using (true);
drop policy if exists "work_hours: providers edit own" on public.work_hours;
create policy "work_hours: providers edit own" on public.work_hours for all
  using (provider_id = auth.uid())
  with check (provider_id = auth.uid() and public.is_active_provider(auth.uid()));
revoke all on public.work_hours from anon, authenticated;
grant select on public.work_hours to anon, authenticated;
grant insert, update on public.work_hours to authenticated;

-- сколько записей уже стоит на каждое время дня (без имён и других личных данных)
create or replace function public.busy_slots(p_provider uuid, p_date date)
returns table(slot text, n int) language sql stable security definer set search_path = public as $$
  select time, count(*)::int from public.bookings
  where specialist_id = p_provider and date = p_date and status in ('requested','accepted')
  group by time;
$$;
grant execute on function public.busy_slots(uuid, date) to anon, authenticated;

-- запись: всё из prelaunch_fixes.sql + часы работы, занятое и прошедшее время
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
  -- часы работы и занятое время (если клиника их указала)
  select * into wh from public.work_hours where provider_id = s.specialist_id;
  if found then
    if not (extract(isodow from p_date)::smallint = any(wh.days)) then raise exception 'closed day'; end if;
    if p_time < wh.open_from or p_time >= wh.open_to then raise exception 'closed time'; end if;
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
