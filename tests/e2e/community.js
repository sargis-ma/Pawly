// Pawly community («Лента»): posts, comments, likes, rules, reports, blocking, lost pets, admin tab.
// Demo mode plus a signed-in mode with tests/e2e/fake-supabase.js; nothing goes to the real project.
// Run:  node tests/e2e/community.js        (serves the repo itself on a free port)
const path = require('path'), http = require('http'), fs = require('fs');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  if (req.url === '/__db') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"data":null,"error":null}'); }
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const res = [], check = (n, ok, d = '') => res.push([n, !!ok, String(d)]);
const XSS = '<img src=x onerror="window.__xss=1">';
const PETS = [{ id: 'a', name: 'Барни', species: 'dog', breed: '' }, { id: 'b', name: XSS, species: 'cat', breed: '' }];
let base, browser; const errs = [];

async function open({ url = '/index.html', config = "{}", pets = PETS, before, ...opts } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ru-RU', serviceWorkers: 'block', ...opts });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: `window.PAWLY_CONFIG=${config};` }));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  if (before) await before(p);
  await p.goto(base + url); await p.waitForTimeout(600);
  if (pets) { await p.evaluate(x => { S.pets = x; S.settings.startHidden = true; save(); render(); }, pets); }
  return p;
}
const text = p => p.evaluate(() => document.getElementById('main').innerText);
const view = p => p.evaluate(() => view + (postSel ? ':' + postSel : ''));
const modal = p => p.evaluate(() => { const m = document.getElementById('modal'); return m.classList.contains('open') ? m.innerText : ''; });
const wait = (p, ms = 350) => p.waitForTimeout(ms);
const feedTab = p => p.click('nav .nav-btn:has-text("Лента")');
async function signUp(p, name, email) {
  await p.fill('#frm [name=name]', name); await p.fill('#frm [name=email]', email); await p.fill('#frm [name=password]', 'secret12');
  await p.evaluate(() => document.getElementById('frm').requestSubmit()); await wait(p, 600);
}
const submit = async p => { await p.evaluate(() => document.getElementById('frm').requestSubmit()); await wait(p, 900); };

async function demo() {
  const p = await open();
  await feedTab(p); await wait(p);
  let t = await text(p);
  check('Лента открывается из нижнего меню, видны публикации', /Сообщество/.test(t) && (await p.locator('.cp').count()) === 4, t.slice(0, 100));
  check('Нет непереведённых ключей', !/\bcm\.|nav\.feed/.test(t + await p.evaluate(() => document.body.innerText)));
  await p.click('.chip:has-text("Пропал питомец")'); await wait(p);
  check('Тема «Пропал питомец» оставляет только поиски', (await p.locator('.cp').count()) === 1 && /Персик/.test(await text(p)));
  await p.click('.chip:has-text("Все")'); await wait(p);

  // a guest reads, but writing asks for an account and then for the rules
  await p.click('[data-post="demo-p2"] .cp-body'); await wait(p);
  check('Гость читает публикацию и комментарии', await view(p) === 'post:demo-p2' && /морковка/.test(await text(p)));
  check('Гостю вместо поля предлагают войти', /Войти и ответить/.test(await text(p)));
  await p.click('.backlink'); await wait(p);
  check('«Назад» из публикации возвращает в ленту', await view(p) === 'feed');
  await p.click('.cm-new'); await wait(p);
  check('Написать без аккаунта: сначала регистрация', /Пароль/.test(await modal(p)));
  await signUp(p, 'Анна Петросян', 'anna@example.com');
  check('После входа: правила сообщества', /Правила сообщества/.test(await modal(p)));
  await p.click('#modal button:has-text("Принять")'); await wait(p, 600);
  check('После правил сразу форма публикации', /Новая публикация/.test(await modal(p)));
  check('«Где пропал» скрыто для обычной темы', !(await p.isVisible('#cmDist')));
  await submit(p);
  check('Пустую публикацию не отправить', /Новая публикация/.test(await modal(p)) && await p.evaluate(() => CommLocal.db().posts.length) === 4);
  await p.fill('#frm [name=text]', 'Черновик про прогулку'); await p.evaluate(() => closeModal()); await wait(p);
  await p.click('.cm-new'); await wait(p, 600);
  check('Случайно закрыл форму: текст сохранился', await p.inputValue('#frm [name=text]') === 'Черновик про прогулку');
  const jpg = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); for (let i = 0; i < 3000; i++) { x.fillStyle = `hsl(${i * 7 % 360} 70% 50%)`; x.fillRect(Math.random() * 1600, Math.random() * 1200, 60, 60); } return c.toDataURL('image/jpeg', .95).split(',')[1]; });
  await p.setInputFiles('#photoIn', { name: 'dog.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await wait(p, 900);
  await p.fill('#frm [name=text]', XSS + ' Привет всем'); await p.selectOption('#frm [name=pet]', 'b');
  await submit(p);
  t = await text(p);
  const mine = await p.evaluate(() => CM.items?.[0]);
  check('Публикация с фото появилась первой', await view(p) === 'feed' && mine?.mine && mine.has_photo && /Привет всем/.test(t), JSON.stringify(mine));
  check('Имя показано как «Анна П.», без фамилии и почты', mine?.author === 'Анна П.' && !/Петросян|anna@/.test(t), mine?.author);
  await wait(p, 500);
  const ph = await p.evaluate(id => { const i = document.querySelector(`[data-cph="${id}"] img`); return i ? [i.naturalWidth, CM.photos[id].length] : null; }, mine.id);
  check('Фото загрузилось и сжато до лимита базы', ph && ph[0] > 0 && ph[1] <= 260000, ph);
  check('Код в тексте и кличке не выполняется', !(await p.evaluate(() => window.__xss)));

  await p.click('[data-like="demo-p3"]'); await wait(p);
  const like = () => p.evaluate(() => CommLocal.db().posts.find(x => x.id === 'demo-p3').likes.length);
  check('Лайк ставится', await like() === 8 && await p.getAttribute('[data-like="demo-p3"]', 'aria-pressed') === 'true');
  await p.click('[data-like="demo-p3"]'); await wait(p);
  check('…и снимается', await like() === 7);

  // comment: typing survives a refresh of the screen
  await p.click('[data-post="demo-p2"] .cp-body'); await wait(p);
  await p.click('#cmIn'); await p.keyboard.type('Наш тоже ' ); await p.evaluate(() => render()); await p.keyboard.type('грыз ' + XSS);
  check('Обновление экрана не прерывает набор', (await p.inputValue('#cmIn')).startsWith('Наш тоже грыз'), await p.inputValue('#cmIn'));
  await p.click('.cc-form button'); await wait(p, 600);
  check('Комментарий появился, поле очистилось', (await p.locator('.cc').count()) === 3 && await p.inputValue('#cmIn') === '' && !(await p.evaluate(() => window.__xss)));
  await p.click('.cc:last-child .cp-dots'); await wait(p);
  check('В меню своего комментария есть «Удалить», нет «Пожаловаться»', /Удалить/.test(await modal(p)) && !/Пожаловаться/.test(await modal(p)));
  await p.click('#modal .menu-item.danger'); await wait(p); await p.click('.ask-bg button:has-text("Удалить")'); await wait(p, 600);
  check('Комментарий удалён', (await p.locator('.cc').count()) === 2);

  // report + block somebody else
  await p.click('.cp .cp-dots'); await wait(p); await p.click('#modal button:has-text("Пожаловаться")'); await wait(p);
  check('Жалоба спрашивает причину', /Жестокость к животным/.test(await modal(p)));
  await p.click('#modal button:has-text("Спам")'); await wait(p);
  check('Жалоба записана', await p.evaluate(() => CommLocal.db().reports[0]?.p_reason) === 'spam');
  await p.click('.cp .cp-dots'); await wait(p); await p.click('#modal button:has-text("Заблокировать")'); await wait(p); await p.click('.ask-bg button:has-text("Заблокировать")'); await wait(p, 700);
  check('После блокировки публикаций автора нет', await view(p) === 'feed' && !(await p.$('[data-post="demo-p2"]')), await view(p));
  await p.click('.cm-head .iconbtn'); await wait(p);
  check('В настройках: правила, уведомления и список заблокированных', /Тигран А\./.test(await modal(p)) && /Сообщать о комментариях/.test(await modal(p)));
  await p.click('#modal button:has-text("Разблокировать")'); await wait(p, 600); await p.evaluate(() => closeModal()); await wait(p);
  check('Разблокировал: публикация вернулась', !!(await p.$('[data-post="demo-p2"]')));

  // lost pet
  await p.click('.chip:has-text("Пропал питомец")'); await wait(p); await p.click('.cm-new'); await wait(p, 600);
  check('Из темы «Пропал» форма открывается с этой темой и районом', await p.isVisible('#cmDist') && await p.evaluate(() => document.getElementById('frm').topic.value) === 'lost');
  await p.fill('#frm [name=text]', 'Убежал во дворе'); await p.selectOption('#frm [name=pet]', 'a'); await submit(p);
  const lost = await p.evaluate(() => CM.items[0].id);
  await p.click(`[data-post="${lost}"] .cp-dots`); await wait(p); await p.click('#modal button:has-text("Питомец уже дома")'); await wait(p);
  check('Отметка «Уже дома»', /Уже дома/.test(await p.innerText(`[data-post="${lost}"]`)));
  await p.click('.chip:has-text("Мои")'); await wait(p);
  check('«Мои»: только мои публикации', (await p.locator('.cp').count()) === 2);
  await p.click(`[data-post="${lost}"] .cp-body`); await wait(p); await p.click('.cp .cp-dots'); await wait(p); await p.click('#modal .menu-item.danger'); await wait(p); await p.click('.ask-bg button:has-text("Удалить")'); await wait(p, 700);
  check('Удалил публикацию: снова лента, её нет', await view(p) === 'feed' && !(await p.$(`[data-post="${lost}"]`)), await view(p));

  // pets are reachable without their own tab
  await p.click('nav .nav-btn:has-text("Главная")'); await wait(p); await p.evaluate(() => go('pets', 'a')); await wait(p); await p.click('.hero-back'); await wait(p);
  check('Главная → питомец → назад = Главная', await view(p) === 'today', await view(p));
  await p.click('nav .nav-btn:has-text("Профиль")'); await wait(p); await p.click('#main >> text=Мои питомцы'); await wait(p);
  check('Профиль → «Мои питомцы» открывает список', await view(p) === 'pets', await view(p));
  await p.click('.backlink'); await wait(p);
  check('…и «Назад» возвращает в Профиль', await view(p) === 'profile', await view(p));

  // deleting the account removes what the person wrote
  await p.evaluate(() => API.deleteAccount()); 
  check('Удаление аккаунта удаляет публикации', await p.evaluate(() => CommLocal.db().posts.length) === 4);
  await p.context().close();

  const q = await open({ url: '/index.html?post=demo-p1' });
  check('Ссылка ?post= открывает публикацию, адрес чистый', await view(q) === 'post:demo-p1' && !/post=/.test(q.url()), await view(q));
  await q.click('.backlink'); await wait(q);
  check('…«Назад» ведёт в ленту', await view(q) === 'feed');
  await q.evaluate(() => go('post', 'gone')); await wait(q);
  check('Удалённая публикация: понятное сообщение', /больше нет/.test(await text(q)));
  await q.context().close();
}

async function layout() {
  await Promise.all(['ru', 'en', 'hy'].map(async lang => { for (const width of [320, 375, 1280]) for (const dark of width === 375 ? [0, 1] : [0]) {
    const p = await open({ viewport: { width, height: width > 1000 ? 900 : 740 }, isMobile: width < 1000, hasTouch: width < 1000, deviceScaleFactor: 1 });
    await p.evaluate(([l, d]) => { S.settings.theme = d ? 'dark' : 'light'; applyTheme(); setLanguage(l); go("feed"); }, [lang, dark]); await wait(p, 400);
    for (const [name, act] of [['feed', () => { }], ['post', () => go('post', 'demo-p2')], ['settings', () => { go('feed'); commSettings(); }], ['form', () => { closeModal(); commForm('lost'); }]]) {
      await p.evaluate(act); await wait(p, 450);
      const bad = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth - innerWidth; const out = over > 1 ? ['page +' + over] : [];
        document.querySelectorAll('nav .nav-btn').forEach(b => { if (b.scrollWidth > b.clientWidth + 1) out.push('nav ' + b.innerText); });
        const root = document.querySelector('#modal.open') || document.getElementById('main');
        root.querySelectorAll('button,textarea,select,[role=button]').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && !b.closest('.chips') && (r.right > innerWidth + 1 || r.left < -1)) out.push('cut ' + b.className); if (r.width && r.height < 43.5 && !b.matches('.linkbtn, .cp-body')) out.push(`small ${b.className} ${Math.round(r.height)}`); });
        return [...new Set(out)].join('; ');
      });
      check(`${lang} ${width}px${dark ? ' тёмная' : ''} ${name}: всё помещается`, !bad, bad);
      await p.screenshot({ path: `${OUT}/comm-${lang}-${width}${dark ? '-dark' : ''}-${name}.png` });
    }
    await p.context().close();
  } }));
}

// signed-in mode: the database answers through rpc()
async function live() {
  const cfg = "{supabaseUrl:'https://x.supabase.co',supabaseAnonKey:'k',vapidPublicKey:''}";
  const fake = fs.readFileSync(path.join(__dirname, 'fake-supabase.js'), 'utf8');
  const sb = p => p.route(/supabase.*\.js(\?.*)?$/, r => r.fulfill({ contentType: 'application/javascript', body: fake }));
  let p = await open({ config: cfg, before: sb, pets: null });
  await p.evaluate(() => { API.rpc = async () => { throw Object.assign(new Error('Could not find the function public.community_feed in the schema cache'), { code: 'PGRST202' }); }; go('feed'); }); await wait(p, 500);
  check('SQL ещё не запущен: «скоро откроется», без ошибки', /скоро откроется/.test(await text(p)), (await text(p)).slice(0, 200));
  await p.evaluate(() => { API.rpc = async () => { throw new Error('Failed to fetch'); }; CM.items = null; go('feed'); }); await wait(p, 500);
  check('Нет сети: понятный текст и «ещё раз»', /Проверьте интернет/.test(await text(p)));
  await p.evaluate(() => {
    window.calls = [];
    M.me = { id: 'adm', name: 'Админ', email: 'admin@example.com', role: 'owner' };
    API.rpc = async (n, a) => { calls.push([n, a]); if (n === 'is_admin') return true; if (n === 'admin_community') return { posts: 12, posts_7d: 5, comments: 30, banned: [{ id: 'u9', name: 'Спамер', email: 's@example.com' }], items: [{ kind: 'post', id: 'p1', name: 'Анна', email: 'a@example.com', body: '<img src=x onerror="window.__xss=2">Купите корм', has_photo: true, hidden: true, reports: 3, reasons: ['spam', 'scam'], created_at: new Date().toISOString() }] }; if (n === 'admin_community_photo') return 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q=='; return null; };
    AD.who = 'adm'; AD.is = true; AD.checked = true; AD.mfa = 'ok'; AD.tab = 'reports'; adReset(); go('admin');
  }); await wait(p, 600);
  const t = await text(p);
  check('Админ: вкладка «Жалобы · 1» с причиной', /Жалобы · 1/.test(t) && /спам или реклама, обман/.test(t) && /Спамер/.test(t), t.slice(0, 300));
  await p.screenshot({ path: `${OUT}/comm-admin.png`, fullPage: true });
  await p.click('button:has-text("Показать фото")'); await wait(p);
  check('Админ: фото открывается по кнопке', !!(await p.$('img.ad-photo')));
  await p.click('#main button:has-text("Заблокировать автора")'); await wait(p); await p.click('.ask-bg button:has-text("Заблокировать")'); await wait(p, 500);
  check('Админ: блокировка спрашивает подтверждение и уходит в базу', await p.evaluate(() => calls.some(([n, a]) => n === 'admin_community_decide' && a.p_action === 'ban' && a.p_id === 'p1')));
  check('Админ: чужой код не выполняется', !(await p.evaluate(() => window.__xss)));
  await p.context().close();
}

(async () => {
  await new Promise(r => server.listen(0, r)); base = `http://localhost:${server.address().port}`;
  browser = await chromium.launch();
  await Promise.all([demo, layout, live].map(f => f().catch(e => check(`${f.name}: сценарий прошёл до конца`, false, e.message.slice(0, 400)))));
  check('Нет ошибок JavaScript', !errs.length, [...new Set(errs)].join(' | '));
  await browser.close(); server.close();
  for (const [n, ok, d] of res) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? '  — ' + d : ''}`);
  const f = res.filter(r => !r[1]).length; console.log(`\n${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
