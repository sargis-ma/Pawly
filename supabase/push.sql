-- =====================================================================
-- Pawly — push-уведомления с сервера (приходят, даже когда Pawly закрыт)
--
-- Что добавляет этот файл:
--   • push_subscriptions — телефоны/браузеры, которые разрешили уведомления
--   • push_queue — напоминания хозяина со временем (приложение само их сюда кладёт)
--   • push_due() — что пора отправить: напоминания и подтверждённые записи
--     к мастерам/клиникам за 1 час до начала
--   • каждые 5 минут Supabase вызывает функцию send-reminders, она отправляет push
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов.
-- Безопасно запускать повторно.
-- =====================================================================

create table if not exists public.push_subscriptions (
  endpoint    text primary key check (char_length(endpoint) <= 1000),
  p256dh      text not null check (char_length(p256dh) <= 200),
  auth        text not null check (char_length(auth) <= 100),
  user_id     uuid references public.profiles(id) on delete set null,
  tz          text not null default 'Asia/Yerevan' check (char_length(tz) <= 60),
  lang        text not null default 'ru' check (lang in ('ru','en')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions(user_id);

create table if not exists public.push_queue (
  endpoint  text not null references public.push_subscriptions(endpoint) on delete cascade,
  key       text not null check (char_length(key) <= 200),
  fire_at   timestamptz not null,
  title     text not null default '' check (char_length(title) <= 200),
  body      text not null default '' check (char_length(body) <= 500),
  primary key (endpoint, key)
);

-- what was already sent, so nothing arrives twice
create table if not exists public.push_sent (
  endpoint  text not null references public.push_subscriptions(endpoint) on delete cascade,
  key       text not null,
  sent_at   timestamptz not null default now(),
  primary key (endpoint, key)
);

-- nobody reads these tables directly: only the functions below and the server (service role)
alter table public.push_subscriptions enable row level security;
alter table public.push_queue enable row level security;
alter table public.push_sent enable row level security;
revoke all on public.push_subscriptions, public.push_queue, public.push_sent from anon, authenticated;

-- the app registers this device (and links it to the signed-in account, if any)
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_lang text default 'ru')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint !~ '^https://' then raise exception 'bad endpoint'; end if;
  insert into push_subscriptions(endpoint, p256dh, auth, user_id, tz, lang)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), coalesce(nullif(p_tz,''),'Asia/Yerevan'), case when p_lang = 'en' then 'en' else 'ru' end)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth,
    user_id = coalesce(auth.uid(), push_subscriptions.user_id), tz = excluded.tz, lang = excluded.lang, updated_at = now();
end $$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint;
$$;

-- the app sends its timed reminders: [{key, fire_at, title, body}]; the list replaces the old one
create or replace function public.push_sync(p_endpoint text, p_items jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from push_subscriptions where endpoint = p_endpoint) then raise exception 'not subscribed'; end if;
  delete from push_queue where endpoint = p_endpoint and key like 'r|%';
  insert into push_queue(endpoint, key, fire_at, title, body)
  select p_endpoint, left(i->>'key', 200), (i->>'fire_at')::timestamptz, left(coalesce(i->>'title',''), 200), left(coalesce(i->>'body',''), 500)
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
  where i->>'key' like 'r|%' and (i->>'fire_at')::timestamptz > now() - interval '1 hour'
  limit 200
  on conflict do nothing;
end $$;

-- "Проверить" in the app: a test push within the next 5 minutes
create or replace function public.push_test(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  insert into push_queue(endpoint, key, fire_at, title, body)
  select endpoint, 't|' || extract(epoch from now())::bigint, now(), 'Pawly',
         case when lang = 'en' then 'Push notifications work 🎉' else 'Push-уведомления работают 🎉' end
  from push_subscriptions where endpoint = p_endpoint;
$$;

grant execute on function public.push_subscribe(text,text,text,text,text), public.push_unsubscribe(text),
  public.push_sync(text,jsonb), public.push_test(text) to anon, authenticated;

-- everything due right now (called by the send-reminders function every 5 minutes)
-- bookings: accepted, starts within the next 65 minutes → arrives 60–65 minutes before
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
  from bookings b join push_subscriptions s on s.user_id = b.client_id
  where b.status = 'accepted' and b.time ~ '^\d{1,2}:\d{2}$'
    and ((b.date + b.time::time) at time zone s.tz) > now()
    and ((b.date + b.time::time) at time zone s.tz) <= now() + interval '65 minutes'
    and not exists (select 1 from push_sent x where x.endpoint = s.endpoint and x.key = 'b|' || b.id || '|' || b.date || '|' || b.time);
$$;
revoke execute on function public.push_due() from public, anon, authenticated;

-- tidy up: forget old sent marks and old reminders
create or replace function public.push_cleanup()
returns void language sql security definer set search_path = public as $$
  delete from push_sent where sent_at < now() - interval '3 days';
  delete from push_queue where fire_at < now() - interval '1 day';
$$;
revoke execute on function public.push_cleanup() from public, anon, authenticated;

-- run send-reminders every 5 minutes
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('pawly-push') where exists (select 1 from cron.job where jobname = 'pawly-push');
select cron.schedule('pawly-push', '*/5 * * * *', $$
  select net.http_post(url := 'https://ccopgsyakfejmdevbqeq.supabase.co/functions/v1/send-reminders',
                       headers := '{"Content-Type":"application/json","Authorization":"Bearer sb_publishable_4yZEAUG0vhhZ4g9veuf0cg_XJphxP_r"}'::jsonb, body := '{}'::jsonb);
$$);
