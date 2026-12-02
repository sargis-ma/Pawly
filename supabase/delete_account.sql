-- Pawly: «Удалить аккаунт» (Профиль → «⋯»).
-- Человек может удалить только СВОЙ аккаунт. Вместе с ним удаляются его профиль, телефон,
-- записи, заказы, отзывы и заявки (связи настроены на каскадное удаление).
-- Питомцы, задачи и расходы хранятся на телефоне пользователя и в базе не лежат.
-- Запускать в Supabase → SQL Editor. Безопасно запускать повторно.

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.delete_my_account() from public, anon;
grant  execute on function public.delete_my_account() to authenticated;
