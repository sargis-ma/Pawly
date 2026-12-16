-- =====================================================================
-- Pawly Partner — сотрудники (врачи, грумеры), у каждого свой календарь
--   • клиника в Pawly Partner (вкладка «Услуги» → «Сотрудники») добавляет сотрудников:
--     имя, должность, рабочие дни, какие услуги делает, отпуск
--   • каждая запись стоит у одного сотрудника; клиника видит календарь каждого
--   • хозяин в Pawly выбирает специалиста или «любой свободный»; свободное время
--     считается по сотрудникам, база сама ставит запись свободному
-- Пока сотрудников нет, всё работает как раньше («сколько клиентов одновременно»).
-- Запускать в Supabase → SQL Editor ПОСЛЕ partner_clients.sql. Безопасно запускать повторно.
-- =====================================================================

create table if not exists public.staff (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.profiles(id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 1 and 60),
  title        text not null default '' check (char_length(title) <= 60),
  days         smallint[],                                 -- null: все рабочие дни клиники
  service_ids  uuid[] not null default '{}',               -- пусто: все услуги
  days_off     jsonb not null default '[]'::jsonb,         -- отпуск: [{"from","to","note"}]
  active       boolean not null default true,
  sort         smallint not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists staff_provider on public.staff(provider_id);
alter table public.staff drop constraint if exists staff_valid;
alter table public.staff add constraint staff_valid check (
  (days is null or (days <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(days) between 1 and 7))
  and cardinality(service_ids) <= 200);

-- отпуск проверяется так же, как выходные клиники (days_off.sql); не больше 30 сотрудников
drop trigger if exists staff_days_off on public.staff;
create trigger staff_days_off before insert or update on public.staff
  for each row execute function public.work_hours_check_days_off();
create or replace function public.staff_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.staff where provider_id = new.provider_id) >= 30 then
    raise exception 'too many staff';
  end if;
  return new;
end $$;
drop trigger if exists staff_limit on public.staff;
create trigger staff_limit before insert on public.staff
  for each row execute function public.staff_limit();

alter table public.staff enable row level security;
drop policy if exists "staff: public" on public.staff;
create policy "staff: public" on public.staff for select using (true);
drop policy if exists "staff: providers edit own" on public.staff;
create policy "staff: providers edit own" on public.staff for all
  using (provider_id = auth.uid())
  with check (provider_id = auth.uid() and public.is_active_provider(auth.uid()));
revoke all on public.staff from anon, authenticated;
grant select on public.staff to anon, authenticated;
grant insert, update, delete on public.staff to authenticated;

alter table public.bookings add column if not exists staff_id uuid references public.staff(id) on delete set null;
create index if not exists bookings_staff on public.bookings(staff_id) where staff_id is not null;

-- работает ли сотрудник в этот день
create or replace function public.staff_works(st public.staff, p_date date)
returns boolean language sql immutable as $$
  select st.active
     and (st.days is null or extract(isodow from p_date)::smallint = any(st.days))
     and not exists (select 1 from jsonb_array_elements(st.days_off) x
                     where p_date between (x->>'from')::date and (x->>'to')::date);
$$;

-- кому из сотрудников можно поставить запись на это время (null: никому).
-- Запись без сотрудника (сделана до них) тоже занимает одного.
create or replace function public.staff_pick(p_provider uuid, p_service uuid, p_date date, p_time text, p_staff uuid, p_skip uuid default null)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare free_n int; loose int; pick uuid;
begin
  select count(*) into free_n from public.staff st
   where st.provider_id = p_provider and public.staff_works(st, p_date)
     and not exists (select 1 from public.bookings b where b.staff_id = st.id and b.date = p_date and b.time = p_time
                     and b.status in ('requested','accepted') and b.id is distinct from p_skip);
  select count(*) into loose from public.bookings b
   where b.specialist_id = p_provider and b.staff_id is null and b.date = p_date and b.time = p_time
     and b.status in ('requested','accepted') and b.id is distinct from p_skip;
  if free_n - loose <= 0 then return null; end if;
  select st.id into pick from public.staff st
   where st.provider_id = p_provider and public.staff_works(st, p_date)
     and (p_staff is null or st.id = p_staff)
     and (cardinality(st.service_ids) = 0 or p_service = any(st.service_ids))
     and not exists (select 1 from public.bookings b where b.staff_id = st.id and b.date = p_date and b.time = p_time
                     and b.status in ('requested','accepted') and b.id is distinct from p_skip)
   order by (select count(*) from public.bookings b where b.staff_id = st.id and b.date = p_date and b.status in ('requested','accepted')),
            st.sort, st.created_at
   limit 1;
  return pick;
end $$;
revoke execute on function public.staff_pick(uuid, uuid, date, text, uuid, uuid) from public, anon, authenticated;

-- занятое время по сотрудникам (без имён клиентов): для Pawly
create or replace function public.staff_busy(p_provider uuid, p_date date)
returns table(staff_id uuid, slot text) language sql stable security definer set search_path = public as $$
  select b.staff_id, b.time from public.bookings b
  where b.specialist_id = p_provider and b.date = p_date and b.status in ('requested','accepted');
$$;
grant execute on function public.staff_busy(uuid, date) to anon, authenticated;

-- запись из Pawly: всё из days_off.sql + выбор специалиста
drop function if exists public.create_booking(uuid, text, text, date, text, text);
create or replace function public.create_booking(p_service uuid, p_pet_name text, p_pet_species text,
                                                 p_date date, p_time text, p_comment text, p_staff uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; bid uuid; me uuid := auth.uid(); wh public.work_hours; st uuid; has_staff boolean;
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
  -- две записи на одно время у одной клиники проверяются по очереди
  perform pg_advisory_xact_lock(hashtext(s.specialist_id::text || p_date::text));
  has_staff := exists (select 1 from public.staff where provider_id = s.specialist_id and active);
  if p_staff is not null and not exists (select 1 from public.staff where id = p_staff and provider_id = s.specialist_id and active) then
    raise exception 'bad staff';
  end if;
  -- часы работы, перерыв, выходные (если клиника их указала)
  select * into wh from public.work_hours where provider_id = s.specialist_id;
  if found then
    if public.is_day_off(wh, p_date) then raise exception 'closed day'; end if;
    if p_time < wh.open_from or p_time >= wh.open_to then raise exception 'closed time'; end if;
    if wh.break_from is not null and p_time >= wh.break_from and p_time < wh.break_to then raise exception 'closed time'; end if;
    if not has_staff and (select count(*) from public.bookings
        where specialist_id = s.specialist_id and date = p_date and time = p_time
          and status in ('requested','accepted')) >= wh.capacity then
      raise exception 'slot taken';
    end if;
  end if;
  -- с сотрудниками: нужен свободный, который делает эту услугу
  if has_staff then
    st := public.staff_pick(s.specialist_id, s.id, p_date, p_time, p_staff);
    if st is null then raise exception 'slot taken'; end if;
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
                               pet_name, pet_species, date, time, comment, staff_id)
  values (me, s.specialist_id, s.id, s.name, s.price,
          left(coalesce(p_pet_name, ''), 60), left(coalesce(p_pet_species, ''), 20),
          p_date, p_time, left(coalesce(p_comment, ''), 1000), st)
  returning id into bid;
  return bid;
end $$;
revoke execute on function public.create_booking(uuid, text, text, date, text, text, uuid) from public, anon;
grant  execute on function public.create_booking(uuid, text, text, date, text, text, uuid) to authenticated;

-- запись по телефону (partner_clients.sql) + сотрудник; без выбора база ставит свободного
drop function if exists public.partner_add_booking(uuid, date, text, text, text, text, text, text);
create or replace function public.partner_add_booking(p_service uuid, p_date date, p_time text, p_name text, p_phone text,
                                                      p_pet_name text, p_pet_species text, p_note text, p_staff uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; me uuid := auth.uid(); bid uuid; st uuid := p_staff;
        local_today date := (now() at time zone 'Asia/Yerevan')::date;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role in ('company','specialist')) then
    raise exception 'not allowed';
  end if;
  select * into s from public.services where id = p_service;
  if not found or s.specialist_id <> me then raise exception 'not allowed'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  if p_date < local_today - 365 or p_date > local_today + 365 then raise exception 'bad date'; end if;
  if coalesce(p_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'bad time'; end if;
  if st is not null and not exists (select 1 from public.staff where id = st and provider_id = me) then
    raise exception 'not allowed';
  end if;
  if st is null then st := public.staff_pick(me, s.id, p_date, p_time, null); end if;
  insert into public.bookings (client_id, specialist_id, service_id, service_name, price, pet_name, pet_species,
                               date, time, comment, status, manual_name, manual_phone, seen_at, staff_id)
  values (null, me, s.id, s.name, s.price, left(coalesce(p_pet_name, ''), 60), left(coalesce(p_pet_species, ''), 20),
          p_date, p_time, left(coalesce(p_note, ''), 1000), 'accepted', left(trim(p_name), 60), left(coalesce(trim(p_phone), ''), 30), now(), st)
  returning id into bid;
  return bid;
end $$;

-- клиника передаёт запись другому сотруднику (или снимает сотрудника)
create or replace function public.partner_set_staff(p_booking uuid, p_staff uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.specialist_id <> auth.uid() then raise exception 'not allowed'; end if;
  if p_staff is not null and not exists (select 1 from public.staff where id = p_staff and provider_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  update public.bookings set staff_id = p_staff, updated_at = now() where id = p_booking;
end $$;

revoke execute on function public.partner_add_booking(uuid, date, text, text, text, text, text, text, uuid),
                           public.partner_set_staff(uuid, uuid) from public, anon;
grant  execute on function public.partner_add_booking(uuid, date, text, text, text, text, text, text, uuid),
                           public.partner_set_staff(uuid, uuid) to authenticated;
