-- =====================================================================
-- Pawly — защита функции send-reminders секретом (пункт 16 проверки).
-- Раньше её мог вызвать кто угодно (ключ виден в коде сайта) и тратить лимиты.
-- Теперь база сама придумывает секрет, хранит его в закрытой таблице и
-- отправляет его в заголовке x-pawly-secret; функция без него отвечает 401.
-- Запускать в Supabase → SQL Editor ПОСЛЕ push.sql и push_status.sql.
-- Безопасно запускать повторно (секрет не меняется).
-- =====================================================================

create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.push_config(id) values (1) on conflict do nothing;
alter table public.push_config enable row level security;   -- no policies: nobody reads it through the API
revoke all on public.push_config from public, anon, authenticated;
grant select on public.push_config to service_role;            -- the send-reminders function reads it

-- calls send-reminders with the secret
create or replace function public.push_kick()
returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://ccopgsyakfejmdevbqeq.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'Authorization', 'Bearer sb_publishable_4yZEAUG0vhhZ4g9veuf0cg_XJphxP_r',
                                  'x-pawly-secret', (select secret from public.push_config where id = 1)),
    body := '{}'::jsonb);
end $$;
revoke execute on function public.push_kick() from public, anon, authenticated;

-- every 5 minutes, now with the secret
select cron.unschedule('pawly-push') where exists (select 1 from cron.job where jobname = 'pawly-push');
select cron.schedule('pawly-push', '*/5 * * * *', 'select public.push_kick()');

-- booking answers: same trigger as in push_status.sql, but sends through push_kick()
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
  where s.user_id = new.client_id
  on conflict do nothing;

  -- send right away instead of waiting for the 5-minute run (if this fails, the 5-minute run sends it)
  if found then
    begin perform public.push_kick(); exception when others then null; end;
  end if;
  return new;
end $$;
