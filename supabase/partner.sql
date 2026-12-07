-- =====================================================================
-- Pawly Partner — рабочее приложение для клиник и груминг-салонов
-- (адрес: https://sargis-ma.github.io/Pawly/partner/)
--
-- Что добавляет этот файл:
--   • партнёра (клинику, салон) создаёте только вы: admin_make_partner(...)
--   • партнёр видит записи к себе, подтверждает, переносит или отказывает;
--     хозяин видит ответ и комментарий клиники в приложении Pawly
--   • клиника видит телефон хозяина уже по новой записи (чтобы перезвонить)
--   • данные питомца (порода, возраст, вес, аллергии) приходят вместе с записью
--   • мгновенное оповещение о новых записях (Supabase Realtime)
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов
-- (schema, shop, grants, accounts, masters_verification, shops_admin_only).
-- Безопасно запускать повторно.
-- =====================================================================

-- 1) Тип аккаунта «компания» и карточка компании (на случай, если accounts.sql не запускали)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('owner','specialist','company'));
alter table public.shops add column if not exists kinds   text[] not null default '{shop}';
alter table public.shops add column if not exists address text   not null default '';
alter table public.shops add column if not exists hours   text   not null default '';

-- компания управляет своими услугами (что можно у неё записаться)
alter table public.services drop constraint if exists services_category_check;
alter table public.services add constraint services_category_check
  check (category in ('walking','sitting','visits','grooming','training','vet','hotel','other'));
drop policy if exists "specialists manage own services" on public.services;
drop policy if exists "masters and companies manage own services" on public.services;
create policy "masters and companies manage own services" on public.services for all
  using (specialist_id = auth.uid())
  with check (specialist_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role in ('specialist','company')));

-- 2) Новые поля записи
alter table public.bookings add column if not exists pet_info     jsonb not null default '{}'::jsonb;
alter table public.bookings add column if not exists partner_note text  not null default '';
alter table public.bookings add column if not exists prev_date    date;
alter table public.bookings add column if not exists prev_time    text;
alter table public.bookings add column if not exists seen_at      timestamptz;
alter table public.bookings drop constraint if exists bookings_partner_note_len;
alter table public.bookings add constraint bookings_partner_note_len check (char_length(partner_note) <= 500);
alter table public.bookings drop constraint if exists bookings_pet_info_size;
alter table public.bookings add constraint bookings_pet_info_size check (pg_column_size(pet_info) <= 4000);
create index if not exists bookings_specialist_date on public.bookings (specialist_id, date);

-- 3) Хозяин прикладывает данные питомца к своей новой записи
create or replace function public.attach_pet_info(p_booking uuid, p_info jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(p_info) <> 'object' then raise exception 'bad pet info'; end if;
  update public.bookings set pet_info = p_info
  where id = p_booking and client_id = auth.uid() and status = 'requested';
  if not found then raise exception 'not allowed'; end if;
end $$;

-- 4) Ответ партнёра: подтвердить / отказать (с комментарием для хозяина)
create or replace function public.partner_answer(p_booking uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.specialist_id <> auth.uid() then raise exception 'not allowed'; end if;
  if not (
       (b.status = 'requested' and p_status in ('accepted','declined'))
    or (b.status = 'accepted'  and p_status in ('completed','cancelled'))
  ) then raise exception 'invalid status change'; end if;
  update public.bookings
     set status = p_status, partner_note = left(coalesce(p_note, ''), 500), updated_at = now(), seen_at = coalesce(seen_at, now())
   where id = p_booking;
end $$;

-- 5) Перенос: партнёр предлагает другое время — запись считается подтверждённой на новое время,
--    хозяин видит «Перенесено: было … → стало …» и может отменить, если не подходит.
create or replace function public.partner_reschedule(p_booking uuid, p_date date, p_time text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.specialist_id <> auth.uid() then raise exception 'not allowed'; end if;
  if b.status not in ('requested','accepted') then raise exception 'invalid status change'; end if;
  if p_date < current_date then raise exception 'date is in the past'; end if;
  update public.bookings
     set prev_date = coalesce(b.prev_date, b.date), prev_time = coalesce(b.prev_time, b.time),
         date = p_date, time = left(coalesce(p_time, ''), 5),
         status = 'accepted', partner_note = left(coalesce(p_note, ''), 500),
         updated_at = now(), seen_at = coalesce(seen_at, now())
   where id = p_booking;
end $$;

-- 6) Партнёр отметил, что увидел новую запись (чтобы она не мигала у других сотрудников)
create or replace function public.partner_mark_seen(p_booking uuid)
returns void language sql security definer set search_path = public as $$
  update public.bookings set seen_at = now()
  where id = p_booking and specialist_id = auth.uid() and seen_at is null;
$$;

revoke execute on function public.attach_pet_info, public.partner_answer,
                           public.partner_reschedule, public.partner_mark_seen from public, anon;
grant  execute on function public.attach_pet_info, public.partner_answer,
                           public.partner_reschedule, public.partner_mark_seen to authenticated;

-- 7) Клиника видит телефон хозяина уже по новой записи (чтобы перезвонить и уточнить)
drop policy if exists "contacts: clients of my company" on public.contacts;
create policy "contacts: clients of my company" on public.contacts for select using (
  exists (select 1 from public.bookings b join public.profiles p on p.id = auth.uid()
          where p.role = 'company' and b.specialist_id = auth.uid() and b.client_id = contacts.id));

-- 8) Мгновенные оповещения: публикуем изменения записей в Realtime
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bookings') then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;

-- 9) Подключить партнёра (запускаете только вы, из SQL Editor).
--    Партнёр сначала регистрируется в приложении Pawly обычным аккаунтом, потом:
--      select public.admin_make_partner('почта@клиники.am', 'Название клиники', array['vet']);
--    Виды: 'vet' — ветклиника, 'grooming' — груминг, 'hotel' — гостиница, 'training' — дрессировка, 'shop' — магазин.
--    Например, клиника с грумингом: array['vet','grooming'].
--    Потом партнёр входит на https://sargis-ma.github.io/Pawly/partner/ той же почтой и паролем.
create or replace function public.admin_make_partner(p_email text, p_name text, p_kinds text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid; sid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'Нет пользователя с почтой %', p_email; end if;
  update public.profiles set role = 'company', name = left(p_name, 60), verified = true where id = uid;
  select id into sid from public.shops where owner_id = uid limit 1;
  if sid is null then
    insert into public.shops (owner_id, name, verified, is_listed, kinds)
    values (uid, left(p_name, 60), true, true, p_kinds) returning id into sid;
  else
    update public.shops set name = left(p_name, 60), verified = true, is_listed = true, kinds = p_kinds where id = sid;
  end if;
  return sid;
end $$;
revoke execute on function public.admin_make_partner(text, text, text[]) from public, anon, authenticated;

--    Скрыть партнёра из каталога:  update public.shops set is_listed = false where name = 'Название';
--    Список партнёров:             select s.name, s.kinds, u.email from public.shops s join auth.users u on u.id = s.owner_id;
