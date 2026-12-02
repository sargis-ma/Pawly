-- Pawly: мастером становятся только после вашей проверки.
--   • любой хозяин может подать заявку «Стать мастером» (Профиль → «⋯»);
--   • заявку проверяете и одобряете только вы;
--   • вы можете и сами сразу добавить мастера, с которым договорились лично.
-- Запускать в Supabase → SQL Editor ПОСЛЕ schema.sql и shop.sql. Безопасно запускать повторно.

-- 1) Заявки на роль мастера
create table if not exists public.master_applications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  services    text[] not null default '{}',
  districts   text[] not null default '{}',
  experience  text not null default '' check (char_length(experience) <= 2000),
  phone       text not null default '' check (char_length(phone) <= 30),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note  text not null default '',
  created_at  timestamptz not null default now()
);
create unique index if not exists master_applications_one_pending
  on public.master_applications (user_id) where status = 'pending';

alter table public.master_applications enable row level security;
drop policy if exists "apply: own" on public.master_applications;
drop policy if exists "apply: see own" on public.master_applications;
create policy "apply: own" on public.master_applications for insert
  with check (user_id = auth.uid() and status = 'pending');
create policy "apply: see own" on public.master_applications for select
  using (user_id = auth.uid());
-- пользователь может только подать заявку и видеть её статус; менять статус — только вы
revoke all on public.master_applications from anon, authenticated;
grant select on public.master_applications to authenticated;
grant insert (user_id, services, districts, experience, phone) on public.master_applications to authenticated;

-- 2) Роль «мастер» нельзя поставить себе самому
revoke update on public.profiles from anon, authenticated;
grant update (name, avatar, about, districts, is_listed) on public.profiles to authenticated;

-- 3) При регистрации все — хозяева питомцев
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, name, role, is_listed)
  values (new.id, left(coalesce(meta->>'name', ''), 60), 'owner', false);
  insert into public.contacts (id, phone)
  values (new.id, left(coalesce(meta->>'phone', ''), 30));
  return new;
end $$;

-- 4) В каталоге только проверенные мастера
create or replace view public.specialist_cards with (security_invoker = on) as
  select p.id, p.name, p.avatar, p.about, p.districts, p.verified, p.is_listed, p.created_at,
         coalesce(round(avg(r.rating), 2), 0)::float as rating,
         count(r.id)::int as review_count
  from public.profiles p
  left join public.reviews r on r.specialist_id = p.id
  where p.role = 'specialist' and p.verified
  group by p.id;

-- 5) Сделать человека мастером (запускаете только вы, из SQL Editor), по почте:
--      select public.admin_make_master('почта@мастера.am');
--    Работает и для одобрения заявки, и для мастера, с которым вы договорились лично.
create or replace function public.admin_make_master(p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'Нет пользователя с почтой %', p_email; end if;
  update public.profiles set role = 'specialist', verified = true, is_listed = true where id = uid;
  update public.master_applications set status = 'approved' where user_id = uid and status = 'pending';
  return uid;
end $$;
revoke execute on function public.admin_make_master(text) from public, anon, authenticated;
drop function if exists public.approve_master(uuid);

-- 6) Посмотреть новые заявки с почтой и телефоном:
--      select a.created_at, u.email, a.phone, a.services, a.districts, a.experience
--      from public.master_applications a join auth.users u on u.id = a.user_id
--      where a.status = 'pending' order by a.created_at;
--    Отклонить заявку:
--      update public.master_applications set status = 'rejected', admin_note = 'причина'
--      where status = 'pending' and user_id = (select id from auth.users where email = 'почта');
--    Лишить роли мастера:
--      update public.profiles set role = 'owner', verified = false, is_listed = false
--      where id = (select id from auth.users where email = 'почта');
