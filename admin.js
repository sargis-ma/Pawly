/* Pawly: admin panel inside the app (Профиль → «Админ-панель»).
 * It appears only for a separate admin account (supabase/admin.sql → app_admins), never for the
 * owner's personal account. Whether an account is admin is asked from the database (is_admin()),
 * and every number and button calls an admin_* function that refuses anyone else.
 * Russian only: it is the owner's tool. */
const AD = {tab: 'overview', stats: null, apps: null, appsAll: false, partners: null, masters: null, users: null, q: '', busy: new Set(), who: null, is: false, mfa: null};
ICONS.refresh = '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>';
// is the signed-in account an admin? asked once per account, then the screen re-renders
function amAdmin(){
  if(!LIVE || !M.me) return false;
  if(AD.who !== M.me.id){
    AD.who = M.me.id; AD.is = false; AD.checked = false; AD.mfa = null; adReset();
    API.rpc('is_admin').then(v => v, () => false).then(v => { if(AD.who === M.me?.id){ AD.is = !!v; AD.checked = true; if(AD.is || view === 'admin') render(); } });
  }
  return AD.is;
}
function adReset(){ AD.stats = AD.apps = AD.partners = AD.masters = AD.users = AD.journal = AD.comm = null; }
function adNeed(key, fn){
  if(AD[key] != null) return AD[key];
  if(!AD.busy.has(key)){
    AD.busy.add(key);
    fn().then(v => v ?? [], async e => { if(await adSessionGone(e)) return {error: adErr(e)}; if(/mfa required/.test(e?.message || '')){ AD.mfa = null; AD.forceCode = true; } return {error: adErr(e)}; })
      .then(v => { AD[key] = v; AD.busy.delete(key); if(view === 'admin' || view === 'profile') render(); });
  }
  return null;
}
// «permission denied for function admin_…» is what the database answers a signed-out visitor:
// the session ended while the panel was open. Then ask to sign in again (no error report);
// with a live session it would be a real problem, so it is reported as before.
async function adSessionGone(e){
  if(/permission denied for function/.test(e?.message || '') && !(await API.uid().catch(() => null))){ mkSessionEnded(); return true; }
  console.error(e); return false;
}
const adErr = e => {
  const m = String(e?.message || e || '');
  if(/permission denied for function/.test(m)) return 'Вход в аккаунт закончился. Войдите снова.';
  if(/not admin/.test(m)) return 'У этого аккаунта нет прав админа.';
  if(/mfa required/.test(m)) return 'Нужен код из приложения. Откройте админ-панель ещё раз.';
  if(/Could not find the function/.test(m) && /community/.test(m)) return 'Сначала запустите supabase/community.sql в Supabase.';
  if(/Could not find the function|does not exist|PGRST202/.test(m)) return 'Сначала запустите supabase/admin.sql в Supabase.';
  if(/no user/.test(m)) return 'Нет аккаунта с такой почтой. Пусть клиника сначала зарегистрируется в Pawly этой почтой.';
  if(/is master/.test(m)) return 'Это аккаунт мастера. Сначала снимите роль мастера во вкладке «Мастера».';
  if(/is company/.test(m)) return 'Это аккаунт компании, мастером его сделать нельзя.';
  if(/kinds/.test(m)) return 'Выберите хотя бы один вид.';
  if(/\bname\b/.test(m)) return 'Укажите название.';
  if(/state/.test(m)) return 'Эту заявку уже рассмотрели.';
  return 'Не получилось. Проверьте интернет и попробуйте ещё раз.';
};
async function adRun(fn, okMsg){
  try { await fn(); adReset(); if(okMsg) toast(okMsg); render(); return true; }
  catch(e){ if(await adSessionGone(e)) return false; if(/mfa required/.test(e?.message || '')){ AD.mfa = null; AD.forceCode = true; render(); } toast(adErr(e)); return false; }
}
function setAdTab(k){ AD.tab = k; if(k === 'overview') AD.stats = null; render(); window.scrollTo(0, 0); }
const adErrorCard = msg => `<div class="card empty"><div class="e">${ic('alert')}</div><p>${esc(msg)}</p><button class="btn" onclick="adReset();render()">${t('common.tryAgain')}</button></div>`;
const adDate = s => s ? new Date(s).toLocaleDateString('ru-RU', {day: 'numeric', month: 'short', year: 'numeric'}) : '—';
const adWhen = s => s ? new Date(s).toLocaleString('ru-RU', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—';
const adPhone = p => { const d = String(p || '').replace(/[^\d]/g, ''); return d ? `<a href="tel:+${d}">${esc(p)}</a> · <a href="https://wa.me/${d}" target="_blank" rel="noopener">WhatsApp</a>` : '<span class="muted">нет телефона</span>'; };
// entry in Profile, only for the admin account
function adminEntry(){
  if(!amAdmin()) return '';
  const st = AD.stats && !AD.stats.error ? AD.stats : null, n = st ? st.apps_pending : 0;
  return `<div class="card tone-lav" style="margin-bottom:16px"><div class="list"><div class="li click" onclick="go('admin')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')go('admin')">
    <div class="ic">${icon('key')}</div><div class="grow"><div class="t">Админ-панель</div><div class="muted sm">Статистика, заявки мастеров, партнёры</div></div>${n ? `<span class="badge">${n}</span>` : ''}<span class="muted">›</span></div></div></div>`;
}

/* ---------- second factor: a 6-digit code from an authenticator app, again every 12 hours ----------
 * The database refuses every admin_* call without it (supabase/admin.sql → admin_guard), this only shows the steps. */
const MFA_HOURS = 12;
async function adMfaCheck(){
  try {
    await API.init(); const mfa = API.sb.auth.mfa;
    const [{data: aal}, {data: f}] = await Promise.all([mfa.getAuthenticatorAssuranceLevel(), mfa.listFactors()]);
    const fresh = !AD.forceCode && aal?.currentLevel === 'aal2' && (aal.currentAuthenticationMethods || []).some(m => m.method === 'totp' && m.timestamp * 1000 > Date.now() - MFA_HOURS * 36e5);
    const totp = (f?.totp || []).find(x => x.status === 'verified');
    AD.mfa = fresh ? 'ok' : totp ? {need: 'code', factorId: totp.id} : {need: 'enroll'};
  } catch(e){ console.error(e); AD.mfa = {need: 'error'}; }
  render();
}
async function adEnroll(){
  try {
    await API.init(); const mfa = API.sb.auth.mfa;
    const {data: f} = await mfa.listFactors();   // forget half-finished attempts
    for(const x of (f?.all || []).filter(x => x.status !== 'verified')) await mfa.unenroll({factorId: x.id});
    const {data, error} = await mfa.enroll({factorType: 'totp', friendlyName: 'Pawly admin ' + new Date().toISOString().slice(0, 10)});
    if(error) throw error;
    AD.mfa = {need: 'enroll', factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret}; render();
  } catch(e){ console.error(e); toast('Не получилось начать. Проверьте, что в Supabase включена двухфакторная защита (TOTP).'); }
}
async function adVerify(f){
  const code = f.code.value.replace(/\D/g, ''), btn = f.querySelector('button.primary');
  if(code.length !== 6) return toast('Введите 6 цифр из приложения');
  btn.disabled = true; btn.classList.add('busy');
  try {
    await API.init(); const {error} = await API.sb.auth.mfa.challengeAndVerify({factorId: AD.mfa.factorId, code});
    if(error) throw error;
    AD.mfa = null; AD.forceCode = false; adReset(); toast('Готово, админка открыта'); render();
  } catch(e){ console.error(e); toast('Код не подошёл. Введите новый код из приложения.'); btn.disabled = false; btn.classList.remove('busy'); f.code.value = ''; f.code.focus(); }
}
function adMfaCard(){
  if(AD.mfa == null){ adMfaCheck(); return loadingCard(); }
  const m = AD.mfa, codeForm = label => `<form class="ad-code-form" onsubmit="event.preventDefault();adVerify(this)">
      <label class="fld"><span>${label}</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" required></label>
      <button class="btn primary">Подтвердить</button></form>`;
  if(m.need === 'code') return `<div class="card ad-mfa"><div class="e">${ic('lock')}</div><h2>Код из приложения</h2>
    <p class="muted">Откройте Google Authenticator (или другое приложение для кодов) и введите 6 цифр для Pawly. Код спрашивается раз в ${MFA_HOURS} часов.</p>${codeForm('Код')}</div>`;
  if(m.need === 'enroll' && m.qr) return `<div class="card ad-mfa"><h2>Шаг 2. Отсканируйте QR-код</h2>
    <p class="muted">В Google Authenticator нажмите «+» → «Сканировать QR-код». Если сканировать нечем (вы на этом же телефоне), выберите «Ввести ключ» и вставьте ключ ниже.</p>
    <img class="ad-qr" src="${esc(m.qr)}" alt="QR-код для приложения с кодами">
    <p class="sm">Ключ: <code class="ad-secret">${esc(m.secret)}</code> <button class="btn sm ghost" onclick="navigator.clipboard.writeText('${esc(m.secret)}').then(() => toast('Ключ скопирован'))">Копировать</button></p>
    ${codeForm('Шаг 3. Введите 6 цифр, которые показало приложение')}</div>`;
  if(m.need === 'enroll') return `<div class="card ad-mfa"><div class="e">${ic('lock')}</div><h2>Включите защиту админки</h2>
    <p>Админка открывается только с <b>кодом из телефона</b>, а не только с паролем. Даже если кто-то узнает ваш пароль или войдёт в почту, без вашего телефона он в админку не попадёт.</p>
    <p class="muted"><b>Шаг 1.</b> Установите на телефон бесплатное приложение <b>Google Authenticator</b> (App Store / Google Play). Потом нажмите кнопку.</p>
    <button class="btn primary" onclick="adEnroll()">Подключить код</button></div>`;
  return adErrorCard('Не получилось проверить защиту. Проверьте интернет.');
}

function vAdmin(){
  const back = backBtn(t('profile.back'), 'profile');
  if(M.me === undefined) return back + loadingCard();
  if(!LIVE || !M.me) return back + `<div class="card empty"><div class="e">${ic('lock')}</div><p>Войдите с админ-почтой, чтобы открыть админ-панель.</p>${LIVE ? `<button class="btn primary" onclick="openAuth('signin')">${t('mk.signin')}</button>` : ''}</div>`;
  if(!amAdmin()) return back + (AD.checked ? `<div class="card empty"><div class="e">${ic('lock')}</div><p>Этот раздел только для админ-аккаунта.</p></div>` : loadingCard());
  if(AD.mfa !== 'ok') return `${back}<h1>Админ-панель</h1><p class="sub">${esc(M.me.email || '')}</p>${adMfaCard()}`;
  const st = AD.stats && !AD.stats.error ? AD.stats : null, pend = st ? st.apps_pending : 0;
  const cm = adNeed('comm', () => API.rpc('admin_community'));
  const tabs = [['overview', 'Обзор'], ['apps', 'Заявки' + (pend ? ` · ${pend}` : '')], ['partners', 'Партнёры'], ['reports', 'Жалобы' + (cm?.items?.length ? ` · ${cm.items.length}` : '')], ['masters', 'Мастера'], ['users', 'Люди']];
  const body = {overview: adOverview, apps: adApps, partners: adPartners, reports: adReports, masters: adMasters, users: adUsers}[AD.tab] || adOverview;
  return `${back}<div class="head"><div class="grow"><h1>Админ-панель</h1><p class="sub">${esc(M.me.email || '')}</p></div>
    <button class="iconbtn" onclick="adReset();render()" aria-label="Обновить">${icon('refresh')}</button></div>
  <div class="ad-tabs">${seg(tabs, AD.tab, 'setAdTab')}</div>${body()}`;
}

const AD_KINDS = {vet: 'Ветклиника', grooming: 'Груминг', hotel: 'Гостиница', training: 'Дрессировка', shop: 'Магазин'};
const AD_SPECIES = {dog: speciesIcon('dog') + ' Собаки', cat: speciesIcon('cat') + ' Кошки', bird: speciesIcon('bird') + ' Птицы', rabbit: speciesIcon('rabbit') + ' Кролики', fish: speciesIcon('fish') + ' Рыбки', reptile: speciesIcon('reptile') + ' Рептилии', rodent: speciesIcon('rodent') + ' Грызуны', other: speciesIcon('other') + ' Другие'};
const AD_STATUS = {requested: 'Ждут ответа', accepted: 'Подтверждены', completed: 'Состоялись', declined: 'Отказ', cancelled: 'Отменены'};
const AD_ROLE = {owner: 'Хозяин', specialist: 'Мастер', company: 'Компания'};
const AD_CATS = {walking: 'Выгул', sitting: 'Передержка', visits: 'Визиты на дом', grooming: 'Груминг', training: 'Дрессировка', vet: 'Ветврач на дом', hotel: 'Гостиница', other: 'Другое'};

/* ---------- overview: the numbers ---------- */
function adOverview(){
  const s = adNeed('stats', () => API.rpc('admin_stats'));
  if(!s) return loadingCard();
  if(s.error) return adErrorCard(s.error);
  const tile = (n, l, sub = '', to = '') => `<${to ? `button onclick="setAdTab('${to}')"` : 'div'} class="card stat ad-stat"><div class="n">${num(n)}</div><div class="l">${l}</div>${sub ? `<div class="ad-sub">${sub}</div>` : ''}</${to ? 'button' : 'div'}>`;
  const plus = n => n ? `+${num(n)} за 7 дней` : 'за 7 дней новых нет';
  const rows = (obj, labels) => Object.entries(obj || {}).sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `<div class="ad-row"><span class="grow">${labels[k] || esc(k)}</span><b>${num(n)}</b></div>`).join('') || '<p class="muted" style="margin:0">Пока пусто</p>';
  const top = (s.top_providers || []).map(x => `<div class="ad-row"><span class="grow">${esc(x.name)} <span class="muted sm">· ${AD_ROLE[x.role] || ''}</span></span><b>${num(x.n)}</b></div>`).join('') || '<p class="muted" style="margin:0">За 30 дней записей не было</p>';
  return `${s.apps_pending ? `<div class="card cta tone-cream" style="margin-bottom:16px"><div class="grow"><b>Новые заявки мастеров: ${num(s.apps_pending)}</b><div class="muted sm">Ждут вашего решения</div></div><button class="btn primary" onclick="setAdTab('apps')">Открыть</button></div>` : ''}
  <div class="grid ad-tiles" style="margin-bottom:16px">
    ${tile(s.users, 'Пользователи', plus(s.users_7d), 'users')}
    ${tile(s.pets, 'Питомцы', `у ${num(s.cloud_users)} с аккаунтом`)}
    ${tile(s.bookings, 'Записи', plus(s.bookings_7d))}
    ${tile(s.orders, 'Заказы', plus(s.orders_7d))}
    ${tile(s.masters, 'Мастера', `${num(s.masters_listed)} в каталоге`, 'masters')}
    ${tile(s.partners, 'Партнёры', `${num(s.partners_listed)} в каталоге`, 'partners')}
    ${tile(s.apps_pending, 'Заявки ждут', `всего ${num(s.apps_total)}`, 'apps')}
    ${tile(s.push_users, 'С push', `${num(s.push_devices)} устройств`)}
  </div>
  <div class="grid g2">
    <div class="card"><h2>Новые пользователи за 14 дней</h2>${adBars(s.signups_14d || [])}</div>
    <div class="card"><h2>Записи по статусу</h2>${rows(s.bookings_by_status, AD_STATUS)}</div>
    <div class="card"><h2>Питомцы по видам</h2>${rows(s.pets_by_species, AD_SPECIES)}
      <p class="muted sm" style="margin:10px 0 0">Только у тех, кто вошёл в аккаунт: без входа питомцы хранятся лишь на телефоне.</p></div>
    <div class="card"><h2>Больше всего записей за 30 дней</h2>${top}</div>
  </div>
  ${adJournal()}
  <p class="muted sm" style="text-align:center;margin-top:16px">Отзывов: ${num(s.reviews)} · Доставлено заказов на ${mkPrice(s.orders_sum || 0)}</p>`;
}
const AD_ACT = {'approve master': 'Одобрил мастера', 'reject master': 'Отклонил заявку', 'add partner': 'Добавил партнёра', 'hide partner': 'Скрыл партнёра', 'show partner': 'Показал партнёра', 'remove master': 'Снял роль мастера',
  'community hide': 'Скрыл в сообществе', 'community keep': 'Оставил в сообществе', 'community ban': 'Заблокировал в сообществе', 'community unban': 'Разблокировал в сообществе'};
function adJournal(){
  const j = adNeed('journal', () => API.rpc('admin_journal'));
  if(!j || j.error) return '';
  const what = x => { const d = x.details || {}; return esc(d.name || d.email || '') + (d.note ? ` <span class="muted">· ${esc(d.note)}</span>` : ''); };
  return `<details class="card ad-journal" style="margin-top:16px"><summary><h2 style="display:inline">Журнал действий</h2> <span class="muted sm">${j.length ? 'последние ' + j.length : 'пока пусто'}</span></summary>
    ${j.map(x => `<div class="ad-row"><span class="grow">${AD_ACT[x.action] || esc(x.action)} ${what(x)}<div class="muted sm">${adWhen(x.at)} · ${esc(x.email || '')}</div></span></div>`).join('')}</details>`;
}
// one series → one color, no legend; hover/tap shows the exact day
function adBars(days){
  if(!days.length) return '<p class="muted">Нет данных</p>';
  const max = Math.max(1, ...days.map(d => d.n)), total = days.reduce((a, d) => a + d.n, 0);
  const lbl = d => new Date(d + 'T00:00').toLocaleDateString('ru-RU', {day: 'numeric', month: 'short'});
  return `<div class="ad-bars" role="img" aria-label="Новые пользователи по дням, всего ${total}">
    ${days.map(d => `<div class="ad-bar" title="${lbl(d.d)}: ${d.n}" tabindex="0"><i style="height:${d.n ? Math.max(4, d.n / max * 100) : 0}%"></i><span class="ad-tip">${lbl(d.d)}: <b>${d.n}</b></span></div>`).join('')}
  </div><div class="ad-axis"><span>${lbl(days[0].d)}</span><span>макс. ${max} в день · всего ${total}</span><span>${lbl(days[days.length - 1].d)}</span></div>`;
}

/* ---------- master applications ---------- */
function setAppsAll(on){ AD.appsAll = on; AD.apps = null; render(); }
function adApps(){
  const list = adNeed('apps', () => API.rpc('admin_applications', {p_status: AD.appsAll ? 'all' : 'pending'}));
  const filter = `<div class="row wrap" style="gap:8px;margin-bottom:14px"><button class="chip ${AD.appsAll ? '' : 'on'}" onclick="setAppsAll(false)">Новые</button><button class="chip ${AD.appsAll ? 'on' : ''}" onclick="setAppsAll(true)">Все</button></div>`;
  if(!list) return filter + loadingCard();
  if(list.error) return filter + adErrorCard(list.error);
  if(!list.length) return filter + `<div class="card empty"><div class="e">${ic('inbox')}</div><p>${AD.appsAll ? 'Заявок пока не было.' : 'Новых заявок нет. Когда кто-то подаст заявку, вам придёт push.'}</p></div>`;
  const pill = {pending: '<span class="pill warn">Ждёт</span>', approved: '<span class="pill ok">Одобрена</span>', rejected: '<span class="pill bad">Отклонена</span>'};
  return filter + `<div class="grid g2">${list.map(a => `<div class="card">
    <div class="row" style="gap:12px;margin-bottom:8px;align-items:flex-start"><div class="grow"><b style="font-size:18px">${esc(a.name || 'Без имени')}</b><div class="muted sm">${esc(a.email)}</div></div>${pill[a.status] || ''}</div>
    <div class="sm" style="margin-bottom:8px">${adPhone(a.phone)}</div>
    <div class="row wrap" style="gap:6px;margin-bottom:8px">${(a.services || []).map(c => `<span class="pill">${SPEC_CATS[c] ? ic(SPEC_CATS[c]) + ' ' : ''}${AD_CATS[c] || esc(c)}</span>`).join('')}</div>
    ${(a.districts || []).length ? `<div class="sm" style="margin-bottom:8px"><span class="muted">Районы:</span> ${a.districts.map(esc).join(', ')}</div>` : ''}
    ${a.experience ? `<p class="ad-exp">${esc(a.experience)}</p>` : ''}
    <div class="muted sm">Подана ${adWhen(a.created_at)}${a.role === 'company' ? ' · это аккаунт компании' : ''}</div>
    ${a.admin_note ? `<div class="muted sm" style="margin-top:6px">Причина: ${esc(a.admin_note)}</div>` : ''}
    ${a.status === 'pending' ? `<div class="row wrap" style="margin-top:14px"><button class="btn primary" onclick="adApprove('${a.id}')">✓ Одобрить</button><button class="btn" onclick="adReject('${a.id}')">Отклонить</button></div>` : ''}
  </div>`).join('')}</div>`;
}
async function adApprove(id){
  const name = (Array.isArray(AD.apps) && AD.apps.find(a => a.id === id) || {}).name;
  if(!await ask({text:`Сделать ${name || 'этого человека'} мастером? Он сразу появится в каталоге и получит push.`, ok:'Сделать мастером'})) return;
  adRun(() => API.rpc('admin_answer_application', {p_id: id, p_approve: true, p_note: ''}), 'Готово: теперь это мастер');
}
function adReject(id){
  openForm({title: 'Отклонить заявку', submitLabel: 'Отклонить',
    intro: '<p class="muted" style="margin:-8px 0 16px">Человек увидит причину в Pawly и получит push. Он сможет подать заявку снова.</p>',
    fields: [{k: 'note', l: 'Причина (необязательно)', type: 'textarea', ph: 'Например: мало опыта, позвоните нам'}],
    onSubmit: d => adRun(() => API.rpc('admin_answer_application', {p_id: id, p_approve: false, p_note: d.note}), 'Заявка отклонена')});
}

/* ---------- community: reports (supabase/community.sql) ---------- */
const AD_REASON = {spam: 'спам или реклама', rude: 'грубость', cruelty: 'жестокость к животным', scam: 'обман', other: 'другое'};
function adReports(){
  const c = adNeed('comm', () => API.rpc('admin_community'));
  if(!c) return loadingCard();
  if(c.error) return adErrorCard(c.error);
  const item = x => `<div class="card">
    <div class="row" style="gap:12px;align-items:flex-start"><div class="grow"><b>${esc(x.name || 'Без имени')}</b><div class="muted sm">${esc(x.email)}</div></div><span class="pill ${x.hidden ? 'warn' : ''}">${x.hidden ? 'Скрыто' : 'Видно всем'}</span></div>
    <p class="ad-exp" style="margin-top:10px">${esc(x.body || 'Без текста')}</p>
    ${x.has_photo ? `<div style="margin-bottom:8px"><button class="btn sm" onclick="adPhoto('${x.id}', this)">${ic('image')} Показать фото</button></div>` : ''}
    <div class="sm"><b>Жалоб: ${num(x.reports)}</b> · ${(x.reasons || []).map(r => AD_REASON[r] || esc(r)).join(', ')}</div>
    <div class="muted sm">${x.kind === 'comment' ? 'Комментарий' : 'Публикация'} от ${adWhen(x.created_at)}</div>
    <div class="row wrap" style="margin-top:14px"><button class="btn primary" onclick="adDecide('${x.kind}','${x.id}','hide')">Скрыть</button><button class="btn" onclick="adDecide('${x.kind}','${x.id}','keep')">Оставить</button><button class="btn danger" onclick="adDecide('${x.kind}','${x.id}','ban')">Заблокировать автора</button></div></div>`;
  return `<p class="muted sm" style="margin:0 0 12px">Публикаций: ${num(c.posts)} (+${num(c.posts_7d)} за 7 дней) · комментариев: ${num(c.comments)}. После 3 жалоб от разных людей публикация скрывается сама и ждёт вашего решения.</p>
  ${c.items.length ? `<div class="grid g2">${c.items.map(item).join('')}</div>` : `<div class="card empty"><div class="e">${ic('check')}</div><p>Жалоб нет. Когда кто-то пожалуется, вам придёт push.</p></div>`}
  ${c.banned.length ? `<h2 style="margin-top:22px">Заблокированы в сообществе</h2><div class="card"><div class="list">${c.banned.map(b => `<div class="li"><div class="grow"><div class="t">${esc(b.name || 'Без имени')}</div><div class="muted sm">${esc(b.email)}</div></div><button class="btn sm" onclick="adRun(() => API.rpc('admin_community_unban', {p_user: '${b.id}'}), 'Разблокирован')">Разблокировать</button></div>`).join('')}</div></div>` : ''}`;
}
async function adPhoto(id, btn){
  btn.disabled = true;
  try { const src = await API.rpc('admin_community_photo', {p_post: id}); if(isImg(src)) btn.outerHTML = `<img class="ad-photo" src="${src}" alt="Фото из публикации">`; else btn.textContent = 'Фото нет'; }
  catch(e){ btn.disabled = false; toast(adErr(e)); }
}
async function adDecide(kind, id, action){
  if(action === 'ban' && !await ask({text: 'Скрыть всё, что этот человек опубликовал в сообществе, и запретить ему писать? Записи и питомцы останутся.', ok: 'Заблокировать', danger: true})) return;
  adRun(() => API.rpc('admin_community_decide', {p_kind: kind, p_id: id, p_action: action}), {hide: 'Скрыто', keep: 'Оставлено, видно всем', ban: 'Автор заблокирован'}[action]);
}

/* ---------- partners (clinics, salons) ---------- */
function adPartners(){
  const list = adNeed('partners', () => API.rpc('admin_partners'));
  const add = `<div class="card cta tone-lav" style="margin-bottom:16px"><div class="grow"><b>Добавить клинику или салон</b><div class="muted sm">Сначала они регистрируются в Pawly, потом вы вводите их почту здесь.</div></div><button class="btn primary" onclick="adAddPartner()">${icon('plus', 18)} Добавить</button></div>`;
  if(!list) return add + loadingCard();
  if(list.error) return add + adErrorCard(list.error);
  return add + (list.length ? `<div class="card"><div class="list">${list.map(p => `<div class="li">
    <div class="grow"><div class="t">${esc(p.name)}</div>
      <div class="muted sm">${(p.kinds || []).map(k => AD_KINDS[k] || esc(k)).join(', ')}</div>
      <div class="muted sm">${esc(p.email)} · услуг: ${num(p.services)} · записей за 30 дней: ${num(p.bookings_30d)}</div></div>
    <label class="switch ad-switch" title="Показывать в каталоге"><input type="checkbox" ${p.is_listed ? 'checked' : ''} onchange="adListed('${p.shop_id}', this.checked)"><span class="knob"></span><span class="sm">${p.is_listed ? 'В каталоге' : 'Скрыт'}</span></label>
  </div>`).join('')}</div></div>` : `<div class="card empty"><p>Партнёров пока нет.</p></div>`);
}
function adAddPartner(){
  openForm({title: 'Новый партнёр', submitLabel: 'Сделать партнёром',
    intro: '<p class="muted" style="margin:-8px 0 16px">Клиника входит в Pawly Partner той же почтой и паролем, что и в Pawly.</p>',
    fields: [{k: 'email', l: 'Почта, с которой клиника зарегистрировалась', type: 'email', req: 1, ph: 'clinic@mail.am'},
      {k: 'name', l: 'Название', req: 1, ph: 'Например: ВетКлиника «Айболит»'},
      {k: 'kinds', l: 'Что делает', type: 'checks', opts: Object.keys(AD_KINDS), labels: AD_KINDS}],
    data: {kinds: ['vet']},
    onSubmit: d => {
      if(!d.kinds.length){ toast('Выберите хотя бы один вид'); return false; }
      return adRun(() => API.rpc('admin_add_partner', {p_email: d.email, p_name: d.name, p_kinds: d.kinds}), `Готово: ${d.name} — партнёр`);
    }});
}
function adListed(id, on){ adRun(() => API.rpc('admin_partner_listed', {p_shop: id, p_on: on}), on ? 'Показан в каталоге' : 'Скрыт из каталога'); }

/* ---------- masters ---------- */
function adMasters(){
  const list = adNeed('masters', () => API.rpc('admin_masters'));
  if(!list) return loadingCard();
  if(list.error) return adErrorCard(list.error);
  if(!list.length) return `<div class="card empty"><p>Мастеров пока нет. Одобрите заявку во вкладке «Заявки».</p></div>`;
  return `<div class="card"><div class="list">${list.map(m => `<div class="li">
    <div class="grow"><div class="t">${esc(m.name || 'Без имени')} ${m.is_listed ? '' : '<span class="pill">скрыт</span>'}</div>
      <div class="muted sm">${esc(m.email)}</div>
      <div class="muted sm">услуг: ${num(m.services)} · записей за 30 дней: ${num(m.bookings_30d)} · ${m.reviews ? '★ ' + rate1(m.rating) + ' (' + num(m.reviews) + ')' : 'нет отзывов'}</div></div>
    <button class="btn sm" onclick="adRemoveMaster('${m.id}')">Снять роль</button>
  </div>`).join('')}</div></div>`;
}
async function adRemoveMaster(id){
  if(!await ask({text:'Снять роль мастера? Он пропадёт из каталога и станет обычным хозяином.', ok:'Снять роль', danger:true})) return;
  adRun(() => API.rpc('admin_remove_master', {p_user: id}), 'Роль мастера снята');
}

/* ---------- people ---------- */
let adSearchT;
function adSearch(v){ clearTimeout(adSearchT); adSearchT = setTimeout(() => { AD.q = v; AD.users = null; render(); const i = $('#adQ'); if(i){ i.focus(); i.setSelectionRange(v.length, v.length); } }, 400); }
function adUsers(){
  const list = adNeed('users', () => API.rpc('admin_users', {p_q: AD.q}));
  const box = `<div class="search" style="margin-bottom:14px">${icon('search', 20)}<input id="adQ" type="search" placeholder="Почта или имя" value="${esc(AD.q)}" oninput="adSearch(this.value)"></div>`;
  if(!list) return box + loadingCard();
  if(list.error) return box + adErrorCard(list.error);
  if(!list.length) return box + `<div class="card empty"><p>Никого не нашли.</p></div>`;
  return box + `<p class="muted sm" style="margin:0 0 8px">${AD.q ? 'Найдено' : 'Последние регистрации'}: ${list.length}${list.length >= 100 ? ' (показаны первые 100)' : ''}. «Хозяин», «Мастер», «Компания» — тип аккаунта; «Админ» — доступ к этой панели. Админы не входят в статистику.</p>
  <div class="card"><div class="list">${list.map(u => `<div class="li">
    <div class="grow"><div class="t">${esc(u.name || 'Без имени')} ${u.is_admin ? '<span class="pill warn">Админ</span> ' : ''}<span class="pill ${u.role === 'owner' ? '' : 'ok'}">${AD_ROLE[u.role] || esc(u.role)}</span></div>
      <div class="muted sm">${esc(u.email)}</div>
      <div class="muted sm">с ${adDate(u.created_at)} · питомцев: ${num(u.pets)}${u.has_push ? ' · push вкл.' : ''}${u.last_sign_in ? ' · вход ' + adDate(u.last_sign_in) : ''}</div></div>
  </div>`).join('')}</div></div>`;
}


// a push about a new master application opens «Заявки» (sw.js → postMessage, or ?admin when Pawly was closed)
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if(e.data && e.data.open === 'admin'){ AD.tab = e.data.tab || 'apps'; adReset(); go('admin'); } });
if(new URLSearchParams(location.search).has('admin')){ view = 'admin'; AD.tab = new URLSearchParams(location.search).get('admin') === 'reports' ? 'reports' : 'apps'; history.replaceState(history.state, '', location.pathname); render(); }
