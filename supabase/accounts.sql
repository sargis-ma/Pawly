-- =====================================================================
-- Pawly — three separate account types
--   owner      = client (pet owner): books masters/companies and buys products
--   specialist = private master: offers services, receives bookings
--   company    = shop / vet clinic / grooming salon / pet hotel / training center:
--                offers services AND/OR sells products
-- The type is chosen at sign-up and cannot be changed. Only clients book and buy.
-- Run AFTER schema.sql, shop.sql and grants.sql. Safe to run more than once.
-- =====================================================================

-- 1) account type, fixed at sign-up
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('owner','specialist','company'));
revoke update (role) on public.profiles from authenticated;

-- a company gets its company card right away
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := case when meta->>'role' in ('specialist','company') then meta->>'role' else 'owner' end;
begin
  insert into public.profiles (id, name, role, is_listed)
  values (new.id, left(coalesce(meta->>'name', ''), 60), r, false);
  insert into public.contacts (id, phone)
  values (new.id, left(coalesce(meta->>'phone', ''), 30));
  if r = 'company' then
    insert into public.shops (owner_id, name, phone)
    values (new.id, left(coalesce(nullif(meta->>'name', ''), 'Company'), 60), left(coalesce(meta->>'phone', ''), 30));
  end if;
  return new;
end $$;

-- 2) company card: what it does, address, opening hours
alter table public.shops add column if not exists kinds   text[] not null default '{shop}';
alter table public.shops add column if not exists address text   not null default '';
alter table public.shops add column if not exists hours   text   not null default '';
alter table public.shops drop constraint if exists shops_kinds_check;
alter table public.shops add constraint shops_kinds_check
  check (kinds <@ array['shop','vet','grooming','hotel','training','other']::text[] and cardinality(kinds) between 1 and 6);
alter table public.shops drop constraint if exists shops_address_len;
alter table public.shops add constraint shops_address_len check (char_length(address) <= 200);
alter table public.shops drop constraint if exists shops_hours_len;
alter table public.shops add constraint shops_hours_len check (char_length(hours) <= 200);
grant update (kinds, address, hours) on public.shops to authenticated;

drop policy if exists "open my shop" on public.shops;
drop policy if exists "companies open their card" on public.shops;
create policy "companies open their card" on public.shops for insert with check (
  owner_id = auth.uid() and not verified
  and exists (select 1 from public.profiles where id = auth.uid() and role = 'company'));

-- 3) services: offered by masters and by companies
alter table public.services drop constraint if exists services_category_check;
alter table public.services add constraint services_category_check
  check (category in ('walking','sitting','visits','grooming','training','vet','hotel','other'));
drop policy if exists "specialists manage own services" on public.services;
drop policy if exists "masters and companies manage own services" on public.services;
create policy "masters and companies manage own services" on public.services for all
  using (specialist_id = auth.uid())
  with check (specialist_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role in ('specialist','company')));

-- 4) products: only companies sell
drop policy if exists "sellers manage own products" on public.products;
drop policy if exists "companies manage own products" on public.products;
create policy "companies manage own products" on public.products for all
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.shops s join public.profiles p on p.id = s.owner_id
                      where s.id = shop_id and s.owner_id = auth.uid() and p.role = 'company'));

-- 5) only clients book and buy
create or replace function public.create_booking(p_service uuid, p_pet_name text, p_pet_species text,
                                                 p_date date, p_time text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; bid uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'owner') then
    raise exception 'clients only';
  end if;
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

create or replace function public.place_order(p_shop uuid, p_items jsonb, p_address text, p_phone text,
                                              p_comment text, p_payment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  sh public.shops; it jsonb; pr public.products; q int;
  lines jsonb := '[]'::jsonb; sub int := 0; fee int; oid uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'owner') then
    raise exception 'clients only';
  end if;
  select * into sh from public.shops where id = p_shop and is_listed;
  if not found then raise exception 'shop not available'; end if;
  if sh.owner_id = auth.uid() then raise exception 'cannot order from your own shop'; end if;
  if p_payment not in ('cash','card') then raise exception 'bad payment method'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'empty order';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    if q is null or q not between 1 and 99 then raise exception 'bad quantity'; end if;
    select * into pr from public.products
      where id = (it->>'id')::uuid and shop_id = p_shop and is_active for update;
    if not found then raise exception 'product not available'; end if;
    if pr.stock is not null then
      if pr.stock < q then raise exception 'not enough stock'; end if;
      update public.products set stock = stock - q where id = pr.id;
    end if;
    lines := lines || jsonb_build_object('product_id', pr.id, 'name', pr.name, 'price', pr.price, 'qty', q,
               'size', left(coalesce(it->>'size', ''), 20), 'emoji', pr.emoji, 'unit', pr.unit);
    sub := sub + pr.price * q;
  end loop;
  if sub < sh.min_order then raise exception 'below minimum order'; end if;
  fee := case when sh.free_from is not null and sub >= sh.free_from then 0 else sh.delivery_fee end;
  insert into public.orders (client_id, shop_id, items, subtotal, delivery_fee, total, address, phone, comment, payment)
  values (auth.uid(), p_shop, lines, sub, fee, sub + fee, left(p_address, 300), left(p_phone, 30),
          left(coalesce(p_comment, ''), 1000), p_payment)
  returning id into oid;
  return oid;
end $$;

-- 6) a company's rating counts reviews for orders AND for bookings
drop view if exists public.shop_cards;
create view public.shop_cards with (security_invoker = on) as
  select s.*, coalesce(round(avg(x.rating), 2), 0)::float as rating, count(x.rating)::int as review_count
  from public.shops s
  left join lateral (
    select r.rating from public.shop_reviews r where r.shop_id = s.id
    union all
    select v.rating from public.reviews v where v.specialist_id = s.owner_id
  ) x on true
  group by s.id;
grant select on public.shop_cards to anon, authenticated;
