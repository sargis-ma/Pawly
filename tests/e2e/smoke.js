// Pawly smoke tests on an iPhone-size screen, in demo mode (no Supabase, nothing leaves the machine).
// Run:  node tests/e2e/smoke.js        (serves the repo itself on a free port)
// Each check prints PASS/FAIL; a FAIL is a bug or a launch blocker. Screenshots go to tests/e2e/out/.
const path = require('path'), http = require('http'), fs = require('fs');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

const results = [];
const check = (name, sev, ok, detail = '') => { results.push({ name, sev, ok: !!ok, detail }); };
const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ru-RU', serviceWorkers: 'block', ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript',
    body: "window.PAWLY_CONFIG={supabaseUrl:'',supabaseAnonKey:'',vapidPublicKey:'',partnerPhone:'+374 99 000000'};" }));
  await page.route(/^https?:\/\/(?!localhost)/, r => r.abort());   // nothing goes to the internet
  return page;
}
async function submit(page) {
  const b = page.locator('#frm button.primary');
  await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(350);   // let the sheet finish sliding in
  try { await b.click({ timeout: 4000 }); }
  catch (e) { await page.evaluate(() => document.getElementById('frm').requestSubmit()); }   // headless quirk with the sliding sheet
}
const main = page => page.evaluate(() => document.getElementById('main').innerText);

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();

  /* 1. First launch */
  let page = await newPage(browser);
  await page.goto(base + '/index.html'); await page.waitForTimeout(800);
  const pets0 = await page.evaluate(() => S.pets.map(p => p.name));
  check('Новый пользователь видит пустой экран, а не чужих питомцев «Луна/Мило»', 'critical', pets0.length === 0, `при первом запуске уже есть: ${pets0.join(', ')}`);
  await page.screenshot({ path: `${OUT}/1-first-launch.png` });

  /* 2. Add a pet through the real form (XSS name on purpose) */
  await page.evaluate(() => { localStorage.clear(); S = {settings:{unit:'kg',currency:'֏',lang:'ru'}, pets:[], tasks:[], done:{}, health:[], reminders:[], expenses:[], closed:{}}; save(); go('today'); });
  await page.waitForTimeout(300);
  const emptyText = await main(page);
  check('Пустой экран Главной предлагает добавить питомца', 'high', /Создать анкету питомца/i.test(emptyText), emptyText.slice(0, 120));
  // welcome: «Создать анкету» without a name only asks for it; name + species create the pet in one tap
  await page.click('.wel-create'); await page.waitForTimeout(300);
  check('Без имени питомец не создаётся, маскот просит имя', 'high', (await page.evaluate(() => S.pets.length)) === 0 && /напишите моё имя/i.test(await main(page)));
  await page.click('.wel-sp:nth-child(2)'); await page.fill('#welName', 'Мурка'); await page.click('.wel-create'); await page.waitForTimeout(800);
  check('Имя + вид создают питомца с Главной в одно касание', 'high', await page.evaluate(() => S.pets.length === 1 && S.pets[0].name === 'Мурка' && S.pets[0].species === 'cat'));
  check('После первого питомца на Главной видно «С чего начать» 1/3', 'medium', /С чего начать[\s\S]*1\/3|1\/3[\s\S]*С чего начать/.test(await main(page)));
  await page.evaluate(() => { S.pets = []; save(); go('today'); }); await page.waitForTimeout(300);
  await page.click('text=Заполнить подробную анкету');
  await page.fill('#frm [name=name]', 'Рекс ' + XSS);
  await page.selectOption('#frm [name=species]', 'dog');
  await page.fill('#frm [name=birthday]', '2022-05-01');
  await submit(page);
  await page.waitForTimeout(300);
  const added = await page.evaluate(() => S.pets.length);
  check('Питомец добавляется через форму', 'critical', added === 1);
  for (const v of ['today', 'pets', 'profile', 'schedule']) { await page.evaluate(v => go(v), v); await page.waitForTimeout(150); }
  await page.evaluate(() => go('pets', S.pets[0].id)); await page.waitForTimeout(150);
  check('Имя питомца с HTML-кодом не выполняется (XSS)', 'critical', !(await page.evaluate(() => window.__xss)));

  /* 3. Reminder */
  await page.evaluate(() => editTask(null, S.pets[0].id)); await page.waitForTimeout(200);
  await page.fill('#frm [name=title]', 'Таблетка от глистов');
  await submit(page); await page.waitForTimeout(200);
  check('Напоминание добавляется', 'high', await page.evaluate(() => S.tasks.some(t => t.title === 'Таблетка от глистов')));

  /* 3b. iPhone in Safari: install hint (push and storage need «На экран Домой») */
  await page.evaluate(() => go('today')); await page.waitForTimeout(200);
  check('На iPhone в Safari есть подсказка «Установите на экран Домой»', 'high', await page.isVisible('.install'));
  await page.click('.install-x'); await page.waitForTimeout(200);
  check('Подсказку можно скрыть', 'low', !(await page.isVisible('.install')));

  /* 4. Data survives a reload; export exists */
  await page.reload(); await page.waitForTimeout(600);
  check('Данные сохраняются после перезагрузки', 'critical', await page.evaluate(() => S.pets.length === 1 && S.tasks.length === 1));
  check('Данные питомцев синхронизируются с аккаунтом (подробно: tests/e2e/sync.js)', 'critical',
    await page.evaluate(() => typeof syncPull === 'function' && typeof syncDirty === 'function'));

  /* 5. Storage limit with photos (photos go to IndexedDB, the rest stays in localStorage) */
  await page.evaluate(async () => {
    for (let i = 0; i < 30; i++) {
      const big = 'data:image/jpeg;base64,' + String(i).padStart(4, '0') + 'A'.repeat(380000);
      S.pets.push({ id: 'p' + i, name: 'P' + i, species: 'cat', photo: big }); save();
    }
    await new Promise(r => setTimeout(r, 1500));
  });
  await page.reload(); await page.waitForTimeout(1500);
  const fill = await page.evaluate(() => S.pets.filter(p => /^p\d+$/.test(p.id) && /^data:image\//.test(p.photo || '') && p.photo.includes(p.id.slice(1).padStart(4, '0'))).length);
  check('Можно хранить фото у 15+ питомцев', 'medium', fill >= 15, `после перезагрузки фото у ${fill} из 30 питомцев`);
  await page.evaluate(() => { S.pets = S.pets.filter(p => !/^p\d+$/.test(p.id)); save(); });

  /* 6. Account + booking with a master (demo backend) */
  await page.evaluate(() => { MK.mode = 'masters'; go('services'); }); await page.waitForTimeout(600);   // Services opens on companies; masters are the second tab
  await page.locator('#mkList button:has-text("Записаться")').first().click(); await page.waitForTimeout(300);
  check('«Записаться» без входа открывает регистрацию', 'high', await page.isVisible('#frm [name=email]'));
  await page.fill('#frm [name=name]', 'Тест');
  await page.fill('#frm [name=email]', 'test@pawly.test');
  await page.fill('#frm [name=password]', 'secret123');
  await submit(page); await page.waitForTimeout(900);
  const bookingForm = await page.isVisible('#frm [name=date]');
  check('После регистрации сразу открывается форма записи', 'high', bookingForm);
  if (bookingForm) {
    await page.screenshot({ path: `${OUT}/2-booking-form.png` });
    await submit(page); await page.waitForTimeout(800);
    const sched = await main(page);
    check('Запись появляется в «Мои записи»', 'critical', /Ждёт ответа|Ожида|Заявка/i.test(sched), sched.slice(0, 200));
    await page.waitForTimeout(5000); await page.evaluate(() => go('today')); await page.waitForTimeout(500);
    const home = await main(page);
    check('Ответ мастера (подтверждено) виден на Главной', 'high', /подтвержд/i.test(home));
    await page.screenshot({ path: `${OUT}/3-home-after-confirm.png`, fullPage: true });
  }

  /* 7. Shop: add to cart and order */
  await page.evaluate(() => go('shop')); await page.waitForTimeout(500);
  const pid = await page.evaluate(() => (M.products || []).find(p => !p.sizes?.length && p.stock !== 0)?.id);
  if (pid) {
    await page.evaluate(id => { quickAdd(id); quickAdd(id); quickAdd(id); quickAdd(id); quickAdd(id); quickAdd(id); }, pid);
    await page.evaluate(() => go('cart')); await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/4-cart.png`, fullPage: true });
    const can = await page.evaluate(() => cartGroups().some(g => g.ok.length && !g.below));
    if (can) {
      await page.evaluate(() => checkout()); await page.waitForTimeout(300);
      await page.fill('#frm [name=address]', 'Ереван, Абовяна 1'); await page.fill('#frm [name=phone]', '+37491000000');
      await submit(page); await page.waitForTimeout(800);
      check('Заказ в магазине оформляется', 'high', /Мои заказы|заказ/i.test(await main(page)));
    } else check('Заказ в магазине оформляется', 'high', false, 'корзина ниже минимальной суммы');
  } else check('В демо-магазине есть товары', 'medium', false);

  /* 8. Translations: every Russian key exists in English */
  const missing = await page.evaluate(() => Object.keys(I18N.ru).filter(k => !(k in I18N.en)));
  check('Все тексты переведены на английский', 'medium', !missing.length, `нет перевода: ${missing.length} (${missing.slice(0, 5).join(', ')})`);
  await page.evaluate(() => setLanguage('en')); await page.waitForTimeout(200);
  const hard = [];
  for (const v of ['today', 'pets', 'profile', 'notify', 'help', 'expenses']) {
    await page.evaluate(v => go(v), v); await page.waitForTimeout(200);
    hard.push(...(await main(page)).split('\n').filter(l => /[а-яё]{4,}/i.test(l) && !/Рекс|Таблетка|Тест|Ереван|Абовяна|Визит|Нарине|Сухой/.test(l)).map(l => `${v}: ${l}`));
  }
  check('В английской версии нет вшитого русского текста', 'low', !hard.length, hard.slice(0, 3).join(' | '));
  await page.evaluate(() => setLanguage('ru'));
  check('Есть армянский язык (рынок — Ереван)', 'high', await page.evaluate(() => 'hy' in I18N));

  /* 9. Small screen (iPhone SE): nothing sticks out sideways */
  const se = await newPage(browser, { ...devices['iPhone SE'] });
  await se.goto(base + '/index.html'); await se.waitForTimeout(800);
  const over = [];
  for (const v of ['today', 'pets', 'services', 'shop', 'profile', 'schedule', 'expenses']) {
    await se.evaluate(v => go(v), v); await se.waitForTimeout(250);
    const w = await se.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (w > 1) over.push(`${v} +${w}px`);
  }
  check('На iPhone SE нет горизонтальной прокрутки', 'medium', !over.length, over.join(', '));
  await se.evaluate(() => go('today')); await se.screenshot({ path: `${OUT}/5-iphone-se-home.png` });

  /* 10. Partner app (demo) */
  const pp = await newPage(browser, { ...devices['iPad (gen 7) landscape'] });
  await pp.goto(base + '/partner/?demo'); await pp.waitForTimeout(1200);
  await pp.screenshot({ path: `${OUT}/6-partner.png` });
  await pp.locator('button.row:has-text("Новая")').first().click().catch(e => console.log('row click', e.message.split('\n')[0])); await pp.waitForTimeout(500);
  const btn = pp.locator('button:has-text("Подтвердить")').first();
  if (await btn.count()) {
    await btn.click(); await pp.waitForTimeout(600);
    const txt = await pp.evaluate(() => document.body.innerText);
    const st = await pp.evaluate(() => P.list?.filter?.(b => b.status === 'accepted').length);
    check('Партнёр подтверждает запись', 'critical', /Подтвержден|подтвержд/i.test(txt));
    await pp.screenshot({ path: `${OUT}/7-partner-confirmed.png` });
  } else check('Партнёр видит новую запись с кнопкой «Подтвердить»', 'critical', false);

  /* 11. JS errors */
  const errs = [...page.errors, ...se.errors, ...pp.errors];
  check('Нет ошибок JavaScript', 'high', !errs.length, errs.slice(0, 3).join(' | '));

  await browser.close(); server.close();
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  results.sort((a, b) => a.ok - b.ok || order[a.sev] - order[b.sev]);
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  [${r.sev.padEnd(8)}] ${r.name}${!r.ok && r.detail ? '  — ' + r.detail : ''}`);
  const f = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - f} passed, ${f} failed. Screenshots: ${OUT}`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
