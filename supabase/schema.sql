-- =====================================================================
-- Pawly marketplace — database schema for Supabase (PostgreSQL)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
--
-- Who can do what (enforced here, not in the app):
--   • anyone            : see listed specialists, their services, ratings and reviews
--   • signed-in user    : edit only their own profile / contacts; book a service
--   • specialist        : manage only their own services; accept / decline / complete
--                         their bookings; reply to reviews about them
--   • client            : cancel or confirm their own bookings; review a booking
--                         only after it is completed, once
--   • phone numbers     : visible only to yourself and to the other side of an
--                         accepted or completed booking
--   • "verified" badge  : can only be set by the project owner (dashboard)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null default 'owner' check (role in ('owner','specialist')),
  name        text not null default '' check (char_length(name) <= 60),
  avatar      text check (avatar is null or char_length(avatar) <= 600000),
  about       text not null default '' check (char_length(about) <= 2000),
  districts   text[] not null default '{}',
  verified    boolean not null default false,
  is_listed   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.contacts (
  id     uuid primary key references public.profiles(id) on delete cascade,
  phone  text not null default '' check (char_length(phone) <= 30)
);

create table public.services (
  id             uuid primary key default gen_random_uuid(),
  specialist_id  uuid not null references public.profiles(id) on delete cascade,
  category       text not null check (category in ('walking','sitting','visits','grooming','training','vet')),
  name           text not null check (char_length(name) between 1 and 80),
  price          integer check (price is null or price between 0 and 10000000),
  duration       integer check (duration is null or duration between 5 and 20160),
  created_at     timestamptz not null default now()
);

create table public.bookings (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.profiles(id) on delete cascade,
  specialist_id  uuid not null references public.profiles(id) on delete cascade,
  service_id     uuid references public.services(id) on delete set null,
  service_name   text not null default '',
  price          integer,
  pet_name       text not null default '' check (char_length(pet_name) <= 60),
  pet_species    text not null default '' check (char_length(pet_species) <= 20),
  date           date not null,
  time           text not null default '' check (char_length(time) <= 5),
  comment        text not null default '' check (char_length(comment) <= 1000),
  status         text not null default 'requested'
                 check (status in ('requested','accepted','declined','cancelled','completed')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (client_id <> specialist_id)
);

create table public.reviews (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null unique references public.bookings(id) on delete cascade,
  specialist_id  uuid not null references public.profiles(id) on delete cascade,
  client_id      uuid not null references public.profiles(id) on delete cascade,
  rating         smallint not null check (rating between 1 and 5),
  text           text not null default '' check (char_length(text) <= 2000),
  reply          text not null default '' check (char_length(reply) <= 1000),
  created_at     timestamptz not null default now(),
  replied_at     timestamptz
);

create index on public.services (specialist_id);
create index on public.bookings (client_id);
create index on public.bookings (specialist_id);
create index on public.reviews (specialist_id);

-- ---------- specialist cards with rating ----------
create view public.specialist_cards with (security_invoker = on) as
  select p.id, p.name, p.avatar, p.about, p.districts, p.verified, p.is_listed, p.created_at,
         coalesce(round(avg(r.rating), 2), 0)::float as rating,
         count(r.id)::int as review_count
  from public.profiles p
  left join public.reviews r on r.specialist_id = p.id
  where p.role = 'specialist'
  group by p.id;

-- ---------- new account → profile + contacts ----------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, name, role, is_listed)
  values (new.id, left(coalesce(meta->>'name', ''), 60),
          case when meta->>'role' = 'specialist' then 'specialist' else 'owner' end, false);
  insert into public.contacts (id, phone)
  values (new.id, left(coalesce(meta->>'phone', ''), 30));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews  enable row level security;

create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- users may change only these columns (never "verified")
revoke update on public.profiles from anon, authenticated;
grant update (name, avatar, about, districts, is_listed, role) on public.profiles to authenticated;

create policy "contacts: me or my booking partner" on public.contacts for select using (
  id = auth.uid() or exists (
    select 1 from public.bookings b
    where b.status in ('accepted','completed')
      and ((b.client_id = auth.uid() and b.specialist_id = contacts.id)
        or (b.specialist_id = auth.uid() and b.client_id = contacts.id))));
create policy "contacts: add own" on public.contacts for insert with check (id = auth.uid());
create policy "contacts: edit own" on public.contacts for update using (id = auth.uid()) with check (id = auth.uid());

create policy "services are public" on public.services for select using (true);
create policy "specialists manage own services" on public.services for all
  using (specialist_id = auth.uid())
  with check (specialist_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'specialist'));

-- bookings and reviews are written only through the functions below
create policy "bookings: participants only" on public.bookings for select
  using (client_id = auth.uid() or specialist_id = auth.uid());
create policy "reviews are public" on public.reviews for select using (true);
revoke insert, update, delete on public.bookings, public.reviews from anon, authenticated;

-- ---------- actions ----------
create function public.create_booking(p_service uuid, p_pet_name text, p_pet_species text,
                                      p_date date, p_time text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; bid uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  select * into s from public.services where id = p_service;
  if not found then raise exception 'service not found'; end if;
  if s.specialist_id = auth.uid() then raise exception 'cannot book yourself'; end if;
  if p_date < current_date then raise exception 'date is in the past'; end if;
  insert into public.bookings (client_id, specialist_id, service_id, service_name, price,
                               pet_name, pet_species, date, time, comment)
  values (auth.uid(), s.specialist_id, s.id, s.name, s.price,
          left(coalesce(p_pet_name, ''), 60), left(coalesce(p_pet_species, ''), 20),
          p_date, left(coalesce(p_time, ''), 5), left(coalesce(p_comment, ''), 1000))
  returning id into bid;
  return bid;
end $$;

create function public.set_booking_status(p_booking uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings; me uuid := auth.uid();
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or me is null or (me <> b.client_id and me <> b.specialist_id) then
    raise exception 'not allowed';
  end if;
  if not (
       (me = b.specialist_id and b.status = 'requested' and p_status in ('accepted','declined'))
    or (me = b.specialist_id and b.status = 'accepted'  and p_status in ('completed','cancelled'))
    or (me = b.client_id     and b.status in ('requested','accepted') and p_status = 'cancelled')
    or (me = b.client_id     and b.status = 'accepted'  and p_status = 'completed' and b.date <= current_date)
  ) then
    raise exception 'invalid status change';
  end if;
  update public.bookings set status = p_status, updated_at = now() where id = p_booking;
end $$;

create function public.add_review(p_booking uuid, p_rating int, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking;
  if not found or b.client_id <> auth.uid() or b.status <> 'completed' then
    raise exception 'only the client of a completed booking can leave a review';
  end if;
  insert into public.reviews (booking_id, specialist_id, client_id, rating, text)
  values (b.id, b.specialist_id, b.client_id, p_rating, left(coalesce(p_text, ''), 2000));
end $$;

create function public.reply_review(p_review uuid, p_text text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.reviews set reply = left(coalesce(p_text, ''), 1000), replied_at = now()
  where id = p_review and specialist_id = auth.uid();
  if not found then raise exception 'not allowed'; end if;
end $$;

revoke execute on function public.create_booking, public.set_booking_status,
                           public.add_review, public.reply_review from public, anon;
grant  execute on function public.create_booking, public.set_booking_status,
                           public.add_review, public.reply_review to authenticated;
