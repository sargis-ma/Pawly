// Pawly: tests for the cloud copy of pet data (sync.js) with several "phones" and one account.
// Supabase is replaced by tests/e2e/fake-supabase.js + an in-memory database in this file,
// so nothing goes to the real project. Run:  node tests/e2e/sync.js
const path = require('path'), http = require('http'), fs = require('fs');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

/* ---------- in-memory database, scoped like the real row level security ---------- */
const DB = { profiles: [], contacts: [], user_data: [], pet_photos: [] };
const PRIVATE = { user_data: 'user_id', pet_photos: 'user_id' };
const now = () => new Date().toISOString();
function match(row, filters) {
  return filters.every(([op, c, v]) => op === 'eq' ? String(row[c]) === String(v) : op === 'in' ? v.map(String).includes(String(row[c])) : !v.includes(String(row[c])));
}
function runQuery(q) {
  const t = DB[q.table];
  if (q.op === 'ensure') { if (!DB.profiles.some(p => p.id === q.uid)) { DB.profiles.push({ id: q.uid, name: q.uid, role: 'owner' }); DB.contacts.push({ id: q.uid, phone: '' }); } return { data: null, error: null }; }
  if (!t) return { data: q.single ? null : [], error: null };
  const own = PRIVATE[q.table];
  const visible = r => !own || r[own] === q.uid;
  if (q.op === 'select') {
    const rows = t.filter(r => visible(r) && match(r, q.filters));
    if (q.single) return rows.length ? { data: rows[0], error: null } : { data: null, error: { message: 'no rows' } };
    if (q.maybe) return { data: rows[0] || null, error: null };
    return { data: rows, error: null };
  }
  const vals = [].concat(q.values || []);
  if (own && (q.op === 'insert' || q.op === 'upsert') && vals.some(v => v[own] !== q.uid)) return { data: null, error: { message: 'row level security' } };
  if (q.op === 'insert') {
    if (q.table === 'user_data' && t.some(r => r.user_id === vals[0].user_id)) return { data: null, error: { code: '23505', message: 'duplicate' } };
    const rows = vals.map(v => ({ ...v, rev: 1, updated_at: now() })); t.push(...rows);
    return { data: q.single ? rows[0] : rows, error: null };
  }
  if (q.op === 'upsert') {
    for (const v of vals) { const i = t.findIndex(r => r.user_id === v.user_id && r.pet_id === v.pet_id); const row = { ...v, updated_at: now() }; if (i >= 0) t[i] = row; else t.push(row); }
    return { data: null, error: null };
  }
  if (q.op === 'update') {
    const rows = t.filter(r => visible(r) && match(r, q.filters));
    for (const r of rows) { if (q.table === 'user_data' && q.values.rev !== r.rev + 1) return { data: null, error: { message: 'stale revision' } }; Object.assign(r, q.values, { updated_at: now() }); }
    return { data: rows, error: null };
  }
  if (q.op === 'delete') { const keep = t.filter(r => !(visible(r) && match(r, q.filters))); DB[q.table] = keep; return { data: null, error: null }; }
  return { data: null, error: { message: 'unsupported' } };
}

const server = http.createServer((req, res) => {
  if (req.url === '/__db') { let b = ''; req.on('data', c => b += c); req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(runQuery(JSON.parse(b)))); }); return; }
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

/* ---------- helpers ---------- */
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
const PHOTO = 'data:image/jpeg;base64,' + 'B'.repeat(2000);
let base, browser;
async function phone(dialogAnswer = true) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ru-RU', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
  if (process.env.DEBUG) page.on('console', m => { if (m.type() !== 'log') console.log('CONSOLE', m.type(), m.text().slice(0, 200)); });
  page.dialogs = []; page.on('dialog', d => { page.dialogs.push(d.message()); dialogAnswer ? d.accept() : d.dismiss(); });
  await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: "window.PAWLY_CONFIG={supabaseUrl:'https://fake.supabase.test',supabaseAnonKey:'x',vapidPublicKey:'',partnerPhone:''};" }));
  await page.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  // registered after the catch-all, so it wins (Playwright tries the newest route first)
  await page.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'fake-supabase.js'), 'utf8') }));
  await page.goto(base + '/index.html'); await page.waitForTimeout(900);
  return page;
}
async function signIn(page, who) {
  await page.evaluate(() => openAuth('signin')); await page.waitForTimeout(300);
  await page.fill('#frm [name=email]', who + '@pawly.test'); await page.fill('#frm [name=password]', 'secret123');
  await page.evaluate(() => document.getElementById('frm').requestSubmit());
  await page.waitForTimeout(1500);
}
const pets = page => page.evaluate(() => S.pets.map(p => p.name + (/^data:image/.test(p.photo || '') ? '📷' : '')));
const cloud = who => DB.user_data.find(r => r.user_id === who);

(async () => {
  await new Promise(r => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
  browser = await chromium.launch();

  // Phone A: a new user adds a pet with a photo, then signs in
  const A = await phone();
  await A.evaluate(ph => { S.pets.push({ id: 'rex', name: 'Рекс', species: 'dog', photo: ph }); save(); }, PHOTO);
  check('Без входа ничего не уходит на сервер', !DB.user_data.length);
  await signIn(A, 'anna');
  await A.waitForTimeout(800);
  if (process.env.DEBUG) console.log('DBG', await A.evaluate(() => JSON.stringify({me: M.me, meta: SY.meta, live: LIVE})), A.errors, JSON.stringify(DB).slice(0, 300));
  check('После входа данные телефона копируются в аккаунт', cloud('anna')?.data?.pets?.[0]?.name === 'Рекс', JSON.stringify(cloud('anna')?.data?.pets));
  check('Фото питомца уходит отдельно, а в общей копии его нет', DB.pet_photos.some(r => r.pet_id === 'rex') && cloud('anna').data.pets[0].photo === 'cloud');

  // Phone B: new phone, same account
  const B = await phone();
  await signIn(B, 'anna');
  check('На новом телефоне после входа появляется питомец с фото', (await pets(B)).join() === 'Рекс📷', (await pets(B)).join());
  check('На новом телефоне не спрашивают, что оставить (он был пустой)', !B.dialogs.length);

  // B adds a reminder → A sees it when coming back to the app
  await B.evaluate(() => { S.tasks.push({ id: 't1', title: 'Прививка', petId: 'rex', type: 'vet' }); save(); });
  await B.waitForTimeout(2800);
  if (process.env.DEBUG) console.log('DBG2', await B.evaluate(() => JSON.stringify({meta: SY.meta, busy: SY.busy, me: !!M.me})), JSON.stringify(cloud('anna')).slice(0, 200));
  check('Изменение на телефоне B уходит в аккаунт через ~2 с', cloud('anna').data.tasks.some(t => t.id === 't1'));
  await A.evaluate(() => { SY.lastPull = 0; return syncPull(); }); await A.waitForTimeout(500);
  check('Телефон A получает напоминание с телефона B', await A.evaluate(() => S.tasks.some(t => t.id === 't1')));

  // Both edit: the later change wins
  await A.evaluate(() => { S.pets[0].breed = 'Овчарка'; save(); }); await A.waitForTimeout(2800);
  await B.evaluate(() => { S.pets[0].food = 'Сухой корм'; save(); }); await B.waitForTimeout(2800);
  const c = cloud('anna').data.pets[0];
  check('Если менять на двух телефонах по очереди, в аккаунте последнее изменение', c.food === 'Сухой корм', JSON.stringify(c));

  // Phone C has its own pet and signs into the same account: asked, chooses the account
  const C = await phone(true);
  await C.evaluate(() => { S.pets.push({ id: 'murka', name: 'Мурка', species: 'cat' }); save(); });
  await signIn(C, 'anna');
  check('Если на телефоне свои питомцы, а в аккаунте другие — Pawly спрашивает', C.dialogs.length === 1 && /Рекс/.test(C.dialogs[0]), C.dialogs.join(' | '));
  check('«ОК» загружает данные аккаунта', (await pets(C)).join() === 'Рекс📷', (await pets(C)).join());

  // Phone D: new account, keeps its own pets
  const D = await phone(false);
  await D.evaluate(() => { S.pets.push({ id: 'bob', name: 'Бобик', species: 'dog' }); save(); });
  await signIn(D, 'boris');
  check('Новый аккаунт: питомцы телефона сохраняются в него', cloud('boris')?.data?.pets?.[0]?.name === 'Бобик');
  check('Аккаунты не смешиваются', cloud('anna').data.pets.length === 1 && cloud('boris').data.pets.length === 1);

  // Deleting a pet removes its photo from the server
  await A.evaluate(() => { SY.lastPull = 0; return syncPull(); }); await A.waitForTimeout(300);
  await A.evaluate(() => { S.pets = S.pets.filter(p => p.id !== 'rex'); save(); }); await A.waitForTimeout(2800);
  check('Удалили питомца — его фото удаляется и с сервера', !DB.pet_photos.some(r => r.pet_id === 'rex' && r.user_id === 'anna'));

  // Sign out keeps data on the phone
  await A.evaluate(() => { S.pets.push({ id: 'p2', name: 'Тузик', species: 'dog' }); save(); }); await A.waitForTimeout(2800);
  await A.evaluate(() => signOut()); await A.waitForTimeout(500);
  check('После выхода данные остаются на телефоне', (await pets(A)).includes('Тузик'));
  await A.evaluate(() => { S.pets.push({ id: 'p3', name: 'Шарик', species: 'dog' }); save(); }); await A.waitForTimeout(2800);
  check('После выхода изменения в аккаунт не уходят', !cloud('anna').data.pets.some(p => p.name === 'Шарик'));

  // Device-only settings stay on the device
  await B.evaluate(() => { S.settings.theme = 'dark'; S.settings.pushOn = true; save(); }); await B.waitForTimeout(2800);
  check('Тема и push-настройки телефона не уходят в аккаунт', !('theme' in cloud('anna').data.settings) && !('pushOn' in cloud('anna').data.settings));

  const errs = [A, B, C, D].flatMap(p => p.errors);
  check('Нет ошибок JavaScript', !errs.length, errs.slice(0, 3).join(' | '));

  await browser.close(); server.close();
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${!r.ok && r.detail ? '  — ' + r.detail : ''}`);
  const f = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - f} passed, ${f} failed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
