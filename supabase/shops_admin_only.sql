-- Pawly: магазины создаёт только владелец приложения (вы) для партнёров-фирм.
-- Запускать в Supabase → SQL Editor ПОСЛЕ shop.sql. Безопасно запускать повторно.

-- 1) Пользователи больше не могут сами открыть магазин
drop policy if exists "open my shop" on public.shops;
revoke insert on public.shops from anon, authenticated;

-- 2) Показывать магазин в каталоге или нет — решаете вы, а не продавец.
--    Продавец по-прежнему редактирует описание, телефон, доставку, свои товары и заказы.
revoke update on public.shops from anon, authenticated;
grant update (name, about, logo, phone, districts, delivery_fee, free_from, min_order)
  on public.shops to authenticated;

-- 3) Создать магазин партнёру (запускаете только вы, из SQL Editor).
--    Партнёр сначала регистрируется в приложении обычным аккаунтом, потом:
--    select public.admin_create_shop('почта@партнёра.am', 'Название магазина');
create or replace function public.admin_create_shop(p_email text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid; sid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'Нет пользователя с почтой %', p_email; end if;
  insert into public.shops (owner_id, name, verified, is_listed)
  values (uid, p_name, true, true) returning id into sid;
  return sid;
end $$;
revoke execute on function public.admin_create_shop(text, text) from public, anon, authenticated;

--    Скрыть магазин из каталога:   update public.shops set is_listed = false where name = 'Название';
--    Вернуть:                      update public.shops set is_listed = true  where name = 'Название';
