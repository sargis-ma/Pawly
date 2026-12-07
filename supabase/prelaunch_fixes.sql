-- =====================================================================
-- Pawly — исправления безопасности перед запуском (7 декабря 2026)
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов
-- (последний был push_status.sql). Безопасно запускать повторно.
--
-- Что закрывает:
--   1) имена обычных пользователей больше не видны всем в интернете
--   2) нельзя завалить клинику заявками (не больше 3 заявок без ответа к одной
--      клинике/мастеру и не больше 10 записей за сутки)
--   3) нельзя записаться к тому, у кого снята роль мастера/клиники,
--      и его услуги не видны в каталоге
--   4) время записи проверяется (только ЧЧ:ММ), дата не дальше 90 дней
--   5) чужой человек не может слать push на чужой телефон или «угнать» подписку
--   6) если клиент удалил аккаунт, у клиники остаётся история визитов
--   7) фото профиля в базе не больше ~150 КБ
-- =====================================================================

-- 1) Кого видно в профилях: мастеров и компании — всем; себя; вторую сторону своей записи;
--    автора отзыва (отзывы публичные). Обычных хозяев посторонние больше не видят.
-- (проверка записей идёт через функцию: аноним не имеет доступа к таблице bookings)
create or replace function public.is_my_booking_partner(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.bookings b
    where (b.client_id = auth.uid() and b.specialist_id = p_id)
       or (b.specialist_id = auth.uid() and b.client_id = p_id));
$$;
grant execute on function public.is_my_booking_partner(uuid) to anon, authenticated;

drop policy if exists "profiles are public" on public.profiles;
drop policy if exists "profiles: public pros, me, my booking partners, reviewers" on public.profiles;
create policy "profiles: public pros, me, my booking partners, reviewers" on public.profiles for select using (
  role in ('specialist','company')
  or id = auth.uid()
  or public.is_my_booking_partner(id)
  or exists (select 1 from public.reviews r where r.client_id = profiles.id)
);

-- 3) Активный мастер/компания: роль specialist или company и отметка «Проверен»
create or replace function public.is_active_provider(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = p_id and role in ('specialist','company') and verified);
$$;
grant execute on function public.is_active_provider(uuid) to anon, authenticated;

drop policy if exists "services are public" on public.services;
drop policy if exists "services of active providers are public" on public.services;
create policy "services of active providers are public" on public.services for select
  using (specialist_id = auth.uid() or public.is_active_provider(specialist_id));

-- 2 + 3 + 4) Запись: только к активным, с лимитами, с проверкой времени и даты
create or replace function public.create_booking(p_service uuid, p_pet_name text, p_pet_species text,
                                                 p_date date, p_time text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; bid uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'auth required'; end if;
  if not exists (select 1 from public.profiles where id = me and role = 'owner') then
    raise exception 'clients only';
  end if;
  select * into s from public.services where id = p_service;
  if not found then raise exception 'service not found'; end if;
  if s.specialist_id = me then raise exception 'cannot book yourself'; end if;
  if not public.is_active_provider(s.specialist_id) then raise exception 'provider not available'; end if;
  if p_date < current_date then raise exception 'date is in the past'; end if;
  if p_date > current_date + 90 then raise exception 'date too far'; end if;
  if coalesce(p_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'bad time'; end if;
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

-- 4) Перенос клиникой: тоже только ЧЧ:ММ и не дальше 90 дней
create or replace function public.partner_reschedule(p_booking uuid, p_date date, p_time text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.specialist_id <> auth.uid() then raise exception 'not allowed'; end if;
  if b.status not in ('requested','accepted') then raise exception 'invalid status change'; end if;
  if p_date < current_date then raise exception 'date is in the past'; end if;
  if p_date > current_date + 90 then raise exception 'date too far'; end if;
  if coalesce(p_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'bad time'; end if;
  update public.bookings
     set prev_date = coalesce(b.prev_date, b.date), prev_time = coalesce(b.prev_time, b.time),
         date = p_date, time = p_time,
         status = 'accepted', partner_note = left(coalesce(p_note, ''), 500),
         updated_at = now(), seen_at = coalesce(seen_at, now())
   where id = p_booking;
end $$;

-- 5) Push: менять подписку телефона может только тот, у кого есть её секретный ключ (auth)
drop function if exists public.push_sync(text, jsonb);
drop function if exists public.push_unsubscribe(text);
drop function if exists public.push_test(text);

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_lang text default 'ru')
returns void language plpgsql security definer set search_path = public as $$
declare old public.push_subscriptions;
begin
  if p_endpoint !~ '^https://' then raise exception 'bad endpoint'; end if;
  select * into old from push_subscriptions where endpoint = p_endpoint;
  if found and old.auth <> p_auth then raise exception 'not allowed'; end if;
  insert into push_subscriptions(endpoint, p256dh, auth, user_id, tz, lang)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), coalesce(nullif(p_tz,''),'Asia/Yerevan'), case when p_lang = 'en' then 'en' else 'ru' end)
  on conflict (endpoint) do update set p256dh = excluded.p256dh,
    user_id = coalesce(auth.uid(), push_subscriptions.user_id), tz = excluded.tz, lang = excluded.lang, updated_at = now();
end $$;

create or replace function public.push_unsubscribe(p_endpoint text, p_auth text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and auth = p_auth;
$$;

create or replace function public.push_sync(p_endpoint text, p_items jsonb, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from push_subscriptions where endpoint = p_endpoint and auth = p_auth) then raise exception 'not subscribed'; end if;
  delete from push_queue where endpoint = p_endpoint and key like 'r|%';
  insert into push_queue(endpoint, key, fire_at, title, body)
  select p_endpoint, left(i->>'key', 200), (i->>'fire_at')::timestamptz, left(coalesce(i->>'title',''), 200), left(coalesce(i->>'body',''), 500)
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
  where i->>'key' like 'r|%' and (i->>'fire_at')::timestamptz > now() - interval '1 hour'
  limit 200
  on conflict do nothing;
end $$;

create or replace function public.push_test(p_endpoint text, p_auth text)
returns void language sql security definer set search_path = public as $$
  insert into push_queue(endpoint, key, fire_at, title, body)
  select endpoint, 't|' || extract(epoch from now())::bigint, now(), 'Pawly',
         case when lang = 'en' then 'Push notifications work 🎉' else 'Push-уведомления работают 🎉' end
  from push_subscriptions where endpoint = p_endpoint and auth = p_auth;
$$;

grant execute on function public.push_subscribe(text,text,text,text,text), public.push_unsubscribe(text,text),
  public.push_sync(text,jsonb,text), public.push_test(text,text) to anon, authenticated;

-- 6) Клиент удалил аккаунт → запись у клиники остаётся (без привязки к человеку)
alter table public.bookings alter column client_id drop not null;
alter table public.bookings drop constraint if exists bookings_client_id_fkey;
alter table public.bookings add constraint bookings_client_id_fkey
  foreign key (client_id) references public.profiles(id) on delete set null;

-- 7) Фото профиля: не больше ~150 КБ (приложение теперь само уменьшает до 320 px).
--    NOT VALID: старые большие фото не мешают, правило действует для новых сохранений.
alter table public.profiles drop constraint if exists profiles_avatar_small;
alter table public.profiles add constraint profiles_avatar_small
  check (avatar is null or char_length(avatar) <= 150000) not valid;
