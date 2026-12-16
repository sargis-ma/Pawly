-- =====================================================================
-- Pawly Partner — карточка компании: логотип, фото, адрес, телефон, описание.
-- Клиника заполняет их в Pawly Partner (вкладка «Услуги» → «Карточка в Pawly»),
-- хозяева видят их в Pawly → Сервис → компания.
--
-- Что добавляет этот файл:
--   • shops.photo — большое фото (вход, зал, команда), только картинка до ~330 КБ
--   • логотип тоже только картинка
--   • компания может менять фото, логотип, адрес, телефон, описание (название в Partner не меняется)
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов. Безопасно запускать повторно.
-- =====================================================================

-- 1) Большое фото компании
alter table public.shops add column if not exists photo text;
alter table public.shops drop constraint if exists shops_photo_check;
alter table public.shops add constraint shops_photo_check
  check (photo is null or (char_length(photo) <= 450000 and photo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'));
-- (not valid: an old odd logo does not stop this file; new and changed logos are checked)
alter table public.shops drop constraint if exists shops_logo_image;
alter table public.shops add constraint shops_logo_image
  check (logo is null or logo = '' or logo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') not valid;

-- 2) Фото, адрес и часы компания меняет сама (как логотип, телефон и описание).
--    (shops_admin_only.sql когда-то забрал право менять адрес — возвращаем)
grant update (photo, address, hours) on public.shops to authenticated;

-- 3) Карточки компаний для Pawly: та же витрина, теперь с фото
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

-- Название клиники меняете вы:
--   update public.shops set name = 'Новое название' where name = 'Старое название';
