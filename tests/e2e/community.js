// Pawly community («Лента»): the animals on the fence, posts, comments, paws, rules, reports, blocking, lost pets, admin tab.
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
async function member() {   // signed in, rules accepted, «Лента» is open
  const p = await open();
  await p.evaluate(() => { const u = { id: 'me', name: 'Анна Петросян', email: 'anna@example.com', role: 'owner' }; M.me = u; LocalAPI.me = () => u; CommLocal.db().members.me = { rules: true }; go('feed'); }); await wait(p);
  return p;
}
const submit = async p => { await p.evaluate(() => document.getElementById('frm').requestSubmit()); await wait(p, 900); };

// a guest: the fence, reading, the way to the first post
async function guest() {
  const p = await open();
  await feedTab(p); await wait(p);
  let t = await text(p);
  check('Лента открывается из нижнего меню, видны публикации', /Сообщество/.test(t) && (await p.locator('.cp').count()) === 6, t.slice(0, 100));
  check('Нет непереведённых ключей', !/\bcm\.|nav\.feed/.test(t + await p.evaluate(() => document.body.innerText)));
  await p.click('.chip:has-text("Пропал питомец")'); await wait(p);
  check('Тема «Пропал питомец» оставляет только поиски', (await p.locator('.cp').count()) === 1 && /Персик/.test(await text(p)));
  await p.click('.chip:has-text("Все")'); await wait(p);

  // the animals on the fence
  const say = () => p.innerText('.cm-say');
  const first = await say();
  check('На заборчике пять зверей, первый — питомец хозяина и спрашивает о нём', (await p.locator('.cm-pet').count()) === 5 && await p.getAttribute('.cm-pet.on', 'data-sp') === 'dog' && /\?/.test(first), first);
  await p.click('.cm-pet[data-sp=rabbit]'); await wait(p);
  const second = await say();
  check('Нажал на другого: у него свой вопрос', second !== first && /\?/.test(second) && await p.getAttribute('.cm-pet[data-sp=rabbit]', 'aria-pressed') === 'true', second);
  await p.click('.cm-pet[data-sp=rabbit]'); await wait(p, 200);
  const word = await say(); await wait(p, 1300);
  check('Погладил ещё раз: сначала говорит своё слово, потом снова вопрос', word !== second && await say() === second, word);

  // a guest reads, but writing asks for an account and then for the rules
  await p.click('[data-post="demo-p2"] .cp-open'); await wait(p, 700);
  check('Гость читает публикацию и комментарии', await view(p) === 'post:demo-p2' && /морковка/.test(await text(p)));
  check('Гостю вместо поля предлагают войти', /Войти и ответить/.test(await text(p)));
  await p.click('.backlink'); await wait(p, 700);
  check('«Назад» из публикации возвращает в ленту', await view(p) === 'feed');
  await p.click('.cm-fence .btn.primary'); await wait(p);
  check('Написать без аккаунта: сначала регистрация', /Пароль/.test(await modal(p)));
  await signUp(p, 'Анна Петросян', 'anna@example.com');
  check('После входа: правила сообщества', /Правила сообщества/.test(await modal(p)));
  await p.click('#modal button:has-text("Принять")'); await wait(p, 600);
  check('После правил сразу форма публикации', /Новая публикация/.test(await modal(p)));
  check('«Где пропал» скрыто для обычной темы', !(await p.isVisible('#cmDist')));
  await submit(p);
  check('Пустую публикацию не отправить', /Новая публикация/.test(await modal(p)) && await p.evaluate(() => CommLocal.db().posts.length) === 6);
  await p.fill('#frm [name=text]', 'Черновик про прогулку'); await p.evaluate(() => closeModal()); await wait(p);
  await p.click('.cm-fence .btn.primary'); await wait(p, 600);
  check('Случайно закрыл форму: текст сохранился', await p.inputValue('#frm [name=text]') === 'Черновик про прогулку');
  await p.context().close();
}

// my own posts: a photo, touches, a question of the day
async function posts() {
  const p = await member(); let t;
  await p.click('.cm-fence .btn.primary'); await wait(p, 500);
  const jpg = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); for (let i = 0; i < 3000; i++) { x.fillStyle = `hsl(${i * 7 % 360} 70% 50%)`; x.fillRect(Math.random() * 1600, Math.random() * 1200, 60, 60); } return c.toDataURL('image/jpeg', .95).split(',')[1]; });
  await p.setInputFiles('#photoIn', { name: 'dog.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await wait(p, 900);
  check('Фото видно в форме целиком, есть «Заменить» и «Убрать»', await p.evaluate(() => document.getElementById('photoPrev').classList.contains('has')) && await p.isVisible('#photoDel'));
  await p.fill('#frm [name=text]', XSS + ' Привет всем'); await p.click('#frm .chk:has(input[name=pet][value=b])');
  await submit(p);
  t = await text(p);
  const mine = await p.evaluate(() => commList()?.items[0]);
  check('Публикация с фото появилась первой', await view(p) === 'feed' && mine?.mine && mine.has_photo && /Привет всем/.test(t), JSON.stringify(mine));
  check('…и сразу видна на экране целиком сверху', await p.evaluate(id => { const r = document.querySelector(`[data-post="${id}"]`).getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }, mine.id));
  check('Имя показано как «Анна П.», без фамилии и почты', mine?.author === 'Анна П.' && !/Петросян|anna@/.test(t), mine?.author);
  await wait(p, 500);
  const ph = await p.evaluate(id => { const i = document.querySelector(`[data-cph="${id}"] img`); return i ? [i.naturalWidth, CM.photos[id].length] : null; }, mine.id);
  check('Фото загрузилось и сжато до лимита базы', ph && ph[0] > 0 && ph[1] <= 260000, ph);
  check('Пропорции фото сохранены, место под него известно заранее', mine.photo_ratio === 1.33, mine.photo_ratio);
  check('Код в тексте и кличке не выполняется', !(await p.evaluate(() => window.__xss)));

  // one tap on a photo opens the post, two quick taps give a paw
  await p.evaluate(id => document.querySelector(`[data-post="${id}"] .cp-photo`).scrollIntoView({ block: 'center' }), mine.id); await wait(p);
  const at = await p.evaluate(id => { const b = document.querySelector(`[data-post="${id}"] .cp-photo`).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, mine.id);
  await p.touchscreen.tap(...at); await wait(p, 60); await p.touchscreen.tap(...at); await wait(p, 500);
  check('Двойное касание фото: лапа, лента на месте', await p.getAttribute(`[data-like="${mine.id}"]`, 'aria-pressed') === 'true' && await view(p) === 'feed', await view(p));
  const y = await p.evaluate(() => scrollY);
  await p.touchscreen.tap(...at); await wait(p, 1100);
  check('Одно касание: открывается публикация', await view(p) === 'post:' + mine.id, await view(p));
  await p.click('.backlink'); await wait(p, 900);
  check('«Назад»: лента на том же месте', Math.abs(await p.evaluate(() => scrollY) - y) < 3, `${y} → ${await p.evaluate(() => scrollY)}`);

  // a question of the day: the answer carries it, and others can answer the same
  await p.evaluate(() => scrollTo(0, 0)); await p.click('.cm-pet[data-sp=dog]'); await p.click('.cm-say'); await wait(p, 600);
  const asked = (await p.innerText('#cmAsks')).trim();
  check('Ответ на вопрос дня: он виден в форме', /Барни/.test(asked) && await p.isVisible('#cmNoQ'), asked);
  await p.fill('#frm [name=text]', 'Отвечаем на вопрос'); await submit(p);
  const answer = await p.evaluate(() => { const x = commList().items[0]; return { id: x.id, prompt: x.prompt, shown: document.querySelector(`[data-post="${x.id}"] .cp-q`)?.innerText, q: x.prompt && t('cm.q.' + x.prompt) }; });
  check('…и остаётся на карточке, без клички чужого питомца', answer.prompt && answer.shown === answer.q, JSON.stringify(answer));
  await p.evaluate(id => document.querySelector(`[data-post="${id}"] .cp-q`).click(), answer.id); await wait(p, 600);
  check('Нажал на вопрос в карточке: можно ответить на него же', (await p.innerText('#cmAsks')).trim() === asked);
  await p.click('#cmNoQ'); await wait(p, 200);
  check('Вопрос можно убрать', !(await p.isVisible('#cmNoQ')) && (await p.innerText('#cmAsks')).trim() !== asked);
  await p.evaluate(() => closeModal()); await wait(p);

  await p.click('[data-like="demo-p3"]'); await wait(p);
  const like = () => p.evaluate(() => CommLocal.db().posts.find(x => x.id === 'demo-p3').likes.length);
  check('Лапа ставится, рядом появляется мордочка моего питомца', await like() === 8 && await p.getAttribute('[data-like="demo-p3"]', 'aria-pressed') === 'true' && await p.evaluate(() => commFind('demo-p3').fans[0]) === 'dog');
  await p.click('[data-like="demo-p3"]'); await wait(p);
  check('…и снимается', await like() === 7);

  await p.context().close();
}

// comments, reports, blocking
async function talk() {
  const p = await member();
  // «Сообщить хозяину» goes straight to the field; a ready phrase only fills it
  await p.click('[data-post="demo-p1"] .cp-help .btn'); await wait(p, 900);
  check('«Сообщить хозяину»: публикация открыта, курсор в поле', await view(p) === 'post:demo-p1' && await p.evaluate(() => document.activeElement.id) === 'cmIn', await view(p));
  await p.click('.cc-quick .chip'); await wait(p);
  check('Готовая фраза попадает в поле, но сама не отправляется', (await p.inputValue('#cmIn')).length > 3 && await p.evaluate(() => CommLocal.db().comments.filter(c => c.post_id === 'demo-p1').length) === 1, await p.inputValue('#cmIn'));
  await p.evaluate(() => { document.getElementById('cmIn').value = ''; delete CM.draft['demo-p1']; }); await p.click('.backlink'); await wait(p, 700);

  // back pressed while the card is still opening
  await p.evaluate(() => { commGo('demo-p3'); setTimeout(() => commBack(), 60); }); await wait(p, 900);
  check('«Назад» посреди анимации: лента цела, ничего не осталось от перехода', await view(p) === 'feed' && await p.evaluate(() => !document.querySelector('[style*="view-transition-name: cm-card"]') && !CL.moving), await view(p));

  // comment: typing survives a refresh of the screen
  await p.click('[data-post="demo-p2"] .cp-open'); await wait(p, 700);
  await p.click('#cmIn'); await p.keyboard.type('Наш тоже ' ); await p.evaluate(() => render()); await p.keyboard.type('грыз ' + XSS);
  check('Обновление экрана не прерывает набор', (await p.inputValue('#cmIn')).startsWith('Наш тоже грыз'), await p.inputValue('#cmIn'));
  await p.click('.cc-send'); await wait(p, 700);
  check('Комментарий появился с мордочкой питомца, поле очистилось', (await p.locator('.cc').count()) === 3 && !!(await p.$('.cc.mine .sph-dog')) && await p.inputValue('#cmIn') === '' && !(await p.evaluate(() => window.__xss)));
  check('…готовые фразы больше не предлагаются, новый комментарий и поле видны', !(await p.isVisible('.cc-quick')) && await p.evaluate(() => { const c = document.querySelector('.cc.mine').getBoundingClientRect(), f = document.getElementById('cmIn').getBoundingClientRect(); return c.top > 0 && f.bottom < innerHeight; }));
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

  await p.context().close();
}

// a lost pet: written, found, deleted
async function lostPet() {
  const p = await member();
  await p.click('.chip:has-text("Пропал питомец")'); await wait(p); await p.click('.cm-fence .btn.primary'); await wait(p, 600);
  check('Из темы «Пропал» форма открывается с этой темой и районом', await p.isVisible('#cmDist') && await p.evaluate(() => document.getElementById('frm').topic.value) === 'lost');
  await p.fill('#frm [name=text]', 'Убежал во дворе'); await p.click('#frm .chk:has(input[name=pet][value=a])'); await submit(p);
  const lost = await p.evaluate(() => commList().items[0].id);
  await p.click(`[data-post="${lost}"] .cp-dots`); await wait(p); await p.click('#modal button:has-text("Питомец уже дома")'); await wait(p);
  check('Отметка «Уже дома», питомец улыбается', /Уже дома/.test(await p.innerText(`[data-post="${lost}"]`)) && await p.isVisible(`[data-post="${lost}"] .cp-h .smile`));
  await wait(p, 2300);
  check('Бумажные конфетти разлетелись и убраны', (await p.locator('.cm-fx').count()) === 0);
  await p.click('.chip:has-text("Мои")'); await wait(p);
  check('«Мои»: только мои публикации', (await p.locator('.cp').count()) === 1);
  await p.click(`[data-post="${lost}"] .cp-open`); await wait(p, 700); await p.click('.cp .cp-dots'); await wait(p); await p.click('#modal .menu-item.danger'); await wait(p); await p.click('.ask-bg button:has-text("Удалить")'); await wait(p, 700);
  check('Удалил публикацию: снова лента, её нет', await view(p) === 'feed' && !(await p.$(`[data-post="${lost}"]`)), await view(p));

  // deleting the account removes what the person wrote
  await p.evaluate(async () => { const id = await commCall('community_add_post', { p_topic: 'moment', p_text: 'Останется ли это?', p_pet_name: '', p_pet_species: '', p_district: '' }); window.kept = CommLocal.db().posts.some(x => x.id === id); await API.deleteAccount(); });
  check('Удаление аккаунта удаляет публикации', await p.evaluate(() => kept && CommLocal.db().posts.length === 6));
  await p.context().close();
}

// ways in and out, an empty feed, motion off
async function ways() {
  // pets are reachable without their own tab
  const p = await open();
  await p.click('nav .nav-btn:has-text("Главная")'); await wait(p); await p.evaluate(() => go('pets', 'a')); await wait(p); await p.click('.hero-back'); await wait(p);
  check('Главная → питомец → назад = Главная', await view(p) === 'today', await view(p));
  await p.click('nav .nav-btn:has-text("Профиль")'); await wait(p); await p.click('#main >> text=Мои питомцы'); await wait(p);
  check('Профиль → «Мои питомцы» открывает список', await view(p) === 'pets', await view(p));
  await p.click('.backlink'); await wait(p);
  check('…и «Назад» возвращает в Профиль', await view(p) === 'profile', await view(p));
  await p.context().close();

  const q = await open({ url: '/index.html?post=demo-p1' });
  check('Ссылка ?post= открывает публикацию, адрес чистый', await view(q) === 'post:demo-p1' && !/post=/.test(q.url()), await view(q));
  await q.click('.backlink'); await wait(q, 700);
  check('…«Назад» ведёт в ленту', await view(q) === 'feed');
  await q.evaluate(() => go('post', 'gone')); await wait(q);
  check('Удалённая публикация: понятное сообщение', /больше нет/.test(await text(q)));
  await q.evaluate(() => { CommLocal.db().posts = []; CM.lists = {}; go('feed'); }); await wait(q, 500);
  check('Пустая лента: кот спит, понятно, с чего начать', /Здесь пока тихо/.test(await text(q)) && !!(await q.$('.cm-note-h.nap')) && await q.isVisible('.cm-fence .btn.primary'));
  await q.click('.cm-note-h'); await wait(q, 200);
  check('…и просыпается, если его тронуть', !(await q.$('.cm-note-h.nap')));
  await q.context().close();

  // motion off in the system: everything is in place at once and nothing flies
  const m = await open({ reducedMotion: 'reduce', before: p => p.addInitScript(() => { window.flew = 0; new MutationObserver(l => l.forEach(x => x.addedNodes.forEach(n => { if (n.classList?.contains('cm-fx')) flew++; }))).observe(document, { childList: true, subtree: true }); }) });
  await m.evaluate(() => { const u = { id: 'me', name: 'Анна П.', email: 'a@example.com', role: 'owner' }; M.me = u; LocalAPI.me = () => u; go('feed'); }); await wait(m, 400);
  await m.evaluate(() => { commLike('demo-p3', document.querySelector('[data-like="demo-p3"]')); commPawAt('demo-p3', 100, 100); commParty('demo-p1'); }); await wait(m, 200);
  check('«Меньше движения»: звери на месте сразу, ничего не летает', await m.evaluate(() => getComputedStyle(document.querySelector('[data-post="demo-p4"] .cp-h .sph')).transform === 'none' && !flew && !document.getAnimations().some(a => a.playState === 'running' && (a.transitionProperty || 'transform') === 'transform')), await m.evaluate(() => flew + ' ' + document.getAnimations().map(a => a.animationName || a.transitionProperty || a.id).join()));
  await m.context().close();
}

async function layout() {
  await Promise.all(['ru', 'en', 'hy'].map(async lang => { for (const width of [320, 375, 1280]) for (const dark of width === 375 ? [0, 1] : [0]) {
    const p = await open({ viewport: { width, height: width > 1000 ? 900 : 740 }, isMobile: width < 1000, hasTouch: width < 1000, deviceScaleFactor: 1 });
    await p.evaluate(([l, d]) => { S.settings.theme = d ? 'dark' : 'light'; applyTheme(); setLanguage(l); go("feed"); }, [lang, dark]); await wait(p, 400);
    for (const [name, act] of [['feed', () => { }], ['post', () => go('post', 'demo-p2')], ['settings', () => { go('feed'); commSettings(); }], ['form', () => { closeModal(); commForm({ topic: 'lost' }); }]]) {
      await p.evaluate(act); await wait(p, 450);
      const bad = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth - innerWidth; const out = over > 1 ? ['page +' + over] : [];
        document.querySelectorAll('nav .nav-btn').forEach(b => { if (b.scrollWidth > b.clientWidth + 1) out.push('nav ' + b.innerText); });
        const root = document.querySelector('#modal.open') || document.getElementById('main');
        root.querySelectorAll('button,textarea,select,[role=button]').forEach(b => { const r = b.getBoundingClientRect(); const box = b.closest('.cm-hero,.card')?.getBoundingClientRect() || { left: 0, right: innerWidth }; if (r.width && !b.closest('.chips,.cc-quick') && (r.right > box.right + 1 || r.left < box.left - 1)) out.push('cut ' + b.className); if (r.width && r.height < 43.5 && !b.matches('.linkbtn')) out.push(`small ${b.className} ${Math.round(r.height)}`); });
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
  await p.evaluate(() => { API.rpc = async () => { throw new Error('Failed to fetch'); }; CM.lists = {}; go('feed'); }); await wait(p, 500);
  check('Нет сети: понятный текст и «ещё раз»', /Проверьте интернет/.test(await text(p)));

  // a small server: 20 posts, pages of 15, the first version of community.sql (no species, no community_new) until told otherwise
  await p.evaluate(() => {
    const at = m => new Date(Date.now() - m * 60000).toISOString(), post = i => ({ id: 'p' + i, author: 'Анна П.', author_role: 'owner', topic: 'moment', body: 'Публикация ' + i, pet_name: '', pet_species: 'cat', district: '', solved: false, hidden: false, has_photo: false, mine: false, likes: 0, liked: false, comments: 0, created_at: at(i * 10) });
    const db = window.db = { posts: Array.from({ length: 20 }, (_, i) => post(i + 1)), comments: [], fresh: 0, old: true }; window.calls = []; window.post = post;
    M.me = { id: 'me', name: 'Саркис Т.', email: 's@example.com', role: 'owner' }; S.pets = [{ id: 'a', name: 'Барни', species: 'dog' }];
    API.rpc = async (n, a) => {
      calls.push([n, a]);
      if (db.old && (n === 'community_new' || ['p_species', 'p_prompt', 'p_ratio'].some(k => k in a))) throw Object.assign(new Error(`Could not find the function public.${n} in the schema cache`), { code: 'PGRST202' });
      if (n === 'community_feed') return structuredClone(a.p_id ? db.posts.filter(x => x.id === a.p_id) : db.posts.filter(x => !a.p_before || x.created_at < a.p_before).slice(0, 15));
      if (n === 'community_comments_of') return structuredClone(db.comments);
      if (n === 'community_new') return db.fresh;
      if (n === 'community_me') return { rules: true, banned: false, notify: true, blocked: [] };
      if (n === 'community_add_comment') { db.comments.push({ id: 'c' + db.comments.length, author: 'Саркис Т.', author_role: 'owner', species: '', body: a.p_text, mine: true, by_author: false, hidden: false, created_at: at(0) }); return 'c' + (db.comments.length - 1); }
      return null;
    };
    Object.assign(CM, { lists: {}, err: '' }); go('feed');
  }); await wait(p, 500);
  check('Лента с сервера: первая страница', (await p.locator('.cp').count()) === 15, await p.locator('.cp').count());
  await p.click('[data-like="p1"]'); await wait(p, 300);
  check('Старая версия SQL: лапа всё равно ставится', await p.getAttribute('[data-like="p1"]', 'aria-pressed') === 'true' && await p.evaluate(() => calls.some(([n, a]) => n === 'community_like' && !('p_species' in a))));
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await wait(p, 600);
  check('Дошёл до низа: следующая страница пришла сама, без повторов', await p.evaluate(() => { const ids = [...document.querySelectorAll('.cp')].map(c => c.dataset.post); return ids.length === 20 && new Set(ids).size === 20; }), await p.locator('.cp').count());

  // somebody publishes while the feed is open
  await p.evaluate(() => { db.old = false; db.fresh = 2; scrollTo(0, 300); return commCheckNew(); }); await wait(p, 200);
  check('Новые публикации: кнопка сверху, лента не прыгает', /2 новые публикации/.test(await p.innerText('#cmNews')) && (await p.locator('.cp').count()) === 20 && await p.evaluate(() => scrollY) === 300, await p.innerText('#cmNews'));
  await p.evaluate(() => { db.posts.unshift({ ...post(0), body: 'Совсем новая' }); db.fresh = 0; }); await p.click('#cmNews'); await wait(p, 900);
  check('…нажал: они появились, кнопка исчезла', /Совсем новая/.test(await p.innerText('.cp')) && !(await p.isVisible('#cmNews')) && await p.evaluate(() => scrollY) < 5);
  await p.evaluate(() => { db.fresh = 1; go('today'); return commPeek(); }); await wait(p, 200);
  check('На другом экране: точка у «Ленты», и её слышно', !!(await p.$('.nav-dot')) && /есть новое/.test(await p.getAttribute('.nav-btn:has(.nav-dot)', 'aria-label') || ''));
  await feedTab(p); await wait(p, 400);
  check('…открыл ленту: точка погасла', !(await p.$('.nav-dot')));

  // a new comment comes while someone is typing
  await p.click('[data-post="p1"] .cp-open'); await wait(p, 700); await p.click('#cmIn'); await p.keyboard.type('Пишу и не ме');
  await p.evaluate(() => { db.comments.push({ id: 'x1', author: 'Мари Б.', author_role: 'owner', species: 'cat', body: 'Пришло само', mine: false, by_author: false, hidden: false, created_at: new Date().toISOString() }); commBeats = 0; commBeat(); }); await wait(p, 300);
  await p.keyboard.type('шает');
  check('Чужой комментарий появился сам, набор не прервался', /Пришло само/.test(await text(p)) && await p.inputValue('#cmIn') === 'Пишу и не мешает', await p.inputValue('#cmIn'));
  await p.click('.cc-send'); await wait(p, 700);
  check('Комментарий ушёл с видом питомца', await p.evaluate(() => calls.some(([n, a]) => n === 'community_add_comment' && a.p_species === 'dog')) && (await p.locator('.cc').count()) === 2);
  check('В вызовах сообщества нет почты и id человека', !(await p.evaluate(() => JSON.stringify(calls.filter(([n]) => n.startsWith('community_'))))).match(/example\.com|"me"/));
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
  await Promise.all([guest, posts, talk, lostPet, ways, layout, live].map(f => f().catch(e => check(`${f.name}: сценарий прошёл до конца`, false, e.message.slice(0, 400)))));
  check('Нет ошибок JavaScript', !errs.length, [...new Set(errs)].join(' | '));
  await browser.close(); server.close();
  for (const [n, ok, d] of res) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? '  — ' + d : ''}`);
  const f = res.filter(r => !r[1]).length; console.log(`\n${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
