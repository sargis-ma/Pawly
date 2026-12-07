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

def as_user(c, uid):
    c.execute("reset role")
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

# ---------- report ----------
order = {'critical': 0, 'high': 1, 'medium': 2, 'low': 3, 'info': 4}
fails = [x for x in results if not x[2]]
for name, sev, passed, detail in sorted(results, key=lambda x: (x[2], order[x[1]])):
    print(f"{'PASS' if passed else 'FAIL'}  [{sev:8}] {name}{'  — ' + detail if detail and not passed else ''}")
print(f"\n{len(results) - len(fails)} passed, {len(fails)} failed")
sys.exit(1 if any(x[1] == 'critical' for x in fails) else 0)
