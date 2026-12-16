-- =====================================================================
-- Pawly Partner — push клинике/салону о новых записях, даже когда
-- Pawly Partner закрыт (компьютер спит, планшет заблокирован).
--
-- Что добавляет этот файл:
--   • подписка знает, чья она: приложение хозяина ('owner') или Pawly Partner ('partner')
--   • язык подписки может быть армянским ('hy')
--   • новая запись → push во все Pawly Partner этой клиники (на её языке: ru / hy / en)
--   • хозяин отменил запись → push клинике
--   • push хозяину (напоминания, ответы клиники, заявки мастеров) идут только
--     в приложение Pawly, не в Pawly Partner
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ push.sql, push_status.sql, push_secret.sql,
-- prelaunch_fixes.sql, partner.sql и admin.sql. Безопасно запускать повторно.
-- =====================================================================

-- 1) Чья подписка и на каком языке
alter table public.push_subscriptions add column if not exists app text not null default 'owner';
alter table public.push_subscriptions drop constraint if exists push_subscriptions_app_check;
alter table public.push_subscriptions add constraint push_subscriptions_app_check check (app in ('owner','partner'));
alter table public.push_subscriptions drop constraint if exists push_subscriptions_lang_check;
alter table public.push_subscriptions add constraint push_subscriptions_lang_check check (lang in ('ru','en','hy'));

-- 2) Регистрация телефона/компьютера: теперь с языком hy и видом приложения.
--    Приложение Pawly по-прежнему передаёт 5 значений (app = 'owner' по умолчанию).
drop function if exists public.push_subscribe(text, text, text, text, text);
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_tz text,
                                                 p_lang text default 'ru', p_app text default 'owner')
returns void language plpgsql security definer set search_path = public as $$
declare old public.push_subscriptions; a text; l text;
begin
  if p_endpoint !~ '^https://' then raise exception 'bad endpoint'; end if;
  a := case when p_app = 'partner' then 'partner' else 'owner' end;
  l := case when p_lang in ('en','hy') then p_lang else 'ru' end;
  -- Pawly Partner сообщает о записях только самой компании
  if a = 'partner' and not exists (select 1 from profiles where id = auth.uid() and role = 'company') then
    raise exception 'not a partner';
  end if;
  select * into old from push_subscriptions where endpoint = p_endpoint;
  if found and old.auth <> p_auth then raise exception 'not allowed'; end if;
  insert into push_subscriptions(endpoint, p256dh, auth, user_id, tz, lang, app)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), coalesce(nullif(p_tz,''),'Asia/Yerevan'), l, a)
  on conflict (endpoint) do update set p256dh = excluded.p256dh,
    user_id = coalesce(auth.uid(), push_subscriptions.user_id), tz = excluded.tz, lang = excluded.lang,
    app = excluded.app, updated_at = now();
end $$;
grant execute on function public.push_subscribe(text,text,text,text,text,text) to anon, authenticated;

-- 3) Push клинике: новая запись и отмена записи хозяином
create or replace function public.push_partner_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare kind text; at_text text; n int := 0;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'requested' then return new; end if;
    kind := 'new';
  elsif new.status = 'cancelled' and old.status in ('requested','accepted') and auth.uid() = new.client_id then
    kind := 'cancel';
  else
    return new;
  end if;

  at_text := to_char(new.date, 'DD.MM') || case when new.time <> '' then ', ' || new.time else '' end;

  insert into public.push_queue(endpoint, key, fire_at, title, body)
  select s.endpoint, 'p|' || new.id || '|' || kind, now(),
         case kind when 'new' then
           case s.lang when 'hy' then '🐾 Նոր գրանցում' when 'en' then '🐾 New booking' else '🐾 Новая запись' end
         else
           case s.lang when 'hy' then '❌ Հաճախորդը չեղարկեց գրանցումը' when 'en' then '❌ The client cancelled' else '❌ Клиент отменил запись' end
         end,
         left(concat_ws(' · ', nullif(new.pet_name, ''), nullif(new.service_name, '')) || ' — ' || at_text, 500)
  from public.push_subscriptions s
  where s.user_id = new.specialist_id and s.app = 'partner'
  on conflict do nothing;
  get diagnostics n = row_count;

  -- send right away instead of waiting for the 5-minute run (if this fails, the 5-minute run sends it)
  if n > 0 then
    begin perform public.push_kick(); exception when others then null; end;
  end if;
  return new;
end $$;
revoke execute on function public.push_partner_booking() from public, anon, authenticated;

drop trigger if exists bookings_push_partner on public.bookings;
create trigger bookings_push_partner after insert or update of status on public.bookings
  for each row execute function public.push_partner_booking();

-- 4) Push хозяину идут только в приложение Pawly (не в Pawly Partner).
--    Те же функции, что в push.sql, push_secret.sql и admin.sql, плюс условие app = 'owner'.
create or replace function public.push_due()
returns table(endpoint text, p256dh text, auth text, key text, title text, body text)
language sql security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, q.key, q.title, q.body
  from push_queue q join push_subscriptions s on s.endpoint = q.endpoint
  where q.fire_at <= now() and q.fire_at > now() - interval '30 minutes'
    and not exists (select 1 from push_sent x where x.endpoint = q.endpoint and x.key = q.key)
  union all
  select s.endpoint, s.p256dh, s.auth,
         'b|' || b.id || '|' || b.date || '|' || b.time,
         '🐾 ' || b.service_name,
         case when s.lang = 'en' then 'In 1 hour, at ' || b.time else 'Через час, в ' || b.time end
  from bookings b join push_subscriptions s on s.user_id = b.client_id and s.app = 'owner'
  where b.status = 'accepted' and b.time ~ '^\d{1,2}:\d{2}$'
    and ((b.date + b.time::time) at time zone s.tz) > now()
    and ((b.date + b.time::time) at time zone s.tz) <= now() + interval '65 minutes'
    and not exists (select 1 from push_sent x where x.endpoint = s.endpoint and x.key = 'b|' || b.id || '|' || b.date || '|' || b.time);
$$;
revoke execute on function public.push_due() from public, anon, authenticated;

create or replace function public.push_booking_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  kind text; who text; at_text text;
begin
  if new.status is not distinct from old.status and new.date is not distinct from old.date and new.time is not distinct from old.time then return new; end if;
  if new.status = 'declined' and old.status <> 'declined' then kind := 'declined';
  elsif new.status = 'accepted' and (new.date <> old.date or new.time <> old.time) then kind := 'moved';
  elsif new.status = 'accepted' and old.status = 'requested' then kind := 'accepted';
  elsif new.status = 'cancelled' and old.status <> 'cancelled' and auth.uid() is distinct from new.client_id then kind := 'cancelled';
  else return new; end if;

  select nullif(name, '') into who from public.profiles where id = new.specialist_id;
  at_text := to_char(new.date, 'DD.MM') || case when new.time <> '' then ', ' || new.time else '' end;

  insert into public.push_queue(endpoint, key, fire_at, title, body)
  select s.endpoint,
         's|' || new.id || '|' || kind || '|' || new.date || '|' || new.time,
         now(),
         case when s.lang = 'en' then
           case kind when 'accepted' then '✅ Booking confirmed' when 'declined' then '❌ Booking declined'
                     when 'moved' then '🔁 Booking moved' else '❌ Booking cancelled' end
         else
           case kind when 'accepted' then '✅ Запись подтверждена' when 'declined' then '❌ В записи отказали'
                     when 'moved' then '🔁 Запись перенесена' else '❌ Запись отменена' end
         end,
         left(new.service_name || coalesce(' · ' || who, '') || ' — '
              || case when kind = 'moved' then (case when s.lang = 'en' then 'new time ' else 'новое время ' end) else '' end
              || at_text
              || case when coalesce(new.partner_note, '') <> '' then E'\n' || new.partner_note else '' end, 500)
  from public.push_subscriptions s
  where s.user_id = new.client_id and s.app = 'owner'
  on conflict do nothing;

  -- send right away instead of waiting for the 5-minute run (if this fails, the 5-minute run sends it)
  if found then
    begin perform public.push_kick(); exception when others then null; end;
  end if;
  return new;
end $$;

create or replace function public.push_new_application()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text; svc text; n int := 0;
begin
  select nullif(name, '') into who from public.profiles where id = new.user_id;
  select string_agg(x, ', ') into svc from unnest(new.services) x;
  insert into public.push_queue(endpoint, key, fire_at, title, body)
  select s.endpoint, 'a|' || new.id, now(), '🐾 Новая заявка мастера',
         left(coalesce(who, 'Без имени') || coalesce(' · ' || svc, '') || case when new.phone <> '' then ' · ' || new.phone else '' end, 500)
  from public.push_subscriptions s join public.app_admins a on a.user_id = s.user_id
  where s.app = 'owner'
  on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    begin perform public.push_kick(); exception when others then null; end;
  end if;
  return new;
end $$;
revoke execute on function public.push_new_application() from public, anon, authenticated;

-- Проверка: сколько компьютеров/планшетов клиник получают push
--   select u.email, s.lang, s.updated_at from public.push_subscriptions s
--   join auth.users u on u.id = s.user_id where s.app = 'partner';
