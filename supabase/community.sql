-- =====================================================================
-- Pawly — сообщество владельцев питомцев (вкладка «Лента»)
--
-- Что добавляет этот файл:
--   • публикации (моменты, вопросы, советы, «пропал / нашёлся») с одним фото
--   • комментарии и «лапы» вместо лайков: рядом с числом видно, чьи питомцы дали лапу (кошка, собака…)
--   • вопросы дня: ответ помнит, на какой вопрос он дан
--   • жалобы, блокировка авторов, правила сообщества перед первой публикацией
--   • автоматическое скрытие: 3 жалобы от разных людей → публикация скрыта до решения админа
--   • админ-панель → «Жалобы»: скрыть, оставить, заблокировать автора, вернуть
--   • push автору о новом комментарии (не чаще раза в час на публикацию)
--     и push админу о новой жалобе
--
-- Приватность: читать ленту может любой, но наружу уходит только имя и первая
-- буква фамилии («Анна П.»). Почта, телефон, id автора и его аватар не отдаются.
-- Таблицы закрыты целиком, приложение работает только через функции ниже.
--
-- Запускать в Supabase → SQL Editor ПОСЛЕ всех прежних файлов
-- (нужны admin.sql, partner_push.sql). Безопасно запускать повторно.
-- =====================================================================

-- ---------- таблицы ----------
create table if not exists public.community_members (
  user_id          uuid primary key references public.profiles(id) on delete cascade,
  rules_at         timestamptz,
  banned           boolean not null default false,
  notify_comments  boolean not null default true
);

create table if not exists public.community_posts (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  topic        text not null check (topic in ('moment','question','advice','lost')),
  text         text not null default '' check (char_length(text) <= 2000),
  pet_name     text not null default '' check (char_length(pet_name) <= 60),
  pet_species  text not null default '' check (pet_species in ('','dog','cat','bird','rabbit','fish','reptile','rodent','other')),
  district     text not null default '' check (char_length(district) <= 40),
  has_photo    boolean not null default false,
  solved       boolean not null default false,        -- «пропал»: питомец уже дома; вопрос: ответ найден
  hidden       boolean not null default false,        -- не виден никому, кроме автора
  reviewed     boolean not null default false,        -- админ посмотрел и оставил: жалобы больше не скрывают сами
  created_at   timestamptz not null default now()
);
create index if not exists community_posts_new    on public.community_posts (created_at desc);
create index if not exists community_posts_author on public.community_posts (author_id, created_at desc);

-- фото отдельно, чтобы лента открывалась быстро и догружала картинки по мере прокрутки
create table if not exists public.community_photos (
  post_id  uuid primary key references public.community_posts(id) on delete cascade,
  photo    text not null check (char_length(photo) <= 260000)
);

create table if not exists public.community_comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.community_posts(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 1000),
  hidden      boolean not null default false,
  reviewed    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists community_comments_post   on public.community_comments (post_id, created_at);
create index if not exists community_comments_author on public.community_comments (author_id, created_at desc);

create table if not exists public.community_likes (
  post_id     uuid not null references public.community_posts(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists community_likes_user on public.community_likes (user_id);

create table if not exists public.community_blocks (
  id          uuid primary key default gen_random_uuid(),   -- the app knows a block by this id, never by the person's id
  user_id     uuid not null references public.profiles(id) on delete cascade,
  blocked_id  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create index if not exists community_blocks_blocked on public.community_blocks (blocked_id);

create table if not exists public.community_reports (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid references public.community_posts(id) on delete cascade,
  comment_id   uuid references public.community_comments(id) on delete cascade,
  reporter_id  uuid not null references public.profiles(id) on delete cascade,
  reason       text not null check (reason in ('spam','rude','cruelty','scam','other')),
  open         boolean not null default true,
  created_at   timestamptz not null default now(),
  check ((post_id is null) <> (comment_id is null))
);
create unique index if not exists community_reports_post_once    on public.community_reports (post_id, reporter_id) where post_id is not null;
create unique index if not exists community_reports_comment_once on public.community_reports (comment_id, reporter_id) where comment_id is not null;
create index if not exists community_reports_open on public.community_reports (created_at) where open;

-- добавлено позже: файл можно запустить и поверх прежней версии, публикации останутся на месте
alter table public.community_posts    add column if not exists prompt      text not null default '' check (prompt ~ '^[a-z]{0,20}$');   -- вопрос дня, на который отвечают (ключ перевода)
alter table public.community_posts    add column if not exists photo_ratio real not null default 1.33 check (photo_ratio between 0.4 and 3);   -- ширина / высота: лента не прыгает, пока фото грузится
alter table public.community_comments add column if not exists species     text not null default '' check (species in ('','dog','cat','bird','rabbit','fish','reptile','rodent','other'));   -- вид питомца: мордочка рядом с комментарием
alter table public.community_likes    add column if not exists species     text not null default '' check (species in ('','dog','cat','bird','rabbit','fish','reptile','rodent','other'));

-- прежние версии функций, у которых изменился набор параметров или полей
drop function if exists public.community_feed(text, timestamptz, uuid);
drop function if exists public.community_comments_of(uuid);
drop function if exists public.community_add_post(text, text, text, text, text, text);
drop function if exists public.community_add_comment(uuid, text);
drop function if exists public.community_like(uuid, boolean);

-- no policies and no grants: nobody reads or writes these tables directly
do $$ declare x text; begin
  foreach x in array array['community_members','community_posts','community_photos','community_comments','community_likes','community_blocks','community_reports'] loop
    execute format('alter table public.%I enable row level security', x);
    execute format('revoke all on public.%I from public, anon, authenticated', x);
  end loop;
end $$;

-- ---------- внутренние помощники (снаружи не вызываются) ----------
-- «Анна Петросян» → «Анна П.»; у компаний полное название
create or replace function public.community_name(p_name text, p_role text) returns text
language sql immutable set search_path = public as $$
  select case
    when coalesce(trim(p_name), '') = '' then ''
    when p_role = 'company' then trim(p_name)
    when array_length(w, 1) > 1 then w[1] || ' ' || left(w[2], 1) || '.'
    else w[1] end
  from (select regexp_split_to_array(trim(coalesce(p_name, '')), '\s+') w) x;
$$;

-- грубая брань (рус., англ.): такой текст не публикуется
create or replace function public.community_rude(p_text text) returns boolean
language sql immutable set search_path = public as $$
  select lower(coalesce(p_text, '')) ~ (
    '(^|[^а-яёa-z])(' ||
    'ху[йеёяию]|хуе|пизд|(за|на|вы|у|от|по|про|разъ?|съ?|въ?|объ?|подъ?|долбо)?[её]б(а[нтл]|у[тч]|ё?н|ись|ло|лан)|бля(д|т|$|[^а-яё])|муд[аио][кл]|пид[оа]р|гандон' ||
    '|fuck|motherfuck|cunt|nigg(er|a)|faggot)');
$$;

-- вид питомца из приложения: незнакомое значение не ломает публикацию, а просто не сохраняется
create or replace function public.community_species(p text) returns text
language sql immutable set search_path = public as $$
  select case when p in ('dog','cat','bird','rabbit','fish','reptile','rodent','other') then p else '' end;
$$;

-- кто пишет: вошёл, принял правила, не заблокирован
create or replace function public.community_writer() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.community_members;
begin
  if me is null then raise exception 'auth required'; end if;
  select * into m from public.community_members where user_id = me;
  if m.banned then raise exception 'community banned'; end if;
  if m.rules_at is null then raise exception 'rules required'; end if;
  return me;
end $$;

-- видна ли публикация тому, кто смотрит: не скрыта (или своя) и никто никого не заблокировал
create or replace function public.community_sees(p_author uuid, p_hidden boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_author = auth.uid(), false)
      or (not p_hidden and not exists (select 1 from public.community_blocks b
            where (b.user_id = auth.uid() and b.blocked_id = p_author)
               or (b.user_id = p_author and b.blocked_id = auth.uid())));
$$;

-- ---------- чтение ----------
-- p_topic: all | moment | question | advice | lost | mine;  p_before: created_at последней загруженной;  p_id: одна публикация
-- fans: до трёх разных мордочек тех, кто последним дал лапу (только вид питомца, без имён);  last_comment: последний комментарий, чтобы разговор был виден в ленте
create or replace function public.community_feed(p_topic text default 'all', p_before timestamptz default null, p_id uuid default null)
returns table(id uuid, topic text, body text, pet_name text, pet_species text, district text, has_photo boolean, photo_ratio real, prompt text, solved boolean,
              hidden boolean, created_at timestamptz, author text, author_role text, mine boolean, likes int, liked boolean, fans text[], comments int, last_comment jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.topic, p.text, p.pet_name, p.pet_species, p.district, p.has_photo, p.photo_ratio, p.prompt, p.solved, p.hidden, p.created_at,
         public.community_name(a.name, a.role), case when a.verified then a.role else 'owner' end,
         coalesce(p.author_id = auth.uid(), false),
         (select count(*)::int from public.community_likes l where l.post_id = p.id),
         exists (select 1 from public.community_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         array(select l.species from public.community_likes l where l.post_id = p.id and l.species <> '' group by l.species order by max(l.created_at) desc limit 3),
         (select count(*)::int from public.community_comments c where c.post_id = p.id and public.community_sees(c.author_id, c.hidden)),
         (select jsonb_build_object('author', public.community_name(ca.name, ca.role), 'author_role', case when ca.verified then ca.role else 'owner' end,
                                    'species', c.species, 'body', left(c.text, 160))
          from public.community_comments c join public.profiles ca on ca.id = c.author_id
          where c.post_id = p.id and public.community_sees(c.author_id, c.hidden) order by c.created_at desc limit 1)
  from public.community_posts p join public.profiles a on a.id = p.author_id
  where public.community_sees(p.author_id, p.hidden)
    and (p_id is null or p.id = p_id)
    and (p_id is not null or p_before is null or p.created_at < p_before)
    and (p_id is not null or p_topic = 'all' or p.topic = p_topic or (p_topic = 'mine' and p.author_id = auth.uid()))
  order by p.created_at desc
  limit 15;
$$;

-- сколько чужих публикаций появилось после p_since (кнопка «Новые публикации»); считаем не больше 20
create or replace function public.community_new(p_since timestamptz, p_topic text default 'all') returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select 1 from public.community_posts p
    where p.created_at > p_since and p.author_id is distinct from auth.uid()
      and (p_topic = 'all' or p.topic = p_topic) and public.community_sees(p.author_id, p.hidden)
    limit 20) x;
$$;

create or replace function public.community_photos_of(p_ids uuid[])
returns table(post_id uuid, photo text)
language sql stable security definer set search_path = public as $$
  select f.post_id, f.photo
  from public.community_photos f join public.community_posts p on p.id = f.post_id
  where f.post_id = any (p_ids[1:15]) and public.community_sees(p.author_id, p.hidden);
$$;

create or replace function public.community_comments_of(p_post uuid)
returns table(id uuid, body text, hidden boolean, created_at timestamptz, author text, author_role text, mine boolean, by_author boolean, species text)
language sql stable security definer set search_path = public as $$
  select * from (
    select c.id, c.text, c.hidden, c.created_at, public.community_name(a.name, a.role),
           case when a.verified then a.role else 'owner' end, coalesce(c.author_id = auth.uid(), false), c.author_id = p.author_id, c.species
    from public.community_comments c join public.profiles a on a.id = c.author_id join public.community_posts p on p.id = c.post_id
    where c.post_id = p_post and public.community_sees(p.author_id, p.hidden) and public.community_sees(c.author_id, c.hidden)
    order by c.created_at desc limit 300) x
  order by 4;
$$;

create or replace function public.community_me() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rules',  coalesce((select rules_at is not null from public.community_members where user_id = auth.uid()), false),
    'banned', coalesce((select banned from public.community_members where user_id = auth.uid()), false),
    'notify', coalesce((select notify_comments from public.community_members where user_id = auth.uid()), true),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', public.community_name(p.name, p.role)) order by b.created_at desc)
                         from public.community_blocks b join public.profiles p on p.id = b.blocked_id where b.user_id = auth.uid()), '[]'::jsonb));
$$;

-- ---------- действия ----------
create or replace function public.community_accept_rules() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  insert into public.community_members(user_id, rules_at) values (auth.uid(), now())
  on conflict (user_id) do update set rules_at = coalesce(community_members.rules_at, now());
end $$;

create or replace function public.community_set_notify(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  insert into public.community_members(user_id, notify_comments) values (auth.uid(), coalesce(p_on, true))
  on conflict (user_id) do update set notify_comments = excluded.notify_comments;
end $$;

create or replace function public.community_add_post(p_topic text, p_text text, p_pet_name text default '', p_pet_species text default '',
                                                     p_district text default '', p_photo text default null, p_prompt text default '', p_ratio real default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := public.community_writer(); pid uuid; body text := left(trim(coalesce(p_text, '')), 2000); pic text := nullif(p_photo, '');
begin
  if body = '' and pic is null then raise exception 'empty post'; end if;
  if pic is not null and (char_length(pic) > 260000 or pic !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$') then raise exception 'bad photo'; end if;
  if public.community_rude(body) or public.community_rude(p_pet_name) then raise exception 'rude text'; end if;
  perform pg_advisory_xact_lock(hashtext('community:' || me::text));   -- two quick taps cannot slip past the limit
  if (select count(*) from public.community_posts where author_id = me and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too many posts';
  end if;
  insert into public.community_posts(author_id, topic, text, pet_name, pet_species, district, has_photo, prompt, photo_ratio)
  values (me, p_topic, body, left(trim(coalesce(p_pet_name, '')), 60), public.community_species(p_pet_species),
          left(coalesce(p_district, ''), 40), pic is not null,
          case when p_prompt ~ '^[a-z]{1,20}$' then p_prompt else '' end, least(greatest(coalesce(p_ratio, 1.33), 0.4), 3))
  returning id into pid;
  if pic is not null then insert into public.community_photos(post_id, photo) values (pid, pic); end if;
  return pid;
end $$;

create or replace function public.community_add_comment(p_post uuid, p_text text, p_species text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.community_writer(); p public.community_posts; cid uuid; body text := left(trim(coalesce(p_text, '')), 1000); who text;
begin
  if body = '' then raise exception 'empty post'; end if;
  if public.community_rude(body) then raise exception 'rude text'; end if;
  select * into p from public.community_posts where id = p_post;
  if not found or p.hidden or not public.community_sees(p.author_id, p.hidden) then raise exception 'post gone'; end if;
  perform pg_advisory_xact_lock(hashtext('community:' || me::text));
  if (select count(*) from public.community_comments where author_id = me and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many posts';
  end if;
  insert into public.community_comments(post_id, author_id, text, species) values (p_post, me, body, public.community_species(p_species)) returning id into cid;

  -- push to the post's author: at most one an hour per post, never about their own comment
  if p.author_id <> me and coalesce((select notify_comments from public.community_members where user_id = p.author_id), true) then
    select public.community_name(name, role) into who from public.profiles where id = me;
    insert into public.push_queue(endpoint, key, fire_at, title, body)
    select s.endpoint, 'c|' || p.id || '|' || to_char(now(), 'YYYYMMDDHH24'), now(),
           case s.lang when 'en' then '💬 New comment' when 'hy' then '💬 Նոր մեկնաբանություն' else '💬 Новый комментарий' end,
           left(coalesce(nullif(who, '') || ': ', '') || body, 200)
    from public.push_subscriptions s where s.user_id = p.author_id and s.app = 'owner'
    on conflict do nothing;
    if found then begin perform public.push_kick(); exception when others then null; end; end if;
  end if;
  return cid;
end $$;

create or replace function public.community_like(p_post uuid, p_on boolean, p_species text default '') returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.community_posts;
begin
  if me is null then raise exception 'auth required'; end if;
  if not p_on then delete from public.community_likes where post_id = p_post and user_id = me; return; end if;
  if coalesce((select banned from public.community_members where user_id = me), false) then raise exception 'community banned'; end if;
  select * into p from public.community_posts where id = p_post;
  if not found or not public.community_sees(p.author_id, p.hidden) then raise exception 'post gone'; end if;
  insert into public.community_likes(post_id, user_id, species) values (p_post, me, public.community_species(p_species))
  on conflict (post_id, user_id) do update set species = excluded.species;
end $$;

create or replace function public.community_solve(p_post uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.community_posts set solved = coalesce(p_on, true) where id = p_post and author_id = auth.uid();
  if not found then raise exception 'not allowed'; end if;
end $$;

-- удалить своё: публикацию (с фото, комментариями и лайками) или комментарий
create or replace function public.community_delete(p_post uuid default null, p_comment uuid default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_comment is not null then delete from public.community_comments where id = p_comment and author_id = auth.uid();
  else delete from public.community_posts where id = p_post and author_id = auth.uid(); end if;
  if not found then raise exception 'not allowed'; end if;
end $$;

-- чьё это: автор публикации или комментария, которые видит вызывающий
create or replace function public.community_author(p_post uuid, p_comment uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare a uuid;
begin
  if p_comment is not null then select author_id into a from public.community_comments where id = p_comment and public.community_sees(author_id, hidden);
  else select author_id into a from public.community_posts where id = p_post and public.community_sees(author_id, hidden); end if;
  if a is null then raise exception 'post gone'; end if;
  return a;
end $$;

create or replace function public.community_report(p_post uuid default null, p_comment uuid default null, p_reason text default 'other') returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a uuid; n int; item uuid := coalesce(p_comment, p_post);
begin
  if me is null then raise exception 'auth required'; end if;
  a := public.community_author(p_post, p_comment);
  if a = me then raise exception 'not allowed'; end if;
  if (select count(*) from public.community_reports where reporter_id = me and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'too many posts';
  end if;
  insert into public.community_reports(post_id, comment_id, reporter_id, reason)
  values (case when p_comment is null then p_post end, p_comment, me, p_reason)
  on conflict do nothing;
  if not found then return; end if;   -- this person has already reported it
  select count(*) into n from public.community_reports r where r.open and coalesce(r.comment_id, r.post_id) = item;
  if n >= 3 then   -- three different people: hidden until the admin decides
    if p_comment is not null then update public.community_comments set hidden = true where id = p_comment and not reviewed;
    else update public.community_posts set hidden = true where id = p_post and not reviewed; end if;
  end if;
  insert into public.push_queue(endpoint, key, fire_at, title, body)
  select s.endpoint, 'a|c|' || item, now(), '🚩 Жалоба в сообществе', 'Откройте админ-панель → «Жалобы».'
  from public.push_subscriptions s join public.app_admins x on x.user_id = s.user_id where s.app = 'owner'
  on conflict do nothing;
  if found then begin perform public.push_kick(); exception when others then null; end; end if;
end $$;

create or replace function public.community_block(p_post uuid default null, p_comment uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  a := public.community_author(p_post, p_comment);
  if a = auth.uid() then raise exception 'not allowed'; end if;
  insert into public.community_blocks(user_id, blocked_id) values (auth.uid(), a) on conflict do nothing;
end $$;

create or replace function public.community_unblock(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.community_blocks where id = p_id and user_id = auth.uid();
$$;

-- ---------- админ-панель → «Жалобы» ----------
create or replace function public.admin_community() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return jsonb_build_object(
    'posts',    (select count(*) from public.community_posts),
    'posts_7d', (select count(*) from public.community_posts where created_at > now() - interval '7 days'),
    'comments', (select count(*) from public.community_comments),
    'items', coalesce((select jsonb_agg(to_jsonb(x) order by x.last_at desc) from (
        select coalesce(r.comment_id, r.post_id) as id, case when r.comment_id is null then 'post' else 'comment' end as kind,
               coalesce(c.text, p.text) as body, coalesce(c.hidden, p.hidden) as hidden, coalesce(c.created_at, p.created_at) as created_at,
               coalesce(p.has_photo, false) as has_photo, a.name, u.email::text as email,
               count(*) as reports, max(r.created_at) as last_at, array_agg(distinct r.reason) as reasons
        from public.community_reports r
        left join public.community_posts p on p.id = r.post_id
        left join public.community_comments c on c.id = r.comment_id
        join public.profiles a on a.id = coalesce(c.author_id, p.author_id)
        join auth.users u on u.id = a.id
        where r.open
        group by 1, 2, 3, 4, 5, 6, 7, 8
        order by max(r.created_at) desc limit 100) x), '[]'::jsonb),
    'banned', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', a.name, 'email', u.email))
        from public.community_members m join public.profiles a on a.id = m.user_id join auth.users u on u.id = a.id where m.banned), '[]'::jsonb));
end $$;

create or replace function public.admin_community_photo(p_post uuid) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return (select photo from public.community_photos where post_id = p_post);
end $$;

-- p_action: hide — скрыть; keep — оставить (и вернуть, если скрылось само); ban — скрыть всё от автора и запретить писать
create or replace function public.admin_community_decide(p_kind text, p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid; txt text;
begin
  perform public.admin_guard();
  if p_action not in ('hide','keep','ban') then raise exception 'bad action'; end if;
  if p_kind = 'comment' then
    update public.community_comments set hidden = p_action <> 'keep', reviewed = true where id = p_id returning author_id, left(text, 120) into a, txt;
  else
    update public.community_posts set hidden = p_action <> 'keep', reviewed = true where id = p_id returning author_id, left(text, 120) into a, txt;
  end if;
  if a is null then raise exception 'not found'; end if;
  update public.community_reports set open = false where coalesce(comment_id, post_id) = p_id;
  if p_action = 'ban' then
    insert into public.community_members(user_id, banned) values (a, true) on conflict (user_id) do update set banned = true;
    update public.community_posts set hidden = true where author_id = a;
    update public.community_comments set hidden = true where author_id = a;
    update public.community_reports r set open = false
     where r.post_id in (select id from public.community_posts where author_id = a)
        or r.comment_id in (select id from public.community_comments where author_id = a);
  end if;
  perform public.admin_note('community ' || p_action, jsonb_build_object('email', (select email from auth.users where id = a), 'note', txt));
end $$;

-- снова разрешить писать (скрытые публикации остаются скрытыми)
create or replace function public.admin_community_unban(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  update public.community_members set banned = false where user_id = p_user and banned;
  if not found then raise exception 'not found'; end if;
  perform public.admin_note('community unban', jsonb_build_object('email', (select email from auth.users where id = p_user)));
end $$;

-- ---------- кто что может вызывать ----------
revoke execute on function public.community_name(text, text), public.community_rude(text), public.community_species(text), public.community_writer(),
  public.community_sees(uuid, boolean), public.community_author(uuid, uuid) from public, anon, authenticated;

-- читать ленту можно и без входа
revoke execute on function public.community_feed(text, timestamptz, uuid), public.community_new(timestamptz, text), public.community_photos_of(uuid[]), public.community_comments_of(uuid) from public;
grant  execute on function public.community_feed(text, timestamptz, uuid), public.community_new(timestamptz, text), public.community_photos_of(uuid[]), public.community_comments_of(uuid) to anon, authenticated;

-- всё остальное только после входа; admin_* внутри проверяют админа и код
revoke execute on function public.community_me(), public.community_accept_rules(), public.community_set_notify(boolean),
  public.community_add_post(text, text, text, text, text, text, text, real), public.community_add_comment(uuid, text, text), public.community_like(uuid, boolean, text),
  public.community_solve(uuid, boolean), public.community_delete(uuid, uuid), public.community_report(uuid, uuid, text),
  public.community_block(uuid, uuid), public.community_unblock(uuid), public.admin_community(), public.admin_community_photo(uuid),
  public.admin_community_decide(text, uuid, text), public.admin_community_unban(uuid) from public, anon;
grant execute on function public.community_me(), public.community_accept_rules(), public.community_set_notify(boolean),
  public.community_add_post(text, text, text, text, text, text, text, real), public.community_add_comment(uuid, text, text), public.community_like(uuid, boolean, text),
  public.community_solve(uuid, boolean), public.community_delete(uuid, uuid), public.community_report(uuid, uuid, text),
  public.community_block(uuid, uuid), public.community_unblock(uuid), public.admin_community(), public.admin_community_photo(uuid),
  public.admin_community_decide(text, uuid, text), public.admin_community_unban(uuid) to authenticated;
