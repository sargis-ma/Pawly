"""Pawly database security tests.

Runs against a throwaway local copy of the database built by tests/sql/run.sh from the
real supabase/*.sql files. Never touches the live Supabase project.

Each test acts as a real app user would: role anon (signed out) or authenticated with a user id,
exactly how Supabase's API calls the database. A FAILED test is a hole to fix.
"""
import sys, uuid, datetime
import psycopg2

DB = sys.argv[1] if len(sys.argv) > 1 else 'pawly_test'
conn = psycopg2.connect(dbname=DB)
conn.autocommit = True
results = []

def cur():
    return conn.cursor()

CLAIMS = {}   # uid -> jwt claims (e.g. second factor) for the next calls

def as_user(c, uid):
    c.execute("reset role")
    import json as _j
    c.execute("select set_config('request.jwt.claims', %s, false)", (_j.dumps(CLAIMS.get(str(uid), {})),))
    if uid is None:
        c.execute("set role anon; select set_config('request.jwt.claim.sub', '', false)")
    else:
        c.execute("set role authenticated; select set_config('request.jwt.claim.sub', %s, false)", (str(uid),))

def admin(c):
    c.execute("reset role; select set_config('request.jwt.claim.sub', '', false)")

def try_sql(uid, sql, args=()):
    """Run sql as uid. Returns (ok, rows_or_error)."""
    c = cur()
    try:
        as_user(c, uid)
        c.execute(sql, args)
        rows = c.fetchall() if c.description else c.rowcount
        return True, rows
    except Exception as e:
        return False, str(e).split('\n')[0]
    finally:
        admin(c)

def test(name, severity, passed, detail=''):
    results.append((name, severity, passed, detail))

def signup(email, meta=None):
    c = cur(); admin(c)
    import json
    c.execute("insert into auth.users(email, raw_user_meta_data) values (%s, %s) returning id", (email, json.dumps(meta or {})))
    return c.fetchone()[0]

def q(sql, args=()):
    c = cur(); admin(c); c.execute(sql, args)
    return c.fetchall() if c.description else None

today = datetime.date.today()
tomorrow = today + datetime.timedelta(days=1)
yesterday = today - datetime.timedelta(days=1)

# ---------- people ----------
owner_a = signup('a@test.am', {'name': 'Anna', 'phone': '+37491000001'})
owner_b = signup('b@test.am', {'name': 'Boris', 'phone': '+37491000002'})
clinic = signup('clinic@test.am', {'name': 'Vet'})
clinic2 = signup('clinic2@test.am', {'name': 'Vet2'})
q("select public.admin_make_partner('clinic@test.am', 'Клиника 1', array['vet'])")
q("select public.admin_make_partner('clinic2@test.am', 'Клиника 2', array['grooming'])")

# 1. sign-up cannot pick a business role
sneaky = signup('sneaky@test.am', {'name': 'X', 'role': 'company'})
role = q("select role from profiles where id=%s", (sneaky,))[0][0]
test('Регистрация с role=company через API даёт обычного хозяина', 'critical', role == 'owner', f'role={role}')
shop_cnt = q("select count(*) from shops where owner_id=%s", (sneaky,))[0][0]
test('Регистрация с role=company не создаёт карточку компании', 'critical', shop_cnt == 0, f'shops={shop_cnt}')

# 2. what a signed-out visitor sees
for t in ['contacts', 'bookings', 'orders', 'master_applications', 'push_subscriptions', 'push_queue', 'push_sent', 'push_config']:
    ok, r = try_sql(None, f"select * from public.{t} limit 1")
    test(f'Аноним не читает таблицу {t}', 'critical', not ok, r if ok else '')
ok, r = try_sql(None, "select name from public.profiles where role='owner'")
test('Аноним НЕ видит имена всех хозяев (только мастеров/компаний)', 'high', ok and len(r) == 0,
     f'видно хозяев: {len(r) if ok else r}')

# 3. admin functions are closed to everyone but the project owner
for fn, args in [('admin_make_partner', "('a@test.am','X',array['vet'])"), ('admin_make_master', "('a@test.am')"),
                 ('admin_create_shop', "('a@test.am','X')"), ('push_due', "()"), ('push_cleanup', "()"), ('push_kick', "()")]:
    for who, uid in [('аноним', None), ('пользователь', owner_a)]:
        ok, r = try_sql(uid, f"select public.{fn}{args}")
        test(f'{who} не может вызвать {fn}', 'critical', not ok, '' if not ok else 'ВЫЗВАЛОСЬ')
ok, r = try_sql(owner_a, "select secret from public.push_config")
test('Пользователь не видит секрет send-reminders', 'critical', not ok, '' if not ok else 'ВИДНО')
sec = q("select secret from push_config")[0][0]
test('Секрет send-reminders длинный и случайный', 'high', len(sec) >= 48, f'длина {len(sec)}')
job = q("select count(*) from cron.job where jobname='pawly-push'")[0][0]
test('Расписание push вызывает функцию с секретом', 'high', job == 1, f'jobs={job}')
role_a = q("select role from profiles where id=%s", (owner_a,))[0][0]
test('После всех попыток хозяин остался хозяином', 'critical', role_a == 'owner', role_a)

# 4. nobody edits protected columns
for col, val in [('role', "'company'"), ('verified', 'true')]:
    ok, r = try_sql(owner_a, f"update public.profiles set {col}={val} where id=%s", (owner_a,))
    test(f'Пользователь не может поставить себе {col}', 'critical', not ok, '' if not ok else f'обновлено строк: {r}')
for col, val in [('verified', 'true'), ('is_listed', 'false'), ('owner_id', f"'{owner_a}'")]:
    ok, r = try_sql(clinic, f"update public.shops set {col}={val} where owner_id=%s", (clinic,))
    test(f'Клиника не может менять shops.{col}', 'high', not ok, '' if not ok else f'обновлено строк: {r}')

# 5. booking flow
svc = q("insert into services(specialist_id, category, name, price, duration) values (%s,'vet','Осмотр',8000,30) returning id", (clinic,))[0][0]
ok, r = try_sql(owner_a, "select public.create_booking(%s,'Рекс','dog',%s,'10:00','')", (svc, tomorrow))
test('Хозяин записывается в клинику', 'critical', ok, '' if ok else r)
bk = r[0][0] if ok else None

ok, r = try_sql(owner_b, "select id from public.bookings where id=%s", (bk,))
test('Чужой хозяин не видит запись', 'critical', ok and len(r) == 0, str(r))
ok, r = try_sql(clinic2, "select id from public.bookings where id=%s", (bk,))
test('Другая клиника не видит запись', 'critical', ok and len(r) == 0, str(r))
ok, r = try_sql(clinic, "select id from public.bookings where id=%s", (bk,))
test('Клиника видит запись к себе', 'critical', ok and len(r) == 1, str(r))
ok, r = try_sql(clinic, "select phone from public.contacts where id=%s", (owner_a,))
test('Клиника видит телефон хозяина по записи', 'high', ok and len(r) == 1, str(r))
ok, r = try_sql(clinic2, "select phone from public.contacts where id=%s", (owner_a,))
test('Другая клиника НЕ видит телефон хозяина', 'critical', ok and len(r) == 0, str(r))
ok, r = try_sql(owner_b, "select phone from public.contacts where id=%s", (owner_a,))
test('Другой хозяин НЕ видит телефон', 'critical', ok and len(r) == 0, str(r))

ok, r = try_sql(clinic, "select name from public.profiles where id=%s", (owner_a,))
test('Клиника видит имя своего клиента', 'high', ok and len(r) == 1, str(r))
ok, r = try_sql(owner_b, "select name from public.profiles where id=%s", (owner_a,))
test('Другой хозяин НЕ видит имя хозяина', 'high', ok and len(r) == 0, str(r))
ok, r = try_sql(None, "select name from public.profiles where id=%s", (clinic,))
test('Клиника видна в каталоге всем', 'high', ok and len(r) == 1, str(r))
ok, r = try_sql(owner_a, "select public.partner_answer(%s,'accepted','')", (bk,))
test('Хозяин не может сам подтвердить свою запись', 'critical', not ok)
ok, r = try_sql(clinic2, "select public.partner_answer(%s,'declined','ха')", (bk,))
test('Чужая клиника не может отказать в записи', 'critical', not ok)
ok, r = try_sql(clinic, "select public.partner_reschedule(%s,%s,'11:00','')", (bk, yesterday))
test('Перенос в прошлое запрещён', 'medium', not ok)
ok, r = try_sql(clinic, "select public.partner_answer(%s,'accepted','Ждём')", (bk,))
test('Клиника подтверждает запись', 'critical', ok, '' if ok else r)
n = q("select count(*) from push_queue where key like %s", (f's|{bk}|%',))[0][0]
test('Подтверждение кладёт push хозяину в очередь (если он подписан)', 'info', True, f'в очереди: {n} (хозяин не подписан — 0 ожидаемо)')

ok, r = try_sql(owner_a, "select public.create_booking(%s,'Рекс','dog',%s,'10:00','')", (svc, yesterday))
test('Запись на прошедшую дату запрещена', 'medium', not ok)
ok, r = try_sql(clinic2, "select public.create_booking(%s,'Рекс','dog',%s,'10:00','')", (svc, tomorrow))
test('Компания не может записываться как клиент', 'medium', not ok)

# 6. abuse
ok, r = try_sql(owner_a, "select public.create_booking(%s,'x','dog',%s,'99:99','')", (svc, tomorrow))
test('Время записи проверяется (99:99 не принимается)', 'medium', not ok, 'принято 99:99' if ok else '')
cnt = 0
for i in range(30):
    ok, r = try_sql(owner_b, "select public.create_booking(%s,'spam','dog',%s,'12:00','')", (svc, tomorrow))
    cnt += ok
test('Есть лимит на число записей от одного человека (спам клинике)', 'high', cnt < 30, f'создано {cnt} записей подряд')
ok, r = try_sql(owner_a, "select public.create_booking(%s,'x','dog',%s,'10:00','')", (svc, today + datetime.timedelta(days=3000)))
test('Нельзя записаться на дату через 8 лет', 'low', not ok)

# 7. services of someone who is no longer a partner
demoted = signup('old@test.am', {'name': 'Old master'})
q("select public.admin_make_master('old@test.am')")
old_svc = q("insert into services(specialist_id, category, name) values (%s,'walking','Прогулка') returning id", (demoted,))[0][0]
q("update profiles set role='owner', verified=false, is_listed=false where id=%s", (demoted,))  # how SQL comments say to remove a master
ok, r = try_sql(owner_a, "select public.create_booking(%s,'Рекс','dog',%s,'10:00','')", (old_svc, tomorrow))
test('Нельзя записаться к бывшему мастеру (роль снята)', 'high', not ok, 'запись создана' if ok else '')
ok, r = try_sql(None, "select count(*) from public.services where specialist_id=%s", (demoted,))
test('Услуги бывшего мастера не видны в каталоге', 'medium', ok and r[0][0] == 0, f'видно: {r}')

# 8. reviews
ok, r = try_sql(owner_a, "select public.add_review(%s,5,'')", (bk,))
test('Нельзя оставить отзыв до визита', 'high', not ok)
q("update bookings set date=%s where id=%s", (today, bk))
ok, r = try_sql(owner_a, "select public.set_booking_status(%s,'completed')", (bk,))
test('Хозяин не закрывает визит сам раньше чем через сутки', 'low', not ok,
     'хозяин может сам закрыть визит и сразу поставить отзыв' if ok else '')
q("update bookings set date=current_date - 2 where id=%s", (bk,))
ok, r = try_sql(owner_a, "select public.set_booking_status(%s,'completed')", (bk,))
test('Через сутки хозяин может закрыть визит сам (клиника забыла)', 'medium', ok, '' if ok else r)
ok, r = try_sql(owner_a, "select public.add_review(%s,1,'плохо')", (bk,))
test('Отзыв после визита работает', 'high', ok, '' if ok else r)
ok, r = try_sql(owner_a, "select public.add_review(%s,5,'ещё')", (bk,))
test('Второй отзыв на тот же визит запрещён', 'high', not ok)

# 9. push endpoints (anyone who knows a phone's push address)
q("insert into push_subscriptions(endpoint,p256dh,auth,user_id) values ('https://push.example/a','k','a',%s)", (owner_a,))
ITEMS = '[{"key":"r|x","fire_at":"2030-01-01T00:00:00Z","title":"Банк","body":"перейдите по ссылке"}]'
ok, r = try_sql(None, "select public.push_sync('https://push.example/a', %s::jsonb, 'guess')", (ITEMS,))
test('Аноним не может слать свои push на чужой телефон (push_sync)', 'medium', not ok,
     'принято — нужен только адрес подписки' if ok else '')
ok, r = try_sql(owner_b, "select public.push_subscribe('https://push.example/a','k2','a2','Asia/Yerevan','ru')")
owner_of_ep = q("select user_id from push_subscriptions where endpoint='https://push.example/a'")
test('Чужой пользователь не может «перехватить» подписку телефона', 'medium',
     owner_of_ep and owner_of_ep[0][0] == owner_a, 'подписка переписана на другого пользователя' if owner_of_ep and owner_of_ep[0][0] != owner_a else '')
ok, r = try_sql(None, "select public.push_sync('https://push.example/a', %s::jsonb, 'a')", (ITEMS,))
test('Свой телефон (с верным ключом) синхронизирует напоминания', 'high', ok, '' if ok else r)
ok, r = try_sql(None, "select public.push_unsubscribe('https://push.example/a', 'guess')")
left_ = q("select count(*) from push_subscriptions where endpoint='https://push.example/a'")[0][0]
test('Аноним не может отписать чужой телефон', 'low', left_ == 1, 'удалено' if left_ == 0 else '')

# 9b. cloud copy of pet data (cloud_data.sql)
carl = signup('carl@test.am', {'name': 'Carl'})
ok, r = try_sql(owner_a, "insert into public.user_data(user_id, data) values (%s, '{\"pets\":[{\"name\":\"Рекс\"}]}') returning rev", (owner_a,))
test('Хозяин сохраняет копию своих данных', 'critical', ok and r[0][0] == 1, str(r))
ok, r = try_sql(carl, "select data from public.user_data where user_id=%s", (owner_a,))
test('Чужой НЕ видит данные о питомцах', 'critical', ok and len(r) == 0, str(r))
ok, r = try_sql(None, "select data from public.user_data")
test('Аноним НЕ видит данные о питомцах', 'critical', not ok or len(r) == 0, str(r))
ok, r = try_sql(carl, "update public.user_data set data='{}', rev=rev+1 where user_id=%s", (owner_a,))
test('Чужой НЕ может перезаписать данные о питомцах', 'critical', not ok or r == 0, f'обновлено: {r}')
ok, r = try_sql(carl, "insert into public.user_data(user_id, data) values (%s, '{}')", (owner_a,))
test('Чужой НЕ может создать данные от чужого имени', 'critical', not ok)
ok, r = try_sql(owner_a, "update public.user_data set data='{}', rev=1 where user_id=%s", (owner_a,))
test('Старая версия не затирает новую (номер версии)', 'high', not ok)
ok, r = try_sql(owner_a, "update public.user_data set data='{\"pets\":[]}', rev=2 where user_id=%s returning rev", (owner_a,))
test('Новая версия сохраняется', 'high', ok and r and r[0][0] == 2, str(r))
ok, r = try_sql(owner_a, "insert into public.pet_photos(user_id, pet_id, photo) values (%s, 'rex', 'data:image/jpeg;base64,AAA')", (owner_a,))
test('Фото питомца сохраняется', 'high', ok, '' if ok else r)
ok, r = try_sql(carl, "select photo from public.pet_photos where user_id=%s", (owner_a,))
test('Чужой НЕ видит фото питомцев', 'critical', ok and len(r) == 0, str(r))
ok, r = try_sql(owner_a, "insert into public.pet_photos(user_id, pet_id, photo) values (%s, 'x', '<script>')", (owner_a,))
test('В «фото» можно положить только картинку', 'medium', not ok)
cnt = 0
for i in range(45):
    ok, r = try_sql(carl, "insert into public.pet_photos(user_id, pet_id, photo) values (%s, %s, 'data:image/jpeg;base64,A')", (carl, f'p{i}'))
    cnt += ok
test('Не больше 40 фото на аккаунт', 'medium', cnt == 40, f'сохранено {cnt}')

# 9c. work hours and busy slots (work_hours.sql)
clinic3 = signup('clinic3@test.am', {'name': 'Vet3'})
q("select public.admin_make_partner('clinic3@test.am', 'Клиника 3', array['vet'])")
svc3 = q("insert into services(specialist_id, category, name) values (%s,'vet','Приём') returning id", (clinic3,))[0][0]
ok, r = try_sql(clinic3, "insert into public.work_hours(provider_id, days, open_from, open_to, slot_minutes, capacity) values (%s, '{1,2,3,4,5}', '09:00', '18:00', 30, 1)", (clinic3,))
test('Клиника задаёт свои часы работы', 'high', ok, '' if ok else r)
ok, r = try_sql(clinic2, "update public.work_hours set open_to='10:00' where provider_id=%s", (clinic3,))
test('Чужая клиника не меняет чужие часы', 'high', not ok or r == 0, f'обновлено: {r}')
ok, r = try_sql(carl, "insert into public.work_hours(provider_id) values (%s)", (carl,))
test('Обычный хозяин не может завести часы работы', 'medium', not ok)
ok, r = try_sql(None, "select open_from, open_to from public.work_hours where provider_id=%s", (clinic3,))
test('Часы работы видны всем', 'medium', ok and len(r) == 1, str(r))
d0 = today + datetime.timedelta(days=7)
monday = d0 + datetime.timedelta(days=(7 - d0.weekday()) % 7)
sunday = monday + datetime.timedelta(days=6)
ok, r = try_sql(carl, "select public.create_booking(%s,'Рекс','dog',%s,'10:00','')", (svc3, sunday))
test('Нельзя записаться в выходной клиники', 'high', not ok and 'closed day' in str(r), str(r))
ok, r = try_sql(carl, "select public.create_booking(%s,'Рекс','dog',%s,'20:00','')", (svc3, monday))
test('Нельзя записаться вне часов работы', 'high', not ok and 'closed time' in str(r), str(r))
ok, r = try_sql(carl, "select public.create_booking(%s,'Рекс','dog',%s,'10:00','')", (svc3, monday))
test('Запись в часы работы проходит', 'critical', ok, '' if ok else r)
ok, r = try_sql(owner_a, "select public.create_booking(%s,'Мурка','cat',%s,'10:00','')", (svc3, monday))
test('Занятое время второй раз не занять (1 место)', 'high', not ok and 'slot taken' in str(r), str(r))
ok, r = try_sql(None, "select slot, n from public.busy_slots(%s, %s)", (clinic3, monday))
test('Занятое время видно без личных данных', 'medium', ok and r == [('10:00', 1)], str(r))
q("update work_hours set capacity=2 where provider_id=%s", (clinic3,))
ok, r = try_sql(owner_a, "select public.create_booking(%s,'Мурка','cat',%s,'10:00','')", (svc3, monday))
test('Если мест 2, второй клиент на то же время проходит', 'medium', ok, '' if ok else r)
yerevan_today = q("select (now() at time zone 'Asia/Yerevan')::date")[0][0]
ok, r = try_sql(carl, "select public.create_booking(%s,'Рекс','dog',%s,'00:01','')", (svc, yerevan_today))
test('Нельзя записаться на уже прошедшее время сегодня', 'medium', not ok and 'time passed' in str(r), str(r))

# 10. account deletion
bk2 = q("insert into bookings(client_id,specialist_id,service_id,service_name,date,time,status) values (%s,%s,%s,'Осмотр',%s,'10:00','completed') returning id", (owner_b, clinic, svc, yesterday))[0][0]
q("insert into user_data(user_id, data) values (%s, '{}')", (owner_b,))
ok, r = try_sql(owner_b, "select public.delete_my_account()")
test('Пользователь может удалить свой аккаунт', 'high', ok, '' if ok else r)
left_ = q("select count(*) from bookings where id=%s", (bk2,))[0][0]
gone = q("select count(*) from user_data where user_id=%s", (owner_b,))[0][0]
test('После удаления клиента у клиники остаётся история визитов', 'low', left_ == 1, 'визит пропал у клиники' if left_ == 0 else '')
test('Удаление аккаунта стирает копию данных о питомцах', 'high', gone == 0, f'осталось {gone}')
ok, r = try_sql(None, "select public.delete_my_account()")
test('Аноним не может вызвать удаление аккаунта', 'critical', not ok)

# 11. storage abuse
ok, r = try_sql(owner_a, "update public.profiles set avatar=%s where id=%s", ('x' * 590000, owner_a))
test('Аватар в базе ограничен разумным размером (<100 КБ)', 'low', not ok, 'принят аватар 590 КБ — 1000 таких забьют бесплатную базу' if ok else '')


# 12. admin panel (supabase/admin.sql)
boss = signup('boss@test.am', {'name': 'Boss'})
q("insert into app_admins(user_id) values (%s)", (boss,))
import time as _t
ok, r = try_sql(boss, "select * from public.admin_stats()")
test('Админ без второго фактора (кода) ничего не видит', 'critical', not ok and 'mfa required' in str(r), str(r))
CLAIMS[str(boss)] = {'aal': 'aal2', 'amr': [{'method': 'totp', 'timestamp': int(_t.time()) - 13 * 3600}]}
ok, r = try_sql(boss, "select * from public.admin_stats()")
test('Код, введённый больше 12 часов назад, не подходит', 'high', not ok and 'mfa required' in str(r), str(r))
CLAIMS[str(boss)] = {'aal': 'aal1', 'amr': [{'method': 'password', 'timestamp': int(_t.time())}]}
ok, r = try_sql(boss, "select * from public.admin_stats()")
test('Только пароль (без кода) — админка закрыта', 'critical', not ok and 'mfa required' in str(r), str(r))
CLAIMS[str(owner_a)] = {'aal': 'aal2', 'amr': [{'method': 'totp', 'timestamp': int(_t.time())}]}
ok, r = try_sql(owner_a, "select * from public.admin_stats()")
test('Обычный пользователь с кодом всё равно не админ', 'critical', not ok and 'not admin' in str(r), str(r))
CLAIMS[str(boss)] = {'aal': 'aal2', 'amr': [{'method': 'password', 'timestamp': int(_t.time())}, {'method': 'totp', 'timestamp': int(_t.time())}]}
for fn in ["admin_stats()", "admin_applications('all')", "admin_partners()", "admin_masters()", "admin_users('')"]:
    ok, r = try_sql(owner_a, f"select * from public.{fn}")
    test(f'Обычный пользователь не видит {fn}', 'critical', not ok and 'not admin' in str(r), str(r))
    ok, r = try_sql(None, f"select * from public.{fn}")
    test(f'Аноним не видит {fn}', 'critical', not ok, str(r))
    ok, r = try_sql(boss, f"select * from public.{fn}")
    test(f'Админ видит {fn}', 'critical', ok, '' if ok else r)
ok, r = try_sql(owner_a, "select public.is_admin()")
test('is_admin() = false для обычного', 'high', ok and r == [(False,)], str(r))
ok, r = try_sql(boss, "select public.is_admin()")
test('is_admin() = true для админа', 'high', ok and r == [(True,)], str(r))
ok, r = try_sql(owner_a, "select * from public.app_admins")
test('Список админов не читается через API', 'critical', not ok, str(r))
ok, r = try_sql(owner_a, "insert into public.app_admins(user_id) values (%s)", (owner_a,))
test('Нельзя сделать себя админом', 'critical', not ok, str(r))

# application → push to admin → approve
q("insert into push_subscriptions(endpoint,p256dh,auth,user_id) values ('https://push.test/boss','k','a',%s)", (boss,))
q("insert into push_subscriptions(endpoint,p256dh,auth,user_id) values ('https://push.test/dana','k','a',null)")
dana = signup('dana@test.am', {'name': 'Dana'})
q("update push_subscriptions set user_id=%s where endpoint='https://push.test/dana'", (dana,))
ok, r = try_sql(dana, "insert into public.master_applications(user_id,services,districts,experience,phone) values (%s,'{walking}','{Центр}','5 лет','+37499000000')", (dana,))
test('Хозяин подаёт заявку мастера', 'high', ok, '' if ok else r)
n = q("select count(*) from push_queue where endpoint='https://push.test/boss' and key like 'a|%%'")[0][0]
test('Админу приходит push о новой заявке', 'high', n == 1, f'push в очереди: {n}')
app_id = q("select id from master_applications where user_id=%s and status='pending'", (dana,))[0][0]
ok, r = try_sql(dana, "select public.admin_answer_application(%s, true, '')", (app_id,))
test('Сам себя одобрить нельзя', 'critical', not ok and 'not admin' in str(r), str(r))
ok, r = try_sql(boss, "select email, name, phone from public.admin_applications('pending') where user_id=%s", (dana,))
test('Админ видит заявку с почтой и телефоном', 'high', ok and r == [('dana@test.am', 'Dana', '+37499000000')], str(r))
ok, r = try_sql(boss, "select public.admin_answer_application(%s, true, '')", (app_id,))
test('Админ одобряет заявку', 'critical', ok, '' if ok else r)
role = q("select role, verified, is_listed from profiles where id=%s", (dana,))[0]
test('После одобрения — проверенный мастер в каталоге', 'high', role == ('specialist', True, True), str(role))
n = q("select count(*) from push_queue where endpoint='https://push.test/dana' and key like 'm|%%'")[0][0]
test('Мастеру приходит push об одобрении', 'medium', n == 1, f'push: {n}')
ok, r = try_sql(boss, "select public.admin_answer_application(%s, false, 'x')", (app_id,))
test('Уже решённую заявку второй раз не изменить', 'medium', not ok and 'state' in str(r), str(r))
ok, r = try_sql(boss, "select public.admin_remove_master(%s)", (dana,))
test('Админ может снять роль мастера', 'medium', ok and q("select role from profiles where id=%s", (dana,))[0][0] == 'owner', str(r))
ok, r = try_sql(dana, "insert into public.master_applications(user_id,services,districts,experience,phone) values (%s,'{walking}','{Центр}','ещё раз','')", (dana,))
app2 = q("select id from master_applications where user_id=%s and status='pending'", (dana,))[0][0]
ok, r = try_sql(boss, "select public.admin_answer_application(%s, false, 'Мало опыта')", (app2,))
st = q("select status, admin_note from master_applications where id=%s", (app2,))[0]
test('Админ отклоняет заявку с причиной', 'high', ok and st == ('rejected', 'Мало опыта'), str(r) + str(st))

ok, r = try_sql(boss, "select is_admin from public.admin_users('boss@')")
test('В «Люди» админ помечен как админ', 'low', ok and r == [(True,)], str(r))
ok, r = try_sql(boss, "select (public.admin_stats()->>'users')::int")
total = q("select count(*) from profiles")[0][0]
test('Админы не входят в число пользователей', 'low', ok and r[0][0] == total - 1, f'{r} из {total}')

# partners
eva = signup('eva-clinic@test.am', {'name': 'Eva'})
ok, r = try_sql(owner_a, "select public.admin_add_partner('eva-clinic@test.am','Eva Vet',array['vet'])")
test('Обычный пользователь не может сделать партнёра', 'critical', not ok and 'not admin' in str(r), str(r))
ok, r = try_sql(boss, "select public.admin_add_partner('nobody@test.am','X',array['vet'])")
test('Партнёр по несуществующей почте — понятная ошибка', 'low', not ok and 'no user' in str(r), str(r))
ok, r = try_sql(boss, "select public.admin_add_partner('eva-clinic@test.am','Eva Vet',array['bad'])")
test('Неверный вид партнёра не проходит', 'low', not ok and 'kinds' in str(r), str(r))
ok, r = try_sql(boss, "select public.admin_add_partner('EVA-clinic@test.am','Eva Vet',array['vet','grooming'])")
test('Админ добавляет клинику-партнёра', 'critical', ok, '' if ok else r)
sid = r[0][0] if ok else None
ok, r = try_sql(boss, "select name, kinds, email, is_listed from public.admin_partners() where shop_id=%s", (sid,))
test('Новый партнёр в списке и в каталоге', 'high', ok and r == [('Eva Vet', ['vet', 'grooming'], 'eva-clinic@test.am', True)], str(r))
ok, r = try_sql(boss, "select public.admin_partner_listed(%s, false)", (sid,))
test('Админ скрывает партнёра из каталога', 'medium', ok and q("select is_listed from shops where id=%s", (sid,))[0][0] is False, str(r))
ok, r = try_sql(eva, "select public.admin_partner_listed(%s, true)", (sid,))
test('Партнёр сам себя не вернёт через админ-функцию', 'high', not ok, str(r))
ok, r = try_sql(boss, "select action from public.admin_journal()")
acts = [x[0] for x in r] if ok else []
test('Журнал записывает действия админа', 'medium', ok and {'approve master', 'reject master', 'add partner', 'hide partner', 'remove master'} <= set(acts), str(r))
ok, r = try_sql(owner_a, "select * from public.admin_log")
test('Журнал не читается и не правится через API', 'high', not ok, str(r))
ok, r = try_sql(boss, "delete from public.admin_log")
test('Даже админ не может стереть журнал через API', 'medium', not ok, str(r))
ok, r = try_sql(boss, "select public.admin_stats()->>'partners', public.admin_stats()->>'apps_total'")
test('Статистика считает партнёров и заявки', 'medium', ok and int(r[0][0]) >= 1 and int(r[0][1]) >= 2, str(r))


# ---------- Pawly Partner: push to the clinic about new bookings (partner_push.sql) ----------
owner_p = signup('p@test.am', {'name': 'Pavel', 'phone': '+37491000009'})
ok, r = try_sql(clinic, "select public.push_subscribe('https://push.test/clinic','k','ca','Asia/Yerevan','hy','partner')")
test('Клиника подписывает Pawly Partner на push', 'high', ok, '' if ok else r)
ok, r = try_sql(owner_a, "select public.push_subscribe('https://push.test/fake-partner','k','fa','Asia/Yerevan','ru','partner')")
test('Обычный хозяин не может подписаться как Pawly Partner', 'high', not ok, str(r))
ok, r = try_sql(clinic2, "select public.push_subscribe('https://push.test/clinic2','k','c2','Asia/Yerevan','en','partner')")
ok, r = try_sql(owner_p, "select public.push_subscribe('https://push.test/owner-b','k','ob','Asia/Yerevan','ru')")
test('Pawly (хозяин) подписывается как раньше, 5 значений', 'critical', ok and q("select app from push_subscriptions where endpoint='https://push.test/owner-b'")[0][0] == 'owner', str(r))
ok, r = try_sql(owner_p, "select public.create_booking(%s,'Мурка','cat',%s,'12:30','')", (svc, tomorrow))
bk2 = r[0][0] if ok else None
rows = q("select title, body from push_queue where endpoint='https://push.test/clinic' and key=%s", (f'p|{bk2}|new',))
test('Новая запись → push клинике на её языке', 'high', len(rows) == 1 and 'Նոր գրանցում' in rows[0][0] and 'Мурка' in rows[0][1] and '12:30' in rows[0][1], str(rows))
n = q("select count(*) from push_queue where endpoint='https://push.test/clinic2' and key like %s", (f'p|{bk2}|%',))[0][0]
test('Другая клиника не получает push о чужой записи', 'critical', n == 0, f'push: {n}')
ok, r = try_sql(clinic, "select public.partner_answer(%s,'accepted','')", (bk2,))
n_owner = q("select count(*) from push_queue where endpoint='https://push.test/owner-b' and key like %s", (f's|{bk2}|accepted%',))[0][0]
n_cl = q("select count(*) from push_queue where endpoint='https://push.test/clinic' and key like %s", (f's|{bk2}|%',))[0][0]
test('Ответ клиники → push хозяину, не в Pawly Partner', 'high', ok and n_owner == 1 and n_cl == 0, f'owner={n_owner} partner={n_cl} {r}')
ok, r = try_sql(owner_p, "select public.set_booking_status(%s,'cancelled')", (bk2,))
rows = q("select title from push_queue where endpoint='https://push.test/clinic' and key=%s", (f'p|{bk2}|cancel',))
test('Хозяин отменил запись → push клинике', 'high', ok and len(rows) == 1, f'{r} {rows}')
q("update push_subscriptions set user_id=%s where endpoint='https://push.test/owner-b'", (clinic,))
q("insert into bookings(client_id, specialist_id, service_name, date, time, status) values (%s,%s,'X', (now() at time zone 'Asia/Yerevan' + interval '50 minutes')::date, to_char(now() at time zone 'Asia/Yerevan' + interval '50 minutes','HH24:MI'), 'accepted')", (clinic, clinic2))
eps = [x[0] for x in q("select endpoint from public.push_due() where key like 'b|%%'")]
test('Напоминание «через час» не уходит в Pawly Partner', 'medium', 'https://push.test/clinic' not in eps and 'https://push.test/owner-b' in eps, str(eps))

# ---------- push to owners in Armenian (owner_push_hy.sql) ----------
owner_h = signup('h@test.am', {'name': 'Hayk', 'phone': '+37491000010'})
ok, r = try_sql(owner_h, "select public.push_subscribe('https://push.test/owner-h','k','oh','Asia/Yerevan','hy')")
test('Хозяин подписывается с армянским языком', 'medium', ok and q("select lang from push_subscriptions where endpoint='https://push.test/owner-h'")[0][0] == 'hy', str(r))
ok, r = try_sql(owner_h, "select public.create_booking(%s,'Չալո','dog',%s,'15:00','')", (svc, tomorrow))
bk3 = r[0][0] if ok else None
try_sql(clinic, "select public.partner_answer(%s,'accepted','')", (bk3,))
rows = q("select title from push_queue where endpoint='https://push.test/owner-h' and key like %s", (f's|{bk3}|accepted%',))
test('Подтверждение → push хозяину по-армянски', 'medium', len(rows) == 1 and 'հաստատված' in rows[0][0], str(rows))
try_sql(clinic, "select public.partner_reschedule(%s,%s,'16:00','')", (bk3, tomorrow))
rows = q("select title, body from push_queue where endpoint='https://push.test/owner-h' and key like %s", (f's|{bk3}|moved%',))
test('Перенос → push по-армянски с новым временем', 'medium', len(rows) == 1 and 'տեղափոխված' in rows[0][0] and 'նոր ժամը՝' in rows[0][1] and '16:00' in rows[0][1], str(rows))
try_sql(owner_h, "select public.push_test('https://push.test/owner-h','oh')")
rows = q("select body from push_queue where endpoint='https://push.test/owner-h' and key like 't|%%'")
test('Проверочный push по-армянски', 'low', len(rows) == 1 and 'աշխատում' in rows[0][0], str(rows))
q("insert into bookings(client_id, specialist_id, service_name, date, time, status) values (%s,%s,'Y', (now() at time zone 'Asia/Yerevan' + interval '40 minutes')::date, to_char(now() at time zone 'Asia/Yerevan' + interval '40 minutes','HH24:MI'), 'accepted')", (owner_h, clinic2))
rows = [x[0] for x in q("select body from public.push_due() where endpoint='https://push.test/owner-h' and key like 'b|%%'")]
test('«Через час» по-армянски', 'medium', len(rows) == 1 and rows[0].startswith('Մեկ ժամից'), str(rows))
rows = [x[0] for x in q("select body from public.push_due() where endpoint='https://push.test/owner-b' and key like 'b|%%'")]
test('«Через час» по-русски остался', 'medium', len(rows) >= 1 and rows[0].startswith('Через час'), str(rows))

# ---------- company card: logo, photo, address, phone, description (partner_profile.sql) ----------
IMG = 'data:image/jpeg;base64,' + 'QUJD' * 50
ok, r = try_sql(clinic, "update public.shops set photo=%s, logo=%s, address='Абовяна 10', phone='+37410000000', about='Клиника' where owner_id=%s", (IMG, IMG, clinic))
test('Клиника заполняет карточку (фото, логотип, адрес, телефон, описание)', 'high', ok and r == 1, str(r))
ok, r = try_sql(clinic, "update public.shops set photo='javascript:alert(1)' where owner_id=%s", (clinic,))
test('В фото компании можно положить только картинку', 'medium', not ok, str(r))
ok, r = try_sql(clinic, "update public.shops set logo='<img onerror=x>' where owner_id=%s", (clinic,))
test('В логотип можно положить только картинку', 'medium', not ok, str(r))
ok, r = try_sql(clinic2, "update public.shops set photo=%s where owner_id=%s", (IMG, clinic))
test('Другая клиника не меняет чужое фото', 'critical', ok and r == 0, str(r))
ok, r = try_sql(None, "select photo, address from public.shop_cards where owner_id=%s", (clinic,))
test('Хозяева видят фото и адрес клиники в каталоге', 'high', ok and len(r) == 1 and r[0][0] == IMG and r[0][1] == 'Абовяна 10', str(r)[:200])

# ---------- lunch break and days off (days_off.sql) ----------
owner_o = signup('o@test.am', {'name': 'Olga', 'phone': '+37491000011'})
tue = monday + datetime.timedelta(days=1); wed = monday + datetime.timedelta(days=2)
ok, r = try_sql(clinic3, "update public.work_hours set break_from='13:00', break_to='14:00', days_off=%s::jsonb where provider_id=%s",
                ('[{"from": "%s", "to": "%s", "note": "Ремонт"}]' % (tue, tue), clinic3))
test('Клиника задаёт перерыв и выходной день', 'high', ok and r == 1, str(r))
ok, r = try_sql(owner_o, "select public.create_booking(%s,'Бим','dog',%s,'13:30','')", (svc3, wed))
test('Нельзя записаться в перерыв', 'high', not ok and 'closed time' in str(r), str(r))
ok, r = try_sql(owner_o, "select public.create_booking(%s,'Бим','dog',%s,'10:00','')", (svc3, tue))
test('Нельзя записаться в отмеченный выходной', 'high', not ok and 'closed day' in str(r), str(r))
ok, r = try_sql(owner_o, "select public.create_booking(%s,'Бим','dog',%s,'14:00','')", (svc3, wed))
test('Сразу после перерыва запись проходит', 'critical', ok, '' if ok else r)
ok, r = try_sql(clinic3, "update public.work_hours set break_from='08:00', break_to='09:30' where provider_id=%s", (clinic3,))
test('Перерыв вне часов работы не сохраняется', 'low', not ok, str(r))
ok, r = try_sql(clinic3, "update public.work_hours set days_off='[{\"from\": \"2027-01-05\", \"to\": \"2027-01-01\"}]'::jsonb where provider_id=%s", (clinic3,))
test('Выходной «по» раньше «с» не сохраняется', 'low', not ok, str(r))
ok, r = try_sql(clinic3, "update public.work_hours set days_off='[{\"from\": \"x\", \"to\": \"y\"}]'::jsonb where provider_id=%s", (clinic3,))
test('Мусор вместо дат не сохраняется', 'medium', not ok, str(r))
ok, r = try_sql(clinic2, "update public.work_hours set days_off='[]'::jsonb where provider_id=%s", (clinic3,))
test('Чужая клиника не меняет чужие выходные', 'high', not ok or r == 0, str(r))
ok, r = try_sql(None, "select break_from, days_off from public.work_hours where provider_id=%s", (clinic3,))
test('Перерыв и выходные видны хозяевам', 'medium', ok and r[0][0] == '13:00' and len(r[0][1]) == 1, str(r))

# ---------- clients: booking by phone, no-show, visit notes (partner_clients.sql) ----------
ok, r = try_sql(clinic3, "select public.partner_add_booking(%s,%s,'11:00','Ашот','+37491555555','Джек','dog','звонил')", (svc3, wed))
test('Клиника записывает клиента по телефону', 'high', ok, '' if ok else r)
mb = r[0][0] if ok else None
row = q("select client_id, status, manual_name, manual_phone from bookings where id=%s", (mb,)) if mb else []
test('Запись по телефону подтверждена и без аккаунта', 'medium', row and row[0][0] is None and row[0][1] == 'accepted' and row[0][2] == 'Ашот', str(row))
ok, r = try_sql(None, "select slot, n from public.busy_slots(%s, %s)", (clinic3, wed))
test('Запись по телефону занимает время в Pawly', 'high', ok and ('11:00', 1) in r, str(r))
ok, r = try_sql(clinic2, "select public.partner_add_booking(%s,%s,'12:00','X','','','dog','')", (svc3, wed))
test('Чужая клиника не записывает на чужую услугу', 'critical', not ok, str(r))
ok, r = try_sql(owner_o, "select public.partner_add_booking(%s,%s,'12:00','X','','','dog','')", (svc3, wed))
test('Хозяин не может создать запись «по телефону»', 'critical', not ok, str(r))
ok, r = try_sql(clinic3, "select public.partner_add_booking(%s,%s,'12:00','  ','','','dog','')", (svc3, wed))
test('Без имени клиента запись по телефону не создаётся', 'low', not ok, str(r))
ok, r = try_sql(clinic3, "select public.partner_answer(%s,'no_show','')", (mb,))
test('Неявку на будущую запись отметить нельзя', 'medium', not ok, str(r))
q("update bookings set date=%s where id=%s", (yesterday, mb))
ok, r = try_sql(clinic3, "select public.partner_answer(%s,'no_show','')", (mb,))
test('Клиника отмечает «не пришли»', 'high', ok and q("select status from bookings where id=%s", (mb,))[0][0] == 'no_show', str(r))
ok, r = try_sql(clinic3, "select public.partner_answer(%s,'completed','')", (mb,))
test('Отметку «не пришли» можно исправить на «пришли»', 'medium', ok, str(r))
ok, r = try_sql(clinic3, "insert into public.visit_notes(booking_id, provider_id, note) values (%s,%s,'Аллергия на курицу')", (mb, clinic3))
test('Клиника пишет заметку о визите', 'high', ok, str(r))
ok, r = try_sql(clinic2, "select note from public.visit_notes where booking_id=%s", (mb,))
test('Чужая клиника не видит заметку', 'critical', ok and r == [], str(r))
own_bk = q("select id from bookings where client_id=%s limit 1", (owner_o,))[0][0]
ok, r = try_sql(clinic3, "insert into public.visit_notes(booking_id, provider_id, note) values (%s,%s,'x')", (own_bk, clinic3))
ok2, r2 = try_sql(owner_o, "select count(*) from public.visit_notes")
test('Хозяин не видит заметки клиники о своих визитах', 'critical', ok2 and r2[0][0] == 0, str(r2))
ok, r = try_sql(clinic2, "insert into public.visit_notes(booking_id, provider_id, note) values (%s,%s,'x')", (mb, clinic2))
test('Нельзя написать заметку к чужой записи', 'high', not ok, str(r))

# ---------- staff with own calendars (staff.sql) ----------
clinic4 = signup('clinic4@test.am', {'name': 'Vet4'})
q("select public.admin_make_partner('clinic4@test.am', 'Клиника 4', array['vet','grooming'])")
svc4a = q("insert into services(specialist_id, category, name) values (%s,'vet','Приём') returning id", (clinic4,))[0][0]
svc4b = q("insert into services(specialist_id, category, name) values (%s,'grooming','Стрижка') returning id", (clinic4,))[0][0]
try_sql(clinic4, "insert into public.work_hours(provider_id, days, open_from, open_to, slot_minutes, capacity) values (%s, '{1,2,3,4,5}', '09:00', '18:00', 30, 5)", (clinic4,))
ok, r = try_sql(clinic4, "insert into public.staff(provider_id, name, title, service_ids) values (%s,'Анна','Врач',%s::uuid[]) returning id", (clinic4, [svc4a]))
test('Клиника добавляет сотрудника', 'high', ok, '' if ok else r)
st_a = r[0][0] if ok else None
ok, r = try_sql(clinic4, "insert into public.staff(provider_id, name, title, days, service_ids) values (%s,'Арам','Грумер','{1}',%s::uuid[]) returning id", (clinic4, [svc4b]))
st_b = r[0][0] if ok else None
ok, r = try_sql(clinic2, "insert into public.staff(provider_id, name) values (%s,'X')", (clinic4,))
test('Нельзя добавить сотрудника в чужую клинику', 'critical', not ok, str(r))
ok, r = try_sql(clinic2, "update public.staff set name='X' where id=%s", (st_a,))
test('Чужая клиника не меняет сотрудника', 'critical', ok and r == 0, str(r))
ok, r = try_sql(owner_o, "insert into public.staff(provider_id, name) values (%s,'X')", (owner_o,))
test('Хозяин не может завести «сотрудников»', 'high', not ok, str(r))
ok, r = try_sql(None, "select name from public.staff where provider_id=%s order by name", (clinic4,))
test('Сотрудники клиники видны в Pawly', 'medium', ok and [x[0] for x in r] == ['Анна', 'Арам'], str(r))
ok, r = try_sql(clinic4, "update public.staff set days_off='[{\"from\": \"x\", \"to\": \"y\"}]'::jsonb where id=%s", (st_a,))
test('Неверный отпуск сотрудника не сохраняется', 'low', not ok, str(r))
s1, s2, s3, s4 = [signup('st%d@test.am' % i, {'name': 'S%d' % i}) for i in range(1, 5)]
ok, r = try_sql(s1, "select public.create_booking(%s,'Бим','dog',%s,'10:00','',%s)", (svc4a, monday, st_a))
test('Хозяин записывается к выбранному сотруднику', 'high', ok and q("select staff_id from bookings where id=%s", (r[0][0],))[0][0] == st_a, str(r))
ok, r = try_sql(s2, "select public.create_booking(%s,'Бим','dog',%s,'10:00','',%s)", (svc4a, monday, st_a))
test('К занятому сотруднику на то же время не записаться', 'high', not ok and 'slot taken' in str(r), str(r))
ok, r = try_sql(s2, "select public.create_booking(%s,'Бим','dog',%s,'10:00','')", (svc4a, monday))
test('Приём делает только Анна: «любой» на её занятое время не проходит', 'high', not ok and 'slot taken' in str(r), str(r))
ok, r = try_sql(s2, "select public.create_booking(%s,'Бим','dog',%s,'10:00','')", (svc4b, monday))
test('«Любой свободный» ставит запись свободному сотруднику', 'high', ok and q("select staff_id from bookings where id=%s", (r[0][0],))[0][0] == st_b, str(r))
ok, r = try_sql(s3, "select public.create_booking(%s,'Бим','dog',%s,'10:00','')", (svc4b, tue))
test('Сотрудник не работает в этот день: записи нет', 'medium', not ok and 'slot taken' in str(r), str(r))
ok, r = try_sql(s3, "select public.create_booking(%s,'Бим','dog',%s,'10:00','',%s)", (svc4a, monday, st_b))
test('Нельзя записаться к сотруднику на чужую для него услугу', 'medium', not ok, str(r))
ok, r = try_sql(s3, "select public.create_booking(%s,'Бим','dog',%s,'11:00','',%s)", (svc4a, monday, st_a))
ok2, r2 = try_sql(None, "select count(*) from public.staff_busy(%s, %s) where staff_id=%s and slot='11:00'", (clinic4, monday, st_a))
test('Занятое время сотрудника видно в Pawly', 'medium', ok and ok2 and r2[0][0] == 1, str(r) + str(r2))
q("update staff set days_off=%s::jsonb where id=%s", ('[{"from": "%s", "to": "%s"}]' % (wed, wed), st_a))
ok, r = try_sql(s4, "select public.create_booking(%s,'Бим','dog',%s,'10:00','',%s)", (svc4a, wed, st_a))
test('В отпуск сотрудника к нему не записаться', 'high', not ok and 'slot taken' in str(r), str(r))
other_staff = q("insert into staff(provider_id, name) values (%s,'Чужой') returning id", (clinic3,))[0][0]
ok, r = try_sql(s4, "select public.create_booking(%s,'Бим','dog',%s,'12:00','',%s)", (svc4a, monday, other_staff))
test('Нельзя указать сотрудника другой клиники', 'high', not ok and 'bad staff' in str(r), str(r))
q("delete from staff where id=%s", (other_staff,))
ok, r = try_sql(clinic4, "select public.partner_add_booking(%s,%s,'12:00','Ашот','','','dog','',%s)", (svc4a, monday, st_a))
test('Клиника записывает по телефону к сотруднику', 'medium', ok and q("select staff_id from bookings where id=%s", (r[0][0],))[0][0] == st_a, str(r))
pb = r[0][0] if ok else None
ok, r = try_sql(clinic4, "select public.partner_set_staff(%s,%s)", (pb, st_b))
test('Клиника передаёт запись другому сотруднику', 'medium', ok and q("select staff_id from bookings where id=%s", (pb,))[0][0] == st_b, str(r))
ok, r = try_sql(clinic2, "select public.partner_set_staff(%s,null)", (pb,))
test('Чужая клиника не трогает сотрудника записи', 'critical', not ok, str(r))
ok, r = try_sql(clinic3, "select public.partner_add_booking(%s,%s,'12:00','X','','','dog','',%s)", (svc3, monday, st_a))
test('Нельзя записать к сотруднику другой клиники', 'high', not ok, str(r))
q("delete from staff where id=%s", (st_b,))
test('Удалённый сотрудник: записи остаются', 'high', q("select count(*) from bookings where id=%s and staff_id is null", (pb,))[0][0] == 1)

# 20. community (supabase/community.sql)
cm = [signup(f'cm{i}@test.am', {'name': n}) for i, n in enumerate(['Сона Варданян', 'Тигран Мелконян', 'Лилит', 'Арам Акопян', 'Гор Гор'])]
sona, tigran, lilit, aram, gor = cm
PIC = 'data:image/jpeg;base64,' + 'A' * 2000
def add_post(who, topic='moment', text='Привет', photo=None):
    return try_sql(who, "select public.community_add_post(%s,%s,'Барни','dog','',%s)", (topic, text, photo))
def feed(who, topic='all', pid=None):
    ok, r = try_sql(who, "select id, author, mine, hidden, likes, liked, comments, body from public.community_feed(%s, null, %s)", (topic, pid))
    return r if ok else [('ERR', r)]
for t in ['members', 'posts', 'photos', 'comments', 'likes', 'blocks', 'reports']:
    for who, uid in [('Аноним', None), ('Пользователь', sona)]:
        ok, r = try_sql(uid, f"select * from public.community_{t}")
        test(f'{who} не читает таблицу community_{t} напрямую', 'critical', not ok, str(r))
ok, r = try_sql(sona, "insert into public.community_posts(author_id, topic, text) values (%s,'moment','x')", (tigran,))
test('Нельзя писать в таблицу публикаций напрямую (от чужого имени)', 'critical', not ok, str(r))
ok, r = add_post(None); test('Аноним не публикует', 'critical', not ok, str(r))
ok, r = add_post(sona); test('Без принятых правил публиковать нельзя', 'high', not ok and 'rules required' in str(r), str(r))
for u in cm: try_sql(u, "select public.community_accept_rules()")
ok, r = add_post(sona, photo=PIC); post = r[0][0] if ok else None
test('Публикация с фото создаётся', 'critical', ok, str(r))
f = feed(None)
test('Лента видна без входа, автор показан как «Сона В.»', 'high', len(f) == 1 and f[0][1] == 'Сона В.' and f[0][2] is False, str(f))
ok, r = try_sql(None, "select * from public.community_feed()")
test('В ленте нет id автора', 'critical', ok and str(sona) not in str(r), str(r))
ok, r = try_sql(None, "select name from public.profiles where id=%s", (sona,))
test('Публикация не открывает профиль хозяина', 'critical', ok and len(r) == 0, str(r))
ok, r = try_sql(None, "select photo from public.community_photos_of(array[%s]::uuid[])", (post,))
test('Фото публикации загружается', 'high', ok and r == [(PIC,)], str(r)[:80])
for bad in ['data:text/html;base64,AAAA', 'data:image/jpeg;base64,AA"onerror=1', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,' + 'A' * 300000]:
    ok, r = add_post(sona, photo=bad); test(f'Плохое фото не принимается ({bad[:24]}…{len(bad)})', 'critical', not ok and 'bad photo' in str(r), str(r)[:100])
ok, r = add_post(sona, text='  '); test('Пустая публикация не принимается', 'medium', not ok and 'empty' in str(r), str(r))
ok, r = add_post(sona, topic='ads'); test('Неизвестная тема не принимается', 'medium', not ok, str(r))
for w in ['Ну и хуйня', 'какой ПИЗДЕЦ', 'заебал', 'fuck you']:
    ok, r = add_post(sona, text=w); test('Брань не публикуется', 'medium', not ok and 'rude' in str(r), w + str(r))
fine = 'Не психуй, застрахуй кота. Себастия, требовал, употреблять, учёба, хлеб, небо, вебинар, тебе, себя, мудрый, скипидар, Хуан, команда, колебания, ребёнок, потребление, скребло, серебло, рубля, корабля'
test('Обычные слова не считаются бранью', 'high', not q("select public.community_rude(%s)", (fine,))[0][0])

ok, r = try_sql(None, "select public.community_like(%s,true)", (post,)); test('Аноним не ставит лайк', 'high', not ok)
for _i in range(2): try_sql(tigran, "select public.community_like(%s,true)", (post,))
f = feed(tigran); test('Лайк считается один раз на человека', 'medium', f[0][4] == 1 and f[0][5] is True, str(f))
try_sql(tigran, "select public.community_like(%s,false)", (post,)); test('Лайк снимается', 'medium', feed(tigran)[0][4] == 0)

# paws carry only the species of the giver's pet; comments too
for u, sp in [(tigran, 'cat'), (aram, 'dog'), (gor, 'dog'), (lilit, '<img src=x>')]: try_sql(u, "select public.community_like(%s,true,%s)", (post, sp))
ok, r = try_sql(None, "select fans, likes from public.community_feed('all',null,%s)", (post,))
test('Мордочки тех, кто дал лапу: разные виды, последние первыми, без мусора', 'high', ok and r == [(['dog', 'cat'], 4)], str(r))
for u in (tigran, aram, gor, lilit): try_sql(u, "select public.community_like(%s,false)", (post,))
ok, r = try_sql(sona, "select public.community_add_post('moment','На батарее','Мила','cat','',%s,'sleep',0.75)", (PIC,)); pp = r[0][0] if ok else None
ok, r = try_sql(None, "select prompt, photo_ratio, pet_species, last_comment, fans from public.community_feed('all',null,%s)", (pp,))
test('Публикация помнит вопрос дня и пропорции фото', 'medium', ok and r == [('sleep', 0.75, 'cat', None, [])], str(r))
ok, r = try_sql(sona, "select public.community_add_post('moment','x','Мила','дракон','',null,'<b>',900)"); ok2, r2 = try_sql(None, "select prompt, photo_ratio, pet_species from public.community_feed('all',null,%s)", (r[0][0] if ok else None,))
test('Странные значения вопроса, пропорций и вида не ломают и не сохраняются', 'high', ok and r2 == [('', 3.0, '')], str(r) + str(r2))
ok3, n_before = try_sql(tigran, "select public.community_new(now() - interval '1 minute')"); ok4, own = try_sql(sona, "select public.community_new(now() - interval '1 minute')")
test('«Новые публикации» считает чужие и не считает свои', 'medium', ok3 and n_before[0][0] == 3 and own[0][0] == 0, str(n_before) + str(own))
try_sql(tigran, "select public.community_add_comment(%s,%s,'bird')", (pp, 'Какая поза! ' + 'я' * 300))
ok, r = try_sql(None, "select last_comment from public.community_feed('all',null,%s)", (pp,)); lc = r[0][0] if ok else {}
test('В ленте виден последний комментарий: коротко, без id автора', 'high', lc and lc.get('author') == 'Тигран М.' and lc.get('species') == 'bird' and len(lc['body']) == 160 and set(lc) == {'author', 'author_role', 'species', 'body'}, str(lc))
ok, r = try_sql(None, "select species from public.community_comments_of(%s)", (pp,)); test('У комментария есть вид питомца', 'low', ok and r == [('bird',)], str(r))
try_sql(sona, "select public.community_block(null, (select id from public.community_comments_of(%s) limit 1))", (pp,))
ok, r = try_sql(sona, "select last_comment, comments from public.community_feed('all',null,%s)", (pp,)); test('Комментарий заблокированного не показывается и в ленте', 'high', ok and r == [(None, 0)], str(r))
q("delete from community_blocks"); q("delete from community_posts where id <> %s", (post,))

q("insert into push_subscriptions(endpoint,p256dh,auth,user_id,lang) values ('https://p/sona','k','a',%s,'hy')", (sona,))
def pushes(k): return q("select title, body from push_queue where endpoint='https://p/sona' and key like %s", (k + '%',))
ok, r = try_sql(sona, "select public.community_add_comment(%s,'Сама себе')", (post,))
test('О своём комментарии push не приходит', 'low', ok and len(pushes('c|')) == 0, str(r))
ok, r = try_sql(tigran, "select public.community_add_comment(%s,'Красавец!')", (post,)); com = r[0][0] if ok else None
try_sql(tigran, "select public.community_add_comment(%s,'Ещё раз')", (post,))
p_ = pushes('c|'); test('Комментарий → один push автору на его языке', 'medium', len(p_) == 1 and p_[0] == ('💬 Նոր մեկնաբանություն', 'Тигран М.: Красавец!'), str(p_))
q("delete from push_queue where endpoint='https://p/sona'"); try_sql(sona, "select public.community_set_notify(false)")
try_sql(lilit, "select public.community_add_comment(%s,'Привет')", (post,))
test('Push о комментариях можно выключить', 'medium', len(pushes('c|')) == 0)
ok, r = try_sql(None, "select author, by_author, body from public.community_comments_of(%s)", (post,))
test('Комментарии по порядку, автор публикации отмечен', 'medium', ok and [x[1] for x in r] == [True, False, False, False] and r[3][0] == 'Лилит', str(r))
ok, r = try_sql(None, "select public.community_add_comment(%s,'x')", (post,)); test('Аноним не комментирует', 'high', not ok)

for fn, args in [('community_delete(%s,null)', (post,)), ('community_delete(null,%s)', (com,)), ('community_solve(%s,true)', (post,))]:
    ok, r = try_sql(lilit, f"select public.{fn}", args); test(f'Чужое нельзя менять: {fn}', 'critical', not ok and 'not allowed' in str(r), str(r))
ok, r = try_sql(tigran, "select public.community_delete(null,%s)", (com,)); test('Свой комментарий удаляется', 'high', ok and not q("select 1 from community_comments where id=%s", (com,)), str(r))

# blocks: neither side sees the other
try_sql(sona, "select public.community_block(null, (select id from public.community_comments_of(%s) where author='Лилит'))", (post,))
test('Заблокированный автор пропадает из комментариев, счётчик тоже', 'high', feed(sona)[0][6] == 2, str(feed(sona)))
test('Заблокированный не видит публикации того, кто его заблокировал', 'high', len(feed(lilit)) == 0)
ok, r = try_sql(lilit, "select public.community_add_comment(%s,'x')", (post,)); test('…и не может их комментировать', 'high', not ok and 'post gone' in str(r), str(r))
ok, r = try_sql(sona, "select public.community_me()"); bl = r[0][0]['blocked']
test('Список заблокированных: имя без id человека', 'high', len(bl) == 1 and bl[0]['name'] == 'Лилит' and str(lilit) not in str(r), str(r))
try_sql(tigran, "select public.community_unblock(%s)", (bl[0]['id'],)); test('Чужую блокировку не снять', 'high', len(feed(lilit)) == 0)
try_sql(sona, "select public.community_unblock(%s)", (bl[0]['id'],)); test('Блокировка снимается', 'medium', len(feed(lilit)) == 1)

# reports
ok, r = try_sql(sona, "select public.community_report(%s,null,'spam')", (post,)); test('На себя не пожаловаться', 'low', not ok)
for _i in range(5): try_sql(tigran, "select public.community_report(%s,null,'spam')", (post,))
test('Один человек не может скрыть публикацию повторными жалобами', 'critical', len(feed(None)) == 1)
try_sql(lilit, "select public.community_report(%s,null,'rude')", (post,)); try_sql(aram, "select public.community_report(%s,null,'spam')", (post,))
test('3 жалобы от разных людей скрывают публикацию', 'high', len(feed(None)) == 0)
test('Автор видит, что публикация скрыта', 'medium', feed(sona)[0][3] is True)
ok, r = try_sql(None, "select photo from public.community_photos_of(array[%s]::uuid[])", (post,)); test('Фото скрытой публикации не отдаётся', 'critical', ok and r == [], str(r)[:60])
ok, r = try_sql(None, "select * from public.community_comments_of(%s)", (post,)); test('Комментарии скрытой публикации не отдаются', 'high', ok and r == [], str(r))
for fn, args in [("admin_community()", ()), ("admin_community_photo(%s)", (post,)), ("admin_community_decide('post',%s,'keep')", (post,)), ("admin_community_unban(%s)", (sona,))]:
    ok, r = try_sql(sona, f"select public.{fn}", args); test(f'Пользователь не вызывает {fn}', 'critical', not ok and 'not admin' in str(r), str(r))
    ok, r = try_sql(None, f"select public.{fn}", args); test(f'Аноним не вызывает {fn}', 'critical', not ok, str(r))
for fn in ["community_writer()", "community_species('dog')", "community_sees(gen_random_uuid(), true)", "community_author(gen_random_uuid(), null)"]:
    ok, r = try_sql(sona, f"select public.{fn}"); test(f'Внутренняя функция закрыта: {fn}', 'high', not ok and 'permission denied' in str(r), str(r))
ok, r = try_sql(boss, "select public.admin_community()"); it = r[0][0]['items'] if ok else []
test('Админ видит одну жалобу с числом жалоб и причинами', 'high', len(it) == 1 and it[0]['reports'] == 3 and sorted(it[0]['reasons']) == ['rude', 'spam'] and it[0]['email'] == 'cm0@test.am', str(r))
ok, r = try_sql(boss, "select public.admin_community_photo(%s)", (post,)); test('Админ видит фото скрытой публикации', 'medium', ok and r[0][0] == PIC)
try_sql(boss, "select public.admin_community_decide('post',%s,'keep')", (post,))
test('Админ оставил публикацию: она снова видна', 'high', len(feed(None)) == 1)
try_sql(gor, "select public.community_report(%s,null,'spam')", (post,)); q("update community_reports set open = true where post_id=%s", (post,))
test('После проверки админом жалобы сами не скрывают', 'medium', len(feed(None)) == 1)
ok, r = add_post(gor, text='Куплю щенка дёшево'); add_post(gor, text='Реклама'); gp = r[0][0]
try_sql(sona, "select public.community_report(%s,null,'scam')", (gp,)); ok, r = try_sql(boss, "select public.admin_community_decide('post',%s,'ban')", (gp,))
test('Блокировка автора скрывает все его публикации', 'high', ok and len(feed(None)) == 1, str(r))
ok, r = add_post(gor); test('Заблокированный админом не публикует', 'critical', not ok and 'community banned' in str(r), str(r))
try_sql(gor, "select public.community_accept_rules()"); ok, r = add_post(gor); test('…и не снимает блокировку сам', 'critical', not ok and 'banned' in str(r), str(r))
ok, r = try_sql(boss, "select public.admin_community_unban(%s)", (gor,)); ok2, r2 = add_post(gor); test('Админ разблокировал: снова можно писать', 'medium', ok and ok2, str(r) + str(r2))
ok, r = try_sql(boss, "select action from public.admin_journal()"); test('Решения попадают в журнал админа', 'medium', ok and ('community ban',) in r, str(r))
oks = [add_post(aram, text=f'n{i}')[0] for i in range(12)]; test('Не больше 10 публикаций за сутки', 'high', sum(oks) == 10, str(oks))

# paging and account deletion
q("insert into community_posts(author_id, topic, text, created_at) select %s, 'question', 'q'||g, now() - g * interval '1 hour' from generate_series(1, 20) g", (lilit,))
ok, r = try_sql(None, "select body, created_at::text from public.community_feed('question')"); ok2, r2 = try_sql(None, "select body from public.community_feed('question', %s)", (r[-1][1],))
test('Лента листается без пропусков и повторов', 'high', [x[0] for x in r] + [x[0] for x in r2] == [f'q{i}' for i in range(1, 21)], str(r2))
test('«Мои» показывает только мои', 'medium', {x[2] for x in feed(sona, 'mine')} == {True} and feed(None, 'mine') == [])
try_sql(sona, "select public.delete_my_account()")
test('Удаление аккаунта стирает публикации, фото и комментарии', 'critical', q("select (select count(*) from community_posts where id=%s) + (select count(*) from community_photos) + (select count(*) from community_comments where author_id=%s)", (post, sona))[0][0] == 0)

# ---------- report ----------
order = {'critical': 0, 'high': 1, 'medium': 2, 'low': 3, 'info': 4}
fails = [x for x in results if not x[2]]
for name, sev, passed, detail in sorted(results, key=lambda x: (x[2], order[x[1]])):
    print(f"{'PASS' if passed else 'FAIL'}  [{sev:8}] {name}{'  — ' + detail if detail and not passed else ''}")
print(f"\n{len(results) - len(fails)} passed, {len(fails)} failed")
sys.exit(1 if any(x[1] == 'critical' for x in fails) else 0)
