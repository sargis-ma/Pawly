-- =====================================================================
-- Pawly — кто закрывает визит как «состоялся» (пункт 19 проверки)
-- + запись: «сегодня» по ереванскому времени.
-- Клиника/мастер — в любой момент после подтверждения.
-- Клиент — только через 24 часа после времени записи (если клиника забыла),
-- чтобы нельзя было закрыть визит заранее и сразу поставить 1★.
-- Запускать в Supabase → SQL Editor. Безопасно запускать повторно.
-- =====================================================================

create or replace function public.set_booking_status(p_booking uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings; me uuid := auth.uid(); starts timestamptz;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or me is null or (me <> b.client_id and me <> b.specialist_id) then
    raise exception 'not allowed';
  end if;
  starts := (b.date + case when b.time ~ '^\d{1,2}:\d{2}$' then b.time::time else time '00:00' end) at time zone 'Asia/Yerevan';
  if not (
       (me = b.specialist_id and b.status = 'requested' and p_status in ('accepted','declined'))
    or (me = b.specialist_id and b.status = 'accepted'  and p_status in ('completed','cancelled'))
    or (me = b.client_id     and b.status in ('requested','accepted') and p_status = 'cancelled')
    or (me = b.client_id     and b.status = 'accepted'  and p_status = 'completed' and starts + interval '24 hours' <= now())
  ) then
    raise exception 'invalid status change';
  end if;
  update public.bookings set status = p_status, updated_at = now() where id = p_booking;
end $$;
revoke execute on function public.set_booking_status(uuid, text) from public, anon;
grant execute on function public.set_booking_status(uuid, text) to authenticated;

-- запись: дата «сегодня» считается по Еревану (раньше с 0:00 до 4:00 можно было записаться на вчера)
create or replace function public.create_booking(p_service uuid, p_pet_name text, p_pet_species text,
                                                 p_date date, p_time text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.services; bid uuid; me uuid := auth.uid(); wh public.work_hours;
        local_now timestamp := now() at time zone 'Asia/Yerevan';
begin
  if me is null then raise exception 'auth required'; end if;
  if not exists (select 1 from public.profiles where id = me and role = 'owner') then
    raise exception 'clients only';
  end if;
  select * into s from public.services where id = p_service;
  if not found then raise exception 'service not found'; end if;
  if s.specialist_id = me then raise exception 'cannot book yourself'; end if;
  if not public.is_active_provider(s.specialist_id) then raise exception 'provider not available'; end if;
  if p_date < local_now::date then raise exception 'date is in the past'; end if;
  if p_date > local_now::date + 90 then raise exception 'date too far'; end if;
  if coalesce(p_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'bad time'; end if;
  if p_date = local_now::date and p_time <= to_char(local_now, 'HH24:MI') then raise exception 'time passed'; end if;
  -- часы работы и занятое время (если клиника их указала)
  select * into wh from public.work_hours where provider_id = s.specialist_id;
  if found then
    if not (extract(isodow from p_date)::smallint = any(wh.days)) then raise exception 'closed day'; end if;
    if p_time < wh.open_from or p_time >= wh.open_to then raise exception 'closed time'; end if;
    if (select count(*) from public.bookings
        where specialist_id = s.specialist_id and date = p_date and time = p_time
          and status in ('requested','accepted')) >= wh.capacity then
      raise exception 'slot taken';
    end if;
  end if;
  if (select count(*) from public.bookings
      where client_id = me and specialist_id = s.specialist_id and status = 'requested') >= 3 then
    raise exception 'too many open requests';
  end if;
  if (select count(*) from public.bookings
      where client_id = me and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too many bookings today';
  end if;
  insert into public.bookings (client_id, specialist_id, service_id, service_name, price,
                               pet_name, pet_species, date, time, comment)
  values (me, s.specialist_id, s.id, s.name, s.price,
          left(coalesce(p_pet_name, ''), 60), left(coalesce(p_pet_species, ''), 20),
          p_date, p_time, left(coalesce(p_comment, ''), 1000))
  returning id into bid;
  return bid;
end $$;
revoke execute on function public.create_booking(uuid, text, text, date, text, text) from public, anon;
grant  execute on function public.create_booking(uuid, text, text, date, text, text) to authenticated;
