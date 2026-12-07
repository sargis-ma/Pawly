-- =====================================================================
-- Pawly — копия данных о питомцах в аккаунте (пункт 2 из проверки)
-- Питомцы, здоровье, вес, напоминания, расходы и настройки хранятся теперь
-- не только на телефоне, но и в аккаунте: новый телефон или очистка Safari
-- больше не стирают всё. Фото лежат отдельно и отправляются, только когда меняются.
-- Каждый видит и меняет ТОЛЬКО свои данные.
-- Запускать в Supabase → SQL Editor ПОСЛЕ prelaunch_fixes.sql. Безопасно запускать повторно.
-- =====================================================================

create table if not exists public.user_data (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  rev         bigint not null default 1,
  updated_at  timestamptz not null default now()
);
alter table public.user_data drop constraint if exists user_data_size;
alter table public.user_data add constraint user_data_size check (pg_column_size(data) <= 1500000);

create table if not exists public.pet_photos (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  pet_id      text not null check (char_length(pet_id) between 1 and 64),
  photo       text not null check (char_length(photo) <= 450000 and photo like 'data:image/%'),
  updated_at  timestamptz not null default now(),
  primary key (user_id, pet_id)
);

alter table public.user_data enable row level security;
alter table public.pet_photos enable row level security;
drop policy if exists "user_data: only mine" on public.user_data;
create policy "user_data: only mine" on public.user_data for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "pet_photos: only mine" on public.pet_photos;
create policy "pet_photos: only mine" on public.pet_photos for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.user_data, public.pet_photos from anon, authenticated;
grant select, insert, delete on public.user_data, public.pet_photos to authenticated;
grant update (data, rev) on public.user_data to authenticated;
grant update on public.pet_photos to authenticated;   -- upsert needs every column; the policy keeps rows to their owner

-- время изменения ставит сервер; номер версии растёт ровно на 1 (защита от перезаписи чужой версией)
create or replace function public.user_data_touch() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.rev <> old.rev + 1 then raise exception 'stale revision'; end if;
  if tg_op = 'INSERT' then new.rev := 1; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch before insert or update on public.user_data
  for each row execute function public.user_data_touch();

create or replace function public.pet_photos_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and (select count(*) from public.pet_photos where user_id = new.user_id) >= 40 then
    raise exception 'too many photos';
  end if;
  return new;
end $$;
drop trigger if exists pet_photos_touch on public.pet_photos;
create trigger pet_photos_touch before insert or update on public.pet_photos
  for each row execute function public.pet_photos_touch();
