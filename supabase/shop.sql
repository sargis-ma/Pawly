-- =====================================================================
-- Pawly shops — run AFTER schema.sql (Supabase → SQL Editor → paste → Run)
--
--   • anyone        : see listed shops, their active products, ratings and reviews
--   • seller        : one shop per account; manage only their own shop, products and orders
--   • buyer         : place orders (prices, delivery fee and stock are computed HERE,
--                     never trusted from the app); cancel a new order; review a shop
--                     once per delivered order
--   • stock         : decreases when an order is placed, returns when it is cancelled
--   • "verified"    : set only by the project owner
-- =====================================================================

create table public.shops (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null unique references public.profiles(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  about        text not null default '' check (char_length(about) <= 2000),
  logo         text check (logo is null or char_length(logo) <= 600000),
  phone        text not null default '' check (char_length(phone) <= 30),
  districts    text[] not null default '{}',
  delivery_fee integer not null default 0 check (delivery_fee between 0 and 100000),
  free_from    integer check (free_from is null or free_from between 0 and 10000000),
  min_order    integer not null default 0 check (min_order between 0 and 10000000),
  verified     boolean not null default false,
  is_listed    boolean not null default false,
  created_at   timestamptz not null default now()
);

create table public.products (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  category    text not null check (category in ('food','treats','toys','clothes','beds','ammo','bowls','care','health','litter','aqua','carriers')),
  pet         text not null default 'all' check (pet in ('all','dog','cat','bird','rodent','fish','reptile')),
  price       integer not null check (price between 1 and 10000000),
  old_price   integer check (old_price is null or old_price between 1 and 10000000),
  unit        text not null default '' check (char_length(unit) <= 30),
  sizes       text[] not null default '{}',
  stock       integer check (stock is null or stock between 0 and 100000),
  emoji       text not null default '' check (char_length(emoji) <= 8),
  image       text check (image is null or char_length(image) <= 600000),
  description text not null default '' check (char_length(description) <= 3000),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.orders (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.profiles(id) on delete cascade,
  shop_id      uuid not null references public.shops(id) on delete cascade,
  items        jsonb not null,
  subtotal     integer not null,
  delivery_fee integer not null,
  total        integer not null,
  address      text not null check (char_length(address) between 3 and 300),
  phone        text not null check (char_length(phone) between 5 and 30),
  comment      text not null default '' check (char_length(comment) <= 1000),
  payment      text not null check (payment in ('cash','card')),
  status       text not null default 'new' check (status in ('new','confirmed','delivering','delivered','cancelled')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.shop_reviews (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references public.orders(id) on delete cascade,
  shop_id     uuid not null references public.shops(id) on delete cascade,
  client_id   uuid not null references public.profiles(id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  text        text not null default '' check (char_length(text) <= 2000),
  reply       text not null default '' check (char_length(reply) <= 1000),
  created_at  timestamptz not null default now(),
  replied_at  timestamptz
);

create index on public.products (shop_id);
create index on public.orders (client_id);
create index on public.orders (shop_id);
create index on public.shop_reviews (shop_id);

create view public.shop_cards with (security_invoker = on) as
  select s.*, coalesce(round(avg(r.rating), 2), 0)::float as rating, count(r.id)::int as review_count
  from public.shops s left join public.shop_reviews r on r.shop_id = s.id
  group by s.id;

-- ---------- row level security ----------
alter table public.shops        enable row level security;
alter table public.products     enable row level security;
alter table public.orders       enable row level security;
alter table public.shop_reviews enable row level security;

create policy "listed shops are public, owners see their own" on public.shops for select
  using (is_listed or owner_id = auth.uid());
create policy "open my shop" on public.shops for insert with check (owner_id = auth.uid() and not verified);
create policy "edit my shop" on public.shops for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke update on public.shops from anon, authenticated;
grant update (name, about, logo, phone, districts, delivery_fee, free_from, min_order, is_listed) on public.shops to authenticated;

create policy "active products of listed shops are public" on public.products for select using (
  (is_active and exists (select 1 from public.shops s where s.id = shop_id and s.is_listed))
  or exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
create policy "sellers manage own products" on public.products for all
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));

create policy "orders: buyer or seller" on public.orders for select using (
  client_id = auth.uid() or exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
create policy "shop reviews are public" on public.shop_reviews for select using (true);
revoke insert, update, delete on public.orders, public.shop_reviews from anon, authenticated;

-- ---------- actions ----------
create function public.place_order(p_shop uuid, p_items jsonb, p_address text, p_phone text,
                                   p_comment text, p_payment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  sh public.shops; it jsonb; pr public.products; q int;
  lines jsonb := '[]'::jsonb; sub int := 0; fee int; oid uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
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

create function public.set_order_status(p_order uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders; me uuid := auth.uid(); seller boolean; it jsonb;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or me is null then raise exception 'not allowed'; end if;
  seller := exists (select 1 from public.shops where id = o.shop_id and owner_id = me);
  if not (seller or o.client_id = me) then raise exception 'not allowed'; end if;
  if not (
       (seller and o.status = 'new'        and p_status in ('confirmed','cancelled'))
    or (seller and o.status = 'confirmed'  and p_status in ('delivering','cancelled'))
    or (seller and o.status = 'delivering' and p_status = 'delivered')
    or (o.client_id = me and o.status = 'new' and p_status = 'cancelled')
  ) then raise exception 'invalid status change'; end if;
  if p_status = 'cancelled' then      -- put the goods back on the shelf
    for it in select * from jsonb_array_elements(o.items) loop
      update public.products set stock = stock + (it->>'qty')::int
      where id = (it->>'product_id')::uuid and stock is not null;
    end loop;
  end if;
  update public.orders set status = p_status, updated_at = now() where id = p_order;
end $$;

create function public.add_shop_review(p_order uuid, p_rating int, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order;
  if not found or o.client_id <> auth.uid() or o.status <> 'delivered' then
    raise exception 'only the buyer of a delivered order can leave a review';
  end if;
  insert into public.shop_reviews (order_id, shop_id, client_id, rating, text)
  values (o.id, o.shop_id, o.client_id, p_rating, left(coalesce(p_text, ''), 2000));
end $$;

create function public.reply_shop_review(p_review uuid, p_text text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.shop_reviews r set reply = left(coalesce(p_text, ''), 1000), replied_at = now()
  where r.id = p_review and exists (select 1 from public.shops s where s.id = r.shop_id and s.owner_id = auth.uid());
  if not found then raise exception 'not allowed'; end if;
end $$;

revoke execute on function public.place_order, public.set_order_status,
                           public.add_shop_review, public.reply_shop_review from public, anon;
grant  execute on function public.place_order, public.set_order_status,
                           public.add_shop_review, public.reply_shop_review to authenticated;
