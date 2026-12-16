// Pawly: swipe right = back, swipe left = forward; phone back button; carousel and scrolling unaffected.
// Real touch events through Chrome DevTools. Needs: python3 -m http.server 8765 in the project folder.
// Run: node tests/e2e/swipe.js
const {chromium, devices} = require('playwright');
const res = []; const check = (n, ok, d='') => res.push([n, !!ok, d]);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function swipe(cdp, x0, y0, x1, y1, steps = 10, ms = 220){
  const pt = (x, y) => [{x, y, id: 1, radiusX: 4, radiusY: 4, force: 1}];
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: pt(x0, y0)});
  for(let i = 1; i <= steps; i++){ await sleep(ms / steps); await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: pt(x0 + (x1-x0)*i/steps, y0 + (y1-y0)*i/steps)}); }
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await sleep(450);
}

(async () => {
  const b = await chromium.launch(), errs = [];
  for(const dev of ['iPhone 13', 'iPhone SE']){
    const tag = dev === 'iPhone 13' ? '13' : 'SE';
    const c = await b.newContext({...devices[dev], locale: 'ru-RU', serviceWorkers: 'block'});
    const p = await c.newPage(); p.on('pageerror', e => errs.push(dev + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.route('**/config.js', r => r.fulfill({body: 'window.PAWLY_CONFIG={}', contentType: 'application/javascript'}));
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.goto('http://localhost:8765/index.html'); await sleep(500);
    await p.evaluate(() => { S.pets = [{id:'a', name:'Лорд', species:'dog'}, {id:'b', name:'Мила', species:'cat'}]; save(); render(); });
    const cdp = await c.newCDPSession(p);
    const W = p.viewportSize().width, H = p.viewportSize().height, mid = 120;   // the title area: no sideways-scrolling rows there
    const view = () => p.evaluate(() => view + (petSel ? ':' + petSel : ''));
    const R = (from, to) => swipe(cdp, from, mid, to, mid);   // horizontal swipe in the lower part of the screen

    await p.click('nav .nav-btn:nth-child(5)'); await sleep(200);     // nav children: brand, Главная, Сервис, Магазин, Питомцы, Профиль
    await p.click('nav .nav-btn:nth-child(6)'); await sleep(200);
    const v0 = await view();
    await R(60, 60 + W * 0.5);
    check(`${tag}: свайп вправо — назад (${v0} → питомцы)`, await view() === 'pets', await view());
    await R(60, 60 + W * 0.5);
    check(`${tag}: ещё свайп вправо — Главная`, await view() === 'today', await view());
    await p.screenshot({path: `tests/e2e/out/swipe-${tag}-home.png`});
    await R(W - 60, W - 60 - W * 0.5);
    check(`${tag}: свайп влево — вперёд (питомцы)`, await view() === 'pets', await view());
    await R(W - 60, W - 60 - W * 0.5);
    check(`${tag}: ещё свайп влево — профиль`, await view() === 'profile', await view());
    await R(W - 60, W - 60 - W * 0.5);
    check(`${tag}: дальше вперёд некуда — остаёмся`, await view() === 'profile', await view());

    // short or slow wiggle does nothing
    await swipe(cdp, 100, mid, 130, mid);
    check(`${tag}: короткое движение не переключает`, await view() === 'profile', await view());
    // vertical scroll does nothing
    await swipe(cdp, W/2, H*0.8, W/2 + 40, H*0.3);
    check(`${tag}: прокрутка вверх-вниз не переключает`, await view() === 'profile', await view());

    // sub-page + its «Назад» link keeps forward working
    await p.evaluate(() => go('help')); await sleep(200);
    await p.click('.backlink'); await sleep(300);
    check(`${tag}: кнопка «Назад» возвращает в профиль`, await view() === 'profile', await view());
    await R(W - 60, W - 60 - W * 0.5);
    check(`${tag}: после «Назад» свайп влево снова открывает «Помощь»`, await view() === 'help', await view());

    // sheet: swipe right closes it, screen stays
    await p.evaluate(() => go('profile')); await sleep(200);
    await p.evaluate(() => pickDistrict()); await sleep(200);
    await p.screenshot({path: `tests/e2e/out/swipe-${tag}-sheet.png`});
    await swipe(cdp, 40, H * 0.85, 40 + W * 0.5, H * 0.85);
    check(`${tag}: свайп вправо закрывает шторку, экран тот же`, !(await p.evaluate(() => modalOpen())) && await view() === 'profile', await view());
    // phone back button (Android) with a sheet open: closes the sheet only
    await p.evaluate(() => pickDistrict()); await sleep(200);
    await p.goBack({waitUntil: 'commit'}).catch(() => {}); await sleep(400);
    check(`${tag}: кнопка «назад» телефона закрывает шторку, экран тот же`, !(await p.evaluate(() => modalOpen())) && await view() === 'profile', await view());
    await p.goBack({waitUntil: 'commit'}).catch(() => {}); await sleep(400);
    check(`${tag}: кнопка «назад» телефона — предыдущий экран`, await view() === 'help', await view());

    // pet carousel on Home: swiping it flips pets, not screens
    await p.evaluate(() => go('today')); await sleep(300);
    const car = await p.$eval('#petCar', e => { e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return {y: r.top + r.height/2}; });
    await swipe(cdp, W * 0.86, car.y, 4, car.y, 12, 160);
    await sleep(500);
    const idx1 = await p.evaluate(() => todayIdx);
    check(`${tag}: карусель листается влево, экран не меняется`, idx1 === 1 && await view() === 'today', `pet ${idx1}, ${await view()}`);
    await swipe(cdp, W * 0.14, car.y, W - 4, car.y, 12, 160);
    await sleep(500);
    const idx0 = await p.evaluate(() => todayIdx);
    check(`${tag}: карусель листается обратно вправо, экран не меняется`, idx0 === 0 && await view() === 'today', `pet ${idx0}, ${await view()}`);
    // at the first pet, swiping right on the carousel goes back to the previous screen
    await swipe(cdp, W * 0.14, car.y, W - 4, car.y, 12, 160);
    check(`${tag}: на первом питомце свайп вправо — назад`, await view() !== 'today', await view());

    // the arrow shows while dragging
    await p.evaluate(() => go('profile')); await sleep(200);
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 40, y: mid, id: 1}]});
    for(let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: 40 + i*18, y: mid, id: 1}]});
    await sleep(100);
    await p.screenshot({path: `tests/e2e/out/swipe-${tag}-drag.png`});
    check(`${tag}: при свайпе видна стрелка`, await p.evaluate(() => document.querySelector('.swipe-tip.show.armed') !== null));
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchCancel', touchPoints: []}); await sleep(200);
    check(`${tag}: отмена касания ничего не переключает`, await view() === 'profile', await view());
    await c.close();
  }
  check('Нет ошибок JavaScript', !errs.length, errs.join(' | '));
  await b.close();
  for(const [n, ok, d] of res) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? '  — ' + d : ''}`);
  const f = res.filter(r => !r[1]).length; console.log(`\n${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
