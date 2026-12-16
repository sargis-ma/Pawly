-- =====================================================================
-- Pawly Partner — работа с клиентами
--   • заметка о визите: видит только клиника (хозяин в Pawly её не видит)
--   • «Не пришли»: отметка о неявке на подтверждённую запись
--   • запись по телефону: клиника сама записывает клиента, которого нет в Pawly
--     (имя и телефон), время занимается так же, как у записей из Pawly
--   • история клиента и его питомцев — в Pawly Partner, вкладка «Клиенты»
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов. Безопасно запускать повторно.
-- =====================================================================

-- 1) Новый статус «не пришли»
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('requested','accepted','declined','cancelled','completed','no_show'));

-- 2) Запись по телефону: клиента может не быть в Pawly — тогда имя и телефон в самой записи
--    (client_id уже бывает пустым: так остаются визиты удалённых аккаунтов, см. prelaunch_fixes.sql)
alter table public.bookings alter column client_id drop not null;
alter table public.bookings add column if not exists manual_name  text not null default '';
alter table public.bookings add column if not exists manual_phone text not null default '';
alter table public.bookings drop constraint if exists bookings_manual_check;
alter table public.bookings add constraint bookings_manual_check check (
  char_length(manual_name) <= 60 and char_length(manual_phone) <= 30);

create or replace function public.partner_add_booking(p_service uuid, p_date date, p_time text, p_name text, p_phone text,
                                                      p_pet_name text, p_pet_species text, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; me uuid := auth.uid(); bid uuid;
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
  insert into public.bookings (client_id, specialist_id, service_id, service_name, price, pet_name, pet_species,
                               date, time, comment, status, manual_name, manual_phone, seen_at)
  values (null, me, s.id, s.name, s.price, left(coalesce(p_pet_name, ''), 60), left(coalesce(p_pet_species, ''), 20),
          p_date, p_time, left(coalesce(p_note, ''), 1000), 'accepted', left(trim(p_name), 60), left(coalesce(trim(p_phone), ''), 30), now())
  returning id into bid;
  return bid;
end $$;

-- 3) Ответ клиники: как раньше + «не пришли» (в день визита или позже) и исправление отметки
create or replace function public.partner_answer(p_booking uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.specialist_id <> auth.uid() then raise exception 'not allowed'; end if;
  if not (
       (b.status = 'requested' and p_status in ('accepted','declined'))
    or (b.status = 'accepted'  and p_status in ('completed','cancelled'))
    or (b.status = 'accepted'  and p_status = 'no_show' and b.date <= (now() at time zone 'Asia/Yerevan')::date)
    or (b.status = 'no_show'   and p_status = 'completed')
    or (b.status = 'completed' and p_status = 'no_show')
  ) then raise exception 'invalid status change'; end if;
  update public.bookings
     set status = p_status,
         partner_note = case when p_status in ('no_show','completed') and b.status in ('no_show','completed') then partner_note
                             else left(coalesce(p_note, ''), 500) end,
         updated_at = now(), seen_at = coalesce(seen_at, now())
   where id = p_booking;
end $$;

-- 4) Заметки о визитах: только для клиники
create table if not exists public.visit_notes (
  booking_id  uuid primary key references public.bookings(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  note        text not null default '' check (char_length(note) <= 2000),
  updated_at  timestamptz not null default now()
);
create index if not exists visit_notes_provider on public.visit_notes(provider_id);
alter table public.visit_notes enable row level security;
drop policy if exists "visit_notes: only the clinic" on public.visit_notes;
create policy "visit_notes: only the clinic" on public.visit_notes for all
  using (provider_id = auth.uid())
  with check (provider_id = auth.uid()
    and exists (select 1 from public.bookings b where b.id = booking_id and b.specialist_id = auth.uid()));
revoke all on public.visit_notes from anon, authenticated;
grant select, insert, update, delete on public.visit_notes to authenticated;

revoke execute on function public.partner_add_booking(uuid, date, text, text, text, text, text, text),
                           public.partner_answer(uuid, text, text) from public, anon;
grant  execute on function public.partner_add_booking(uuid, date, text, text, text, text, text, text),
                           public.partner_answer(uuid, text, text) to authenticated;
