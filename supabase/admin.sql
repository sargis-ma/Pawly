-- =====================================================================
-- Pawly — админ-панель (Профиль → «Админ-панель», видна только админ-аккаунту)
--
-- Что добавляет этот файл:
--   • app_admins — кто админ (сейчас только ваш аккаунт). Проверка на сервере:
--     даже если кто-то откроет панель, база ничего ему не покажет.
--   • статистика: люди, питомцы, записи, заказы, мастера, партнёры, заявки
--   • заявки мастеров: одобрить / отклонить прямо в приложении (без SQL)
--   • партнёры (клиники, салоны): добавить по почте, скрыть / показать в каталоге
--   • мастера: список, снять роль мастера
--   • вход в админку только со вторым фактором (код из приложения), заново каждые 12 часов
--   • журнал действий админа
--   • push вам на телефон о каждой новой заявке мастера,
--     и push человеку, когда вы одобрили или отклонили его заявку
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов
-- (нужны masters_verification.sql, partner.sql, push.sql, push_secret.sql).
-- Безопасно запускать повторно.
-- =====================================================================

-- 1) Кто админ (отдельный админ-аккаунт)
create table if not exists public.app_admins (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  added_at  timestamptz not null default now()
);
alter table public.app_admins enable row level security;   -- no policies: nobody reads it through the API
revoke all on public.app_admins from public, anon, authenticated;

-- Админ — отдельный аккаунт, не ваш личный. Зарегистрируйте в Pawly новый аккаунт
-- с отдельной почтой, подтвердите почту, потом запустите одну строку, вписав ту почту:
--   insert into public.app_admins(user_id) select id from auth.users where lower(email) = lower('админ@почта.com');
-- Убрать админа:
--   delete from public.app_admins where user_id = (select id from auth.users where lower(email) = lower('админ@почта.com'));

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.app_admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Защита админки: мало быть в app_admins. Нужен ещё второй фактор — 6-значный код из приложения
-- (Google Authenticator и т. п.), и введён он должен быть не раньше чем 12 часов назад.
-- Даже если кто-то узнает пароль или получит доступ к почте, без телефона с кодами админка не откроется.
create or replace function public.admin_mfa_fresh() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2'
     and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr') = 'array' then auth.jwt()->'amr' else '[]'::jsonb end) m
                 where m->>'method' = 'totp' and to_timestamp((m->>'timestamp')::double precision) > now() - interval '12 hours');
$$;
revoke execute on function public.admin_mfa_fresh() from public, anon, authenticated;
-- Потеряли телефон с кодами? Удалите старый код (потом в админке подключите заново):
--   delete from auth.mfa_factors where user_id = (select id from auth.users where lower(email) = lower('ваша@почта.com'));

create or replace function public.admin_guard() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  if not public.admin_mfa_fresh() then raise exception 'mfa required' using errcode = '42501'; end if;
end $$;
revoke execute on function public.admin_guard() from public, anon, authenticated;

-- Журнал: кто из админов что сделал и когда (только запись функциями, читать — только админу)
create table if not exists public.admin_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  admin_id   uuid,
  action     text not null,
  details    jsonb not null default '{}'::jsonb
);
alter table public.admin_log enable row level security;   -- no policies: nobody reads or changes it through the API
revoke all on public.admin_log from public, anon, authenticated;

create or replace function public.admin_note(p_action text, p_details jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.admin_log(admin_id, action, details) values (auth.uid(), p_action, coalesce(p_details, '{}'::jsonb));
$$;
revoke execute on function public.admin_note(text, jsonb) from public, anon, authenticated;

create or replace function public.admin_journal()
returns table(at timestamptz, email text, action text, details jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query select l.at, u.email::text, l.action, l.details
    from public.admin_log l left join auth.users u on u.id = l.admin_id order by l.at desc limit 50;
end $$;
revoke execute on function public.admin_journal() from public, anon;
grant execute on function public.admin_journal() to authenticated;

-- 2) Статистика одним вызовом
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  with people as (select * from public.profiles where id not in (select user_id from public.app_admins)),   -- admin accounts don't count
  pets as (
    select p from public.user_data d, jsonb_array_elements(case when jsonb_typeof(d.data->'pets') = 'array' then d.data->'pets' else '[]'::jsonb end) p
  )
  select jsonb_build_object(
    'users',        (select count(*) from people),
    'users_7d',     (select count(*) from people where created_at > now() - interval '7 days'),
    'users_30d',    (select count(*) from people where created_at > now() - interval '30 days'),
    'owners',       (select count(*) from people where role = 'owner'),
    'masters',      (select count(*) from public.profiles where role = 'specialist' and verified),
    'masters_listed', (select count(*) from public.profiles where role = 'specialist' and verified and is_listed),
    'partners',     (select count(*) from public.profiles where role = 'company'),
    'partners_listed', (select count(*) from public.shops s join public.profiles p on p.id = s.owner_id where p.role = 'company' and s.is_listed),
    'cloud_users',  (select count(*) from public.user_data),
    'pets',         (select count(*) from pets),
    'pets_by_species', (select coalesce(jsonb_object_agg(sp, n), '{}'::jsonb) from (select coalesce(nullif(p->>'species', ''), 'other') sp, count(*) n from pets group by 1) x),
    'bookings',     (select count(*) from public.bookings),
    'bookings_7d',  (select count(*) from public.bookings where created_at > now() - interval '7 days'),
    'bookings_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.bookings group by 1) x),
    'orders',       (select count(*) from public.orders),
    'orders_7d',    (select count(*) from public.orders where created_at > now() - interval '7 days'),
    'orders_sum',   (select coalesce(sum(total), 0) from public.orders where status = 'delivered'),
    'reviews',      (select count(*) from public.reviews) + (select count(*) from public.shop_reviews),
    'apps_pending', (select count(*) from public.master_applications where status = 'pending'),
    'apps_total',   (select count(*) from public.master_applications),
    'push_devices', (select count(*) from public.push_subscriptions),
    'push_users',   (select count(distinct user_id) from public.push_subscriptions where user_id is not null),
    'signups_14d',  (select jsonb_agg(jsonb_build_object('d', d::date, 'n', (select count(*) from people
                       where (created_at at time zone 'Asia/Yerevan')::date = d::date)) order by d)
                     from generate_series((now() at time zone 'Asia/Yerevan')::date - 13, (now() at time zone 'Asia/Yerevan')::date, interval '1 day') d),
    'top_providers', (select coalesce(jsonb_agg(x order by x.n desc), '[]'::jsonb) from (
                       select coalesce(nullif(s.name, ''), nullif(p.name, ''), '—') as name, p.role, count(*) n
                       from public.bookings b join public.profiles p on p.id = b.specialist_id
                       left join public.shops s on s.owner_id = p.id
                       where b.created_at > now() - interval '30 days'
                       group by 1, 2 order by n desc limit 5) x)
  ) into r;
  return r;
end $$;

-- 3) Заявки мастеров
create or replace function public.admin_applications(p_status text default 'pending')
returns table(id uuid, user_id uuid, created_at timestamptz, status text, admin_note text, email text, name text,
              phone text, services text[], districts text[], experience text, role text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
    select a.id, a.user_id, a.created_at, a.status, a.admin_note, u.email::text, p.name,
           coalesce(nullif(a.phone, ''), c.phone, ''), a.services, a.districts, a.experience, p.role
    from public.master_applications a
    join auth.users u on u.id = a.user_id
    join public.profiles p on p.id = a.user_id
    left join public.contacts c on c.id = a.user_id
    where p_status = 'all' or a.status = p_status
    order by (a.status = 'pending') desc, a.created_at desc
    limit 200;
end $$;

-- push to one person (all their phones) and send it right away
create or replace function public.admin_push_user(p_user uuid, p_key text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.push_queue(endpoint, key, fire_at, title, body)
  select s.endpoint, left(p_key, 200), now(), left(p_title, 200), left(p_body, 500)
  from public.push_subscriptions s where s.user_id = p_user
  on conflict do nothing;
  if found then
    begin perform public.push_kick(); exception when others then null; end;
  end if;
end $$;
revoke execute on function public.admin_push_user(uuid, text, text, text) from public, anon, authenticated;

create or replace function public.admin_answer_application(p_id uuid, p_approve boolean, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare a public.master_applications; r text;
begin
  perform public.admin_guard();
  select * into a from public.master_applications where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if a.status <> 'pending' then raise exception 'state'; end if;
  if p_approve then
    select role into r from public.profiles where id = a.user_id;
    if r = 'company' then raise exception 'is company'; end if;
    update public.profiles set role = 'specialist', verified = true, is_listed = true where id = a.user_id;
  end if;
  update public.master_applications
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_note = left(coalesce(p_note, ''), 1000)
   where id = p_id;
  perform public.admin_note(case when p_approve then 'approve master' else 'reject master' end,
    jsonb_build_object('email', (select email from auth.users where id = a.user_id), 'note', left(coalesce(p_note, ''), 300)));
  perform public.admin_push_user(a.user_id, 'm|' || a.id,
    case when p_approve then '✅ Заявка одобрена' else 'Заявка мастера' end,
    case when p_approve then 'Теперь вы мастер Pawly. Откройте «Услуги» → «Мастера» → ваш кабинет.'
         else 'К сожалению, заявка не одобрена.' || case when coalesce(p_note, '') <> '' then E'\n' || left(p_note, 300) else '' end end);
end $$;

-- 4) Партнёры (клиники, салоны)
create or replace function public.admin_partners()
returns table(shop_id uuid, owner_id uuid, name text, kinds text[], email text, is_listed boolean,
              bookings_30d bigint, services bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
    select s.id, s.owner_id, s.name, s.kinds, u.email::text, s.is_listed,
           (select count(*) from public.bookings b where b.specialist_id = s.owner_id and b.created_at > now() - interval '30 days'),
           (select count(*) from public.services v where v.specialist_id = s.owner_id),
           s.created_at
    from public.shops s
    join public.profiles p on p.id = s.owner_id
    join auth.users u on u.id = s.owner_id
    where p.role = 'company'
    order by s.created_at desc;
end $$;

create or replace function public.admin_add_partner(p_email text, p_name text, p_kinds text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid; r text;
begin
  perform public.admin_guard();
  if coalesce(trim(p_name), '') = '' then raise exception 'name'; end if;
  if coalesce(array_length(p_kinds, 1), 0) = 0 or not (p_kinds <@ array['vet','grooming','hotel','training','shop']) then raise exception 'kinds'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no user'; end if;
  select role into r from public.profiles where id = uid;
  if r = 'specialist' then raise exception 'is master'; end if;
  perform public.admin_note('add partner', jsonb_build_object('email', lower(trim(p_email)), 'name', trim(p_name), 'kinds', p_kinds));
  return public.admin_make_partner(trim(p_email), trim(p_name), p_kinds);
end $$;

create or replace function public.admin_partner_listed(p_shop uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  update public.shops set is_listed = p_on where id = p_shop;
  if not found then raise exception 'not found'; end if;
  perform public.admin_note(case when p_on then 'show partner' else 'hide partner' end, jsonb_build_object('name', (select name from public.shops where id = p_shop)));
end $$;

-- 5) Мастера
create or replace function public.admin_masters()
returns table(id uuid, name text, email text, is_listed boolean, services bigint, bookings_30d bigint,
              rating float, reviews bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
    select p.id, p.name, u.email::text, p.is_listed,
           (select count(*) from public.services v where v.specialist_id = p.id),
           (select count(*) from public.bookings b where b.specialist_id = p.id and b.created_at > now() - interval '30 days'),
           coalesce((select round(avg(rv.rating), 1)::float from public.reviews rv where rv.specialist_id = p.id), 0),
           (select count(*) from public.reviews rv where rv.specialist_id = p.id),
           p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where p.role = 'specialist'
    order by p.created_at desc;
end $$;

create or replace function public.admin_remove_master(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  update public.profiles set role = 'owner', verified = false, is_listed = false where id = p_user and role = 'specialist';
  if not found then raise exception 'not found'; end if;
  perform public.admin_note('remove master', jsonb_build_object('email', (select email from auth.users where id = p_user)));
end $$;

-- 6) Люди: последние регистрации и поиск по почте / имени
drop function if exists public.admin_users(text);   -- the result gained a column (is_admin)
create or replace function public.admin_users(p_q text default '')
returns table(id uuid, email text, name text, role text, created_at timestamptz, pets int, has_push boolean, last_sign_in timestamptz, is_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
    select p.id, u.email::text, p.name, p.role, p.created_at,
           coalesce((select jsonb_array_length(d.data->'pets') from public.user_data d where d.user_id = p.id and jsonb_typeof(d.data->'pets') = 'array'), 0),
           exists (select 1 from public.push_subscriptions s where s.user_id = p.id),
           u.last_sign_in_at,
           exists (select 1 from public.app_admins a where a.user_id = p.id)
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(trim(p_q), '') = ''
       or u.email ilike '%' || trim(p_q) || '%' or p.name ilike '%' || trim(p_q) || '%'
    order by p.created_at desc
    limit 100;
end $$;

-- only signed-in people can even try these; inside, admin_guard() lets through only app_admins
revoke execute on function public.admin_stats(), public.admin_applications(text), public.admin_answer_application(uuid, boolean, text),
  public.admin_partners(), public.admin_add_partner(text, text, text[]), public.admin_partner_listed(uuid, boolean),
  public.admin_masters(), public.admin_remove_master(uuid), public.admin_users(text) from public, anon;
grant execute on function public.admin_stats(), public.admin_applications(text), public.admin_answer_application(uuid, boolean, text),
  public.admin_partners(), public.admin_add_partner(text, text, text[]), public.admin_partner_listed(uuid, boolean),
  public.admin_masters(), public.admin_remove_master(uuid), public.admin_users(text) to authenticated;

-- 7) Push вам о каждой новой заявке мастера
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
  on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    begin perform public.push_kick(); exception when others then null; end;
  end if;
  return new;
end $$;
revoke execute on function public.push_new_application() from public, anon, authenticated;

drop trigger if exists master_applications_push on public.master_applications;
create trigger master_applications_push after insert on public.master_applications
  for each row execute function public.push_new_application();
