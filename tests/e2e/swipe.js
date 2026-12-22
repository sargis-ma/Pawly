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
    await c.addInitScript(() => localStorage.setItem('pawly-swipe', '1'));   // swipes are off by default; the suite tests them turned on
    const p = await c.newPage(); p.on('pageerror', e => errs.push(dev + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.route('**/config.js', r => r.fulfill({body: 'window.PAWLY_CONFIG={}', contentType: 'application/javascript'}));
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.goto('http://localhost:8765/index.html'); await sleep(500);
    await p.evaluate(() => { S.pets = [{id:'a', name:'Лорд', species:'dog'}, {id:'b', name:'Мила', species:'cat'}]; save(); render(); });
    const cdp = await c.newCDPSession(p);
    const W = p.viewportSize().width, H = p.viewportSize().height, mid = 120;   // the title area: no sideways-scrolling rows there
    const view = () => p.evaluate(() => view + (petSel ? ':' + petSel : ''));
    const R = (from, to) => swipe(cdp, from, mid, to, mid);   // horizontal swipe in the lower part of the screen

    const L = () => R(W - 60, W - 60 - W * 0.5), Rt = () => R(60, 60 + W * 0.5);
    await p.click('nav .nav-btn:nth-child(4)'); await sleep(200);     // nav children: brand, Главная, Сервис, Лента, Магазин, Профиль
    await Rt();
    check(`${tag}: на вкладке «Лента» свайп назад ничего не делает`, await view() === 'feed', await view());
    await p.click('nav .nav-btn:nth-child(6)'); await sleep(200);
    await Rt();
    check(`${tag}: на вкладке «Профиль» свайп назад ничего не делает`, await view() === 'profile', await view());
    await p.evaluate(() => go('schedule')); await sleep(300);         // Профиль → «Мои записи»
    await Rt();
    check(`${tag}: «Мои записи» → свайп вправо → Профиль`, await view() === 'profile', await view());
    await L();
    check(`${tag}: свайпа вперёд нет — свайп влево ничего не делает`, await view() === 'profile', await view());
    // «Мои записи» opened from Home (bell) → swipe back still goes to Профиль, its own section
    await p.evaluate(() => go('today')); await sleep(200);
    await p.click(`.topbar button[onclick="go('schedule')"]`); await sleep(300);
    const opened = await view();
    await Rt();
    check(`${tag}: «Мои записи» с Главной (колокольчик) → свайп вправо → снова Главная`, opened === 'schedule' && await view() === 'today', opened + ' → ' + await view());
    // real taps: Профиль → Избранное → swipe back → Профиль; Профиль → Мои питомцы → питомец → back → back
    await p.click('nav .nav-btn:nth-child(6)'); await sleep(300);
    await p.click('text=Избранное'); await sleep(300);
    const fav = await view(); await Rt();
    check(`${tag}: Профиль → Избранное → свайп назад → Профиль`, fav === 'favorites' && await view() === 'profile', fav + ' → ' + await view());
    await p.evaluate(() => go('help')); await sleep(200); await p.evaluate(() => go('favorites')); await sleep(300);
    await Rt();
    check(`${tag}: Помощь → Избранное → свайп назад → Помощь (тот экран, где был)`, await view() === 'help', await view());
    await Rt();
    check(`${tag}: ещё свайп назад → Профиль`, await view() === 'profile', await view());
    // main tabs leave no history: switching tabs and then pressing the phone's back never lands on another tab
    await p.click('nav .nav-btn:nth-child(5)'); await sleep(200);
    await p.click('nav .nav-btn:nth-child(3)'); await sleep(200);
    await p.click('nav .nav-btn:nth-child(4)'); await sleep(300);
    const hs = await p.evaluate(() => [history.state && history.state.i, navIdx, navMax].join());
    check(`${tag}: вкладки не копятся в истории (назад телефона не прыгает по вкладкам)`, hs === '0,0,0', hs);
    await p.evaluate(() => go('profile')); await sleep(200); await p.evaluate(() => go('schedule')); await sleep(200);
    await p.click('nav .nav-btn:nth-child(5)'); await sleep(400);
    const hs2 = await p.evaluate(() => [view, history.state && history.state.i, history.state && history.state.k].join());
    check(`${tag}: из «Мои записи» на вкладку Магазин — история сбрасывается`, hs2 === 'shop,0,shop|', hs2);
    await Rt();
    check(`${tag}: на вкладке «Магазин» свайп назад ничего не делает`, await view() === 'shop', await view());
    await p.click('nav .nav-btn:nth-child(3)'); await sleep(300); await Rt();
    check(`${tag}: на вкладке «Сервис» свайп назад ничего не делает`, await view() === 'services', await view());
    // robustness: even if the browser's entry behind us says Home, swipe back shows the screen you came from
    await p.click('nav .nav-btn:nth-child(6)'); await sleep(300);
    await p.click('text=Избранное'); await sleep(300);
    await p.evaluate(() => { history.back(); }); await sleep(300);   // sneak back to entry 0 …
    await p.evaluate(() => { history.replaceState({pawly:1, i:0, k:'today|', v:'today', p:null}, ''); history.forward(); }); await sleep(400);   // … mark it Home, return
    await p.evaluate(() => go('favorites')); await sleep(300);
    await Rt();
    check(`${tag}: свайп назад не уводит на Главную, даже если браузер помнит Главную`, await view() === 'profile', await view());
    // stale history state after a restart (iPhone can restore it): opening a tab must not get stuck
    await p.evaluate(() => { history.replaceState({pawly:1, i:5, k:'help|', v:'help', p:null}, ''); }); await sleep(100);
    await p.click('nav .nav-btn:nth-child(5)'); await sleep(900);
    await p.click('nav .nav-btn:nth-child(6)'); await sleep(300);
    await p.click('text=Избранное'); await sleep(300);
    await Rt();
    check(`${tag}: после «старой» истории Профиль → Избранное → назад = Профиль`, await view() === 'profile', await view());
    // a pet's page → back to the pets list
    await p.evaluate(() => go('pets')); await sleep(200);
    await p.evaluate(() => go('pets', 'a')); await sleep(300);
    await Rt();
    check(`${tag}: страница питомца → свайп вправо → список питомцев`, await view() === 'pets', await view());
    // a screen that redraws itself (data arrived) while going back must not step back twice and leave Pawly
    await p.evaluate(() => go('today')); await sleep(300); await p.evaluate(() => go('pets', 'a')); await sleep(300);
    await p.evaluate(() => { navBack(); render(); render(); }); await sleep(900);
    check(`${tag}: перерисовка во время «Назад» не выбрасывает из Pawly`, await p.evaluate(() => typeof S === 'object' && view === 'today' && history.state?.i === 0).catch(() => false));
    await p.evaluate(() => { go('pets', 'a'); }); await sleep(300);
    await p.evaluate(() => { navBack(); go('help'); }); await sleep(900);
    const quick = await p.evaluate(() => [view, history.state?.k, navIdx].join());
    check(`${tag}: другой экран сразу после «Назад» остаётся на месте`, quick === 'help,help|,1', quick);
    await p.evaluate(() => go('profile')); await sleep(200);
    await L();
    check(`${tag}: на вкладке свайп влево не открывает другую вкладку`, await view() === 'profile', await view());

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
    await L();
    check(`${tag}: после «Назад» свайп влево ничего не делает`, await view() === 'profile', await view());

    // sheet: swipe right closes it, screen stays
    await p.evaluate(() => go('profile')); await sleep(200);
    await p.evaluate(() => pickDistrict()); await sleep(200);
    await p.screenshot({path: `tests/e2e/out/swipe-${tag}-sheet.png`});
    await swipe(cdp, 40, H * 0.85, 40 + W * 0.5, H * 0.85);
    check(`${tag}: свайп вправо закрывает шторку, экран тот же`, !(await p.evaluate(() => modalOpen())) && await view() === 'profile', await view());
    // phone back button (Android) on a sub-screen with a sheet open: closes the sheet only, then goes back
    await p.evaluate(() => go('help')); await sleep(300);
    await p.evaluate(() => pickDistrict()); await sleep(200);
    await p.goBack({waitUntil: 'commit'}).catch(() => {}); await sleep(400);
    check(`${tag}: кнопка «назад» телефона закрывает шторку, экран тот же`, !(await p.evaluate(() => modalOpen())) && await view() === 'help', await view());
    await p.goBack({waitUntil: 'commit'}).catch(() => {}); await sleep(400);
    check(`${tag}: кнопка «назад» телефона — предыдущий экран`, await view() === 'profile', await view());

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
    // at the first pet, swiping right on Home does nothing (Home is a main tab)
    await swipe(cdp, W * 0.14, car.y, W - 4, car.y, 12, 160);
    check(`${tag}: на Главной свайп вправо ничего не делает`, await view() === 'today', await view());

    // the arrow shows while dragging (on a sub-screen)
    await p.evaluate(() => go('help')); await sleep(200);
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 40, y: mid, id: 1}]});
    for(let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: 40 + i*18, y: mid, id: 1}]});
    await sleep(100);
    await p.screenshot({path: `tests/e2e/out/swipe-${tag}-drag.png`});
    check(`${tag}: при свайпе видна стрелка`, await p.evaluate(() => document.querySelector('.swipe-tip.show.armed') !== null));
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchCancel', touchPoints: []}); await sleep(200);
    check(`${tag}: отмена касания ничего не переключает`, await view() === 'help', await view());
    await c.close();
  }
  { // off by default: a swipe does nothing, the arrow never shows
    const c = await b.newContext({...devices['iPhone 13'], locale: 'ru-RU', serviceWorkers: 'block'});
    const p = await c.newPage(); p.on('pageerror', e => errs.push('off: ' + e.message));
    await p.route('**/config.js', r => r.fulfill({body: 'window.PAWLY_CONFIG={}', contentType: 'application/javascript'}));
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.goto('http://localhost:8765/index.html'); await sleep(500);
    const cdp = await c.newCDPSession(p);
    await p.click('nav .nav-btn:nth-child(6)'); await sleep(200); await p.click('text=Избранное'); await sleep(300);
    await swipe(cdp, 60, 120, 260, 120);
    check('Выключено: свайп ничего не делает', await p.evaluate(() => view) === 'favorites' && !(await p.$('.swipe-tip')), await p.evaluate(() => view));
    await p.goBack({waitUntil: 'commit'}).catch(() => {}); await sleep(400);
    check('Выключено: кнопка «назад» телефона по-прежнему работает', await p.evaluate(() => view) === 'profile', await p.evaluate(() => view));
    await c.close();
  }
  check('Нет ошибок JavaScript', !errs.length, errs.join(' | '));
  await b.close();
  for(const [n, ok, d] of res) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? '  — ' + d : ''}`);
  const f = res.filter(r => !r[1]).length; console.log(`\n${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
