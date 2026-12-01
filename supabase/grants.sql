-- =====================================================================
-- Pawly — table access for the app (run AFTER schema.sql and shop.sql)
-- New Supabase projects no longer expose SQL-created tables to the API
-- automatically. These grants open them to the app; the row level security
-- policies from schema.sql / shop.sql still decide WHICH rows each user can
-- see or change, and bookings / orders / reviews are still written only
-- through the checked functions.
-- Safe to run more than once.
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- public catalog: anyone (also signed-out visitors) can read
grant select on public.profiles, public.services, public.reviews, public.specialist_cards,
                public.shops, public.products, public.shop_reviews, public.shop_cards
  to anon, authenticated;

-- private data: only signed-in users (rows are filtered by the policies)
grant select on public.contacts, public.bookings, public.orders to authenticated;

-- what signed-in users may change (again limited by the policies)
grant update (name, avatar, about, districts, is_listed, role) on public.profiles to authenticated;
grant insert, update on public.contacts to authenticated;
grant insert, update, delete on public.services to authenticated;
grant insert on public.shops to authenticated;
grant update (name, about, logo, phone, districts, delivery_fee, free_from, min_order, is_listed) on public.shops to authenticated;
grant insert, update, delete on public.products to authenticated;

-- actions with built-in checks
grant execute on function public.create_booking, public.set_booking_status, public.add_review, public.reply_review,
                          public.place_order, public.set_order_status, public.add_shop_review, public.reply_shop_review
  to authenticated;
