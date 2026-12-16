-- =====================================================================
-- Pawly — push хозяину на армянском: «через час», ответы клиники
-- (подтвердили / отказали / перенесли / отменили) и проверочный push.
-- Раньше хозяин с армянским языком получал эти push по-русски.
-- Свои напоминания хозяина Pawly и так присылает на его языке.
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ partner_push.sql. Безопасно запускать повторно.
-- =====================================================================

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
         case s.lang when 'en' then 'In 1 hour, at ' || b.time when 'hy' then 'Մեկ ժամից, ժ. ' || b.time else 'Через час, в ' || b.time end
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
         case s.lang when 'en' then
           case kind when 'accepted' then '✅ Booking confirmed' when 'declined' then '❌ Booking declined'
                     when 'moved' then '🔁 Booking moved' else '❌ Booking cancelled' end
         when 'hy' then
           case kind when 'accepted' then '✅ Գրանցումը հաստատված է' when 'declined' then '❌ Գրանցումը մերժված է'
                     when 'moved' then '🔁 Գրանցումը տեղափոխված է' else '❌ Գրանցումը չեղարկված է' end
         else
           case kind when 'accepted' then '✅ Запись подтверждена' when 'declined' then '❌ В записи отказали'
                     when 'moved' then '🔁 Запись перенесена' else '❌ Запись отменена' end
         end,
         left(new.service_name || coalesce(' · ' || who, '') || ' — '
              || case when kind = 'moved' then (case s.lang when 'en' then 'new time ' when 'hy' then 'նոր ժամը՝ ' else 'новое время ' end) else '' end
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

create or replace function public.push_test(p_endpoint text, p_auth text)
returns void language sql security definer set search_path = public as $$
  insert into push_queue(endpoint, key, fire_at, title, body)
  select endpoint, 't|' || extract(epoch from now())::bigint, now(), 'Pawly',
         case lang when 'en' then 'Push notifications work 🎉' when 'hy' then 'Push ծանուցումներն աշխատում են 🎉' else 'Push-уведомления работают 🎉' end
  from push_subscriptions where endpoint = p_endpoint and auth = p_auth;
$$;
