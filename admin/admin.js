/* ======================= Pawly Admin =======================
 * The project owner's own app (https://sargis-ma.github.io/Pawly/admin/), separate from Pawly:
 * its own login (a separate admin e-mail), its own home-screen icon and its own push.
 * Statistics, master applications (approve / reject), partners (add clinics, hide / show), masters, people.
 * Who is an admin is decided ONLY by the database (supabase/admin.sql → app_admins):
 * every number and every button calls an admin_* function that refuses anyone else.
 * Russian only: it is the owner's tool. */
'use strict';
const CFG = window.PAWLY_CONFIG || {};
const HERE = new URL('./', location.href).href;
const OWNER_APP = new URL('../', location.href).href;

/* ---------- small helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = n => (Number(n) || 0).toLocaleString('ru-RU');
const money = n => num(Math.round(n || 0)) + ' ֏';
const rate1 = r => (Number(r) || 0).toLocaleString('ru-RU', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const adDate = s => s ? new Date(s).toLocaleDateString('ru-RU', {day: 'numeric', month: 'short', year: 'numeric'}) : '—';
const adWhen = s => s ? new Date(s).toLocaleString('ru-RU', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—';
const adPhone = p => { const d = String(p || '').replace(/[^\d]/g, ''); return d ? `<a href="tel:+${d}">${esc(p)}</a> · <a href="https://wa.me/${d}" target="_blank" rel="noopener">WhatsApp</a>` : '<span class="muted">нет телефона</span>'; };
const ICONS = {
  chevL: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  logout: '<path d="M15 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.5 14.5 12 10 7.5M14.5 12H4"/>'
};
const icon = (n, s = 22) => `<svg class="icon" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
function toast(msg){ const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._h); el._h = setTimeout(() => el.classList.remove('show'), 3000); }
const seg = (items, cur, fn) => `<div class="seg" role="tablist">${items.map(([k, l]) => `<button role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}" onclick="${fn}('${k}')">${l}</button>`).join('')}</div>`;
const loadingCard = () => `<div class="card empty">Загружаем…</div>`;
const errorCard = msg => `<div class="card empty"><div class="e">⚠️</div><p>${esc(msg)}</p><button class="btn" onclick="adReset();render()">Попробовать снова</button></div>`;

/* ---------- a simple form in a sheet ---------- */
function closeModal(){ $('#modal').classList.remove('open'); }
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeModal(); });
function field(f, v){
  if(f.type === 'checks') return `<fieldset class="fld"><legend>${f.l}</legend><div class="checks">${f.opts.map(o => `<label class="chk"><input type="checkbox" name="${f.k}" value="${esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}><span>${esc(f.labels?.[o] ?? o)}</span></label>`).join('')}</div></fieldset>`;
  const inp = f.type === 'textarea' ? `<textarea name="${f.k}" placeholder="${esc(f.ph || '')}" ${f.req ? 'required' : ''}>${esc(v || '')}</textarea>`
    : `<input name="${f.k}" type="${f.type || 'text'}" value="${esc(v || '')}" placeholder="${esc(f.ph || '')}" ${f.ac ? `autocomplete="${f.ac}"` : ''} ${f.req ? 'required' : ''}>`;
  return `<label class="fld"><span>${f.l}</span>${inp}</label>`;
}
function openForm({title, intro = '', fields, data = {}, submitLabel = 'Сохранить', onSubmit}){
  const m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="frmTitle"><h3 id="frmTitle">${title}</h3>${intro}<form id="frm">${fields.map(f => field(f, data[f.k])).join('')}
    <div class="row wrap" style="margin-top:18px"><button class="btn primary">${submitLabel}</button><button type="button" class="btn ghost" onclick="closeModal()">Отмена</button></div></form></div>`;
  m.classList.add('open');
  const form = $('#frm');
  form.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(form), out = {};
    fields.forEach(f => { out[f.k] = f.type === 'checks' ? fd.getAll(f.k) : String(fd.get(f.k) ?? '').trim(); });
    const btn = form.querySelector('button.primary'); btn.disabled = true; btn.classList.add('busy');
    let ok = false; try { ok = await onSubmit(out); } finally { btn.disabled = false; btn.classList.remove('busy'); }
    if(ok) closeModal();
  };
  setTimeout(() => form.querySelector('input,textarea')?.focus(), 30);
}

/* ---------- Supabase (own login storage: signing in here never touches your Pawly account) ---------- */
function loadScript(src){ return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }
const API = {
  async init(){
    if(this.sb) return;
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth: {storageKey: 'pawly-admin-auth'}});
  },
  ok({data, error}){ if(error) throw error; return data; },
  async session(){
    await this.init(); const {data: {session}} = await this.sb.auth.getSession(); if(!session) return null;
    let admin = false; try { admin = !!this.ok(await this.sb.rpc('is_admin')); } catch(e){ console.warn(e); }
    return {id: session.user.id, email: session.user.email, admin};
  },
  async signIn(email, password){
    await this.init(); const {error} = await this.sb.auth.signInWithPassword({email: email.trim(), password});
    if(error) throw new Error(/not confirmed/i.test(error.message) ? 'Почта не подтверждена. Откройте письмо от Pawly и нажмите ссылку.' : 'Неверная почта или пароль.');
    return this.session();
  },
  async signUp(email, password){
    await this.init();
    const {error} = await this.sb.auth.signUp({email: email.trim(), password, options: {emailRedirectTo: HERE, data: {name: 'Pawly Admin'}}});
    if(error) throw new Error(/already/i.test(error.message) ? 'Эта почта уже зарегистрирована. Нажмите «Войти».' : /password/i.test(error.message) ? 'Пароль слишком простой: минимум 8 символов.' : error.message);
  },
  async resetPassword(email){
    await this.init(); const {error} = await this.sb.auth.resetPasswordForEmail(email.trim(), {redirectTo: HERE});
    if(error) throw new Error(/rate|seconds/i.test(error.message) ? 'Подождите минуту и попробуйте снова.' : error.message);
  },
  async newPassword(password){ await this.init(); const {error} = await this.sb.auth.updateUser({password}); if(error) throw new Error('Не получилось сменить пароль: ' + error.message); },
  async signOut(){ await this.init(); await this.sb.auth.signOut(); },
  async rpc(name, args){ await this.init(); return this.ok(await this.sb.rpc(name, args)); }
};

/* ---------- state ---------- */
const AD = {me: undefined, tab: 'overview', stats: null, apps: null, appsAll: false, partners: null, masters: null, users: null, q: '', busy: new Set(), login: 'signin'};
function adReset(){ AD.stats = AD.apps = AD.partners = AD.masters = AD.users = null; }
function adNeed(key, fn){
  if(AD[key] != null) return AD[key];
  if(!AD.busy.has(key)){
    AD.busy.add(key);
    fn().then(v => v ?? [], e => { console.error(e); return {error: adErr(e)}; })
      .then(v => { AD[key] = v; AD.busy.delete(key); render(); });
  }
  return null;
}
const adErr = e => {
  const m = String(e?.message || e || '');
  if(/not admin/.test(m)) return 'У этого аккаунта нет прав админа.';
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
  catch(e){ console.error(e); toast(adErr(e)); return false; }
}
function setAdTab(k){ AD.tab = k; if(k === 'overview') AD.stats = null; render(); window.scrollTo(0, 0); }

const AD_KINDS = {vet: '🩺 Ветклиника', grooming: '✂️ Груминг', hotel: '🏨 Гостиница', training: '🎓 Дрессировка', shop: '🛍️ Магазин'};
const AD_SPECIES = {dog: '🐕 Собаки', cat: '🐈 Кошки', bird: '🦜 Птицы', rabbit: '🐇 Кролики', fish: '🐠 Рыбки', reptile: '🦎 Рептилии', rodent: '🐹 Грызуны', other: '🐾 Другие'};
const AD_STATUS = {requested: 'Ждут ответа', accepted: 'Подтверждены', completed: 'Состоялись', declined: 'Отказ', cancelled: 'Отменены'};
const AD_ROLE = {owner: 'Хозяин', specialist: 'Мастер', company: 'Компания'};
const AD_CATS = {walking: '🦮 Выгул', sitting: '🏡 Передержка', visits: '🐈 Визиты на дом', grooming: '✂️ Груминг', training: '🎓 Дрессировка', vet: '🩺 Ветврач на дом', hotel: '🏨 Гостиница', other: '🐾 Другое'};

/* ---------- screens ---------- */
function render(){
  const main = $('#main');
  if(AD.me === undefined){ main.innerHTML = loadingCard(); return; }
  if(!AD.me) return renderLogin();
  if(!AD.me.admin) return renderNoAccess();
  const st = AD.stats && !AD.stats.error ? AD.stats : null, pend = st ? st.apps_pending : 0;
  const tabs = [['overview', 'Обзор'], ['apps', 'Заявки' + (pend ? ` · ${pend}` : '')], ['partners', 'Партнёры'], ['masters', 'Мастера'], ['users', 'Люди']];
  const body = {overview: adOverview, apps: adApps, partners: adPartners, masters: adMasters, users: adUsers}[AD.tab] || adOverview;
  const scrollY = window.scrollY;
  main.innerHTML = `<div class="head"><div class="grow"><h1>Pawly Admin</h1><p class="sub">${esc(AD.me.email)}</p></div>
    <div class="row" style="gap:8px"><button class="iconbtn" onclick="adReset();render()" aria-label="Обновить">${icon('refresh')}</button>
    <button class="iconbtn" onclick="adMenu()" aria-label="Меню">${icon('bell')}</button></div></div>
  ${pushBar()}
  <div class="ad-tabs">${seg(tabs, AD.tab, 'setAdTab')}</div>${body()}`;
  window.scrollTo(0, scrollY);
  document.title = pend ? `(${pend}) Pawly Admin` : 'Pawly Admin';
}

function renderLogin(){
  const up = AD.login === 'signup';
  $('#main').innerHTML = `<div class="ad-login"><form class="card" onsubmit="event.preventDefault();${up ? 'doSignUp' : 'doSignIn'}(this)">
      <h1>Pawly Admin</h1>
      <p class="sub">${up ? 'Отдельный аккаунт только для админки. Возьмите почту, которой вы не пользуетесь в Pawly.' : 'Вход для администратора Pawly. Ваш обычный аккаунт Pawly здесь не нужен.'}</p>
      <label class="fld"><span>Почта</span><input name="email" type="email" autocomplete="username" required></label>
      <label class="fld"><span>Пароль${up ? ' (минимум 8 символов)' : ''}</span><input name="password" type="password" minlength="${up ? 8 : 1}" autocomplete="${up ? 'new-password' : 'current-password'}" required></label>
      <p class="ad-err" id="lerr"></p>
      <button class="btn primary big full">${up ? 'Создать админ-аккаунт' : 'Войти'}</button>
      <div class="row wrap" style="justify-content:space-between;margin-top:14px">
        <button type="button" class="btn ghost sm" onclick="AD.login='${up ? 'signin' : 'signup'}';render()">${up ? 'У меня уже есть аккаунт' : 'Создать админ-аккаунт'}</button>
        ${up ? '' : '<button type="button" class="btn ghost sm" onclick="doReset(this.form)">Забыли пароль?</button>'}
      </div></form>
    <p class="muted sm" style="text-align:center"><a href="${OWNER_APP}">Открыть Pawly</a></p></div>`;
}
function renderNoAccess(){
  $('#main').innerHTML = `<div class="ad-login"><div class="card">
    <h1>Нет доступа</h1>
    <p>Аккаунт <b>${esc(AD.me.email)}</b> ещё не админ. Чтобы сделать его админом, запустите в Supabase → SQL Editor:</p>
    <pre class="ad-code">insert into public.app_admins(user_id)
select id from auth.users where lower(email) = lower('${esc(AD.me.email)}');</pre>
    <p class="muted sm">Если пишет, что нет функции или таблицы: сначала запустите supabase/admin.sql.</p>
    <div class="row wrap"><button class="btn primary" onclick="boot()">Проверить ещё раз</button><button class="btn" onclick="signOut()">Выйти</button></div></div></div>`;
}
async function doSignIn(f){
  const btn = f.querySelector('button.primary'); btn.disabled = true; $('#lerr').textContent = '';
  try { AD.me = await API.signIn(f.email.value, f.password.value); adReset(); render(); pushSetup(); }
  catch(e){ $('#lerr').textContent = e.message; btn.disabled = false; }
}
async function doSignUp(f){
  const btn = f.querySelector('button.primary'); btn.disabled = true; $('#lerr').textContent = '';
  try {
    await API.signUp(f.email.value, f.password.value);
    $('#main').innerHTML = `<div class="ad-login"><div class="card"><div class="e" style="font-size:40px">📬</div><h1>Проверьте почту</h1>
      <p>Мы отправили письмо на <b>${esc(f.email.value)}</b>. Нажмите в нём ссылку: она откроет эту админку.</p>
      <button class="btn" onclick="AD.login='signin';render()">Хорошо</button></div></div>`;
  } catch(e){ $('#lerr').textContent = e.message; btn.disabled = false; }
}
async function doReset(f){
  if(!f.email.value){ $('#lerr').textContent = 'Введите почту, и мы пришлём ссылку для нового пароля.'; return; }
  try { await API.resetPassword(f.email.value); $('#lerr').textContent = ''; toast('Письмо отправлено на ' + f.email.value); } catch(e){ $('#lerr').textContent = e.message; }
}
async function signOut(){ closeModal(); await API.signOut(); AD.me = null; adReset(); render(); }
function adMenu(){
  const m = $('#modal'), perm = 'Notification' in window ? Notification.permission : 'unsupported';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Меню">
    <div class="row" style="margin-bottom:10px"><h3 class="grow" style="margin:0">Pawly Admin</h3><button class="iconbtn sm" onclick="closeModal()" aria-label="Закрыть">✕</button></div>
    <p class="muted sm" style="margin:0 0 14px">${esc(AD.me.email)}</p>
    <p style="margin:0 0 12px">${pushOn ? '🔔 Push о новых заявках мастеров включён на этом устройстве.' : perm === 'denied' ? 'Уведомления запрещены в настройках браузера.' : 'Push о новых заявках мастеров выключен.'}</p>
    <div class="row wrap">${pushOn ? '' : `<button class="btn primary" onclick="closeModal();enablePush()">${icon('bell', 18)} Включить push</button>`}
      <button class="btn" onclick="signOut()">${icon('logout', 18)} Выйти</button></div></div>`;
  m.classList.add('open');
}

/* ---------- push: a notification about each new master application ---------- */
let pushOn = false;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!CFG.vapidPublicKey;
const b64uBytes = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushSetup(){
  if(!AD.me?.admin || !pushSupported() || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uBytes(CFG.vapidPublicKey)});
    const j = sub.toJSON();
    await API.rpc('push_subscribe', {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '', p_lang: 'ru'});
    pushOn = true; render();
  } catch(e){ console.warn('push setup failed', e); }
}
async function enablePush(){
  if(!pushSupported()) return toast('Этот браузер не умеет push.');
  if(await Notification.requestPermission() !== 'granted') return toast('Уведомления не разрешены.');
  await pushSetup(); toast(pushOn ? 'Готово: push о новых заявках включён' : 'Не получилось включить push');
}
function hidePushBar(){ localStorage.setItem('pawly-admin-push-hidden', '1'); render(); }
function pushBar(){
  if(pushOn || localStorage.getItem('pawly-admin-push-hidden')) return '';
  if(isIOS() && !isInstalled()) return `<div class="card tone-cream ad-bar"><div class="grow">📲 Чтобы получать push о новых заявках на iPhone, добавьте эту страницу на экран «Домой»: «Поделиться» → «На экран Домой». Потом откройте Pawly Admin с иконки.</div><button class="iconbtn sm" onclick="hidePushBar()" aria-label="Скрыть">✕</button></div>`;
  if(!pushSupported() || Notification.permission === 'denied') return '';
  return `<div class="card tone-lav ad-bar"><div class="grow">🔔 Включите push, чтобы сразу узнавать о новых заявках мастеров.</div><button class="btn primary sm" onclick="enablePush()">Включить</button></div>`;
}

/* ---------- overview: the numbers ---------- */
function adOverview(){
  const s = adNeed('stats', () => API.rpc('admin_stats'));
  if(!s) return loadingCard();
  if(s.error) return errorCard(s.error);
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
  <p class="muted sm" style="text-align:center;margin-top:16px">Отзывов: ${num(s.reviews)} · Доставлено заказов на ${money(s.orders_sum)}</p>`;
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
  if(list.error) return filter + errorCard(list.error);
  if(!list.length) return filter + `<div class="card empty"><div class="e">📭</div><p>${AD.appsAll ? 'Заявок пока не было.' : 'Новых заявок нет. Когда кто-то подаст заявку, вам придёт push.'}</p></div>`;
  const pill = {pending: '<span class="pill warn">Ждёт</span>', approved: '<span class="pill ok">Одобрена</span>', rejected: '<span class="pill bad">Отклонена</span>'};
  return filter + `<div class="grid g2">${list.map(a => `<div class="card">
    <div class="row" style="gap:12px;margin-bottom:8px;align-items:flex-start"><div class="grow"><b style="font-size:17px">${esc(a.name || 'Без имени')}</b><div class="muted sm">${esc(a.email)}</div></div>${pill[a.status] || ''}</div>
    <div class="sm" style="margin-bottom:8px">${adPhone(a.phone)}</div>
    <div class="row wrap" style="gap:6px;margin-bottom:8px">${(a.services || []).map(c => `<span class="pill">${AD_CATS[c] || esc(c)}</span>`).join('')}</div>
    ${(a.districts || []).length ? `<div class="sm" style="margin-bottom:8px"><span class="muted">Районы:</span> ${a.districts.map(esc).join(', ')}</div>` : ''}
    ${a.experience ? `<p class="ad-exp">${esc(a.experience)}</p>` : ''}
    <div class="muted sm">Подана ${adWhen(a.created_at)}${a.role === 'company' ? ' · это аккаунт компании' : ''}</div>
    ${a.admin_note ? `<div class="muted sm" style="margin-top:6px">Причина: ${esc(a.admin_note)}</div>` : ''}
    ${a.status === 'pending' ? `<div class="row wrap" style="margin-top:14px"><button class="btn primary" onclick="adApprove('${a.id}')">✓ Одобрить</button><button class="btn" onclick="adReject('${a.id}')">Отклонить</button></div>` : ''}
  </div>`).join('')}</div>`;
}
function adApprove(id){
  const name = (Array.isArray(AD.apps) && AD.apps.find(a => a.id === id) || {}).name;
  if(!confirm(`Сделать ${name || 'этого человека'} мастером? Он сразу появится в каталоге и получит push.`)) return;
  adRun(() => API.rpc('admin_answer_application', {p_id: id, p_approve: true, p_note: ''}), 'Готово: теперь это мастер');
}
function adReject(id){
  openForm({title: 'Отклонить заявку', submitLabel: 'Отклонить',
    intro: '<p class="muted" style="margin:-8px 0 16px">Человек увидит причину в Pawly и получит push. Он сможет подать заявку снова.</p>',
    fields: [{k: 'note', l: 'Причина (необязательно)', type: 'textarea', ph: 'Например: мало опыта, позвоните нам'}],
    onSubmit: d => adRun(() => API.rpc('admin_answer_application', {p_id: id, p_approve: false, p_note: d.note}), 'Заявка отклонена')});
}

/* ---------- partners (clinics, salons) ---------- */
function adPartners(){
  const list = adNeed('partners', () => API.rpc('admin_partners'));
  const add = `<div class="card cta tone-lav" style="margin-bottom:16px"><div class="grow"><b>Добавить клинику или салон</b><div class="muted sm">Сначала они регистрируются в Pawly, потом вы вводите их почту здесь.</div></div><button class="btn primary" onclick="adAddPartner()">${icon('plus', 18)} Добавить</button></div>`;
  if(!list) return add + loadingCard();
  if(list.error) return add + errorCard(list.error);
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
  if(list.error) return errorCard(list.error);
  if(!list.length) return `<div class="card empty"><p>Мастеров пока нет. Одобрите заявку во вкладке «Заявки».</p></div>`;
  return `<div class="card"><div class="list">${list.map(m => `<div class="li">
    <div class="grow"><div class="t">${esc(m.name || 'Без имени')} ${m.is_listed ? '' : '<span class="pill">скрыт</span>'}</div>
      <div class="muted sm">${esc(m.email)}</div>
      <div class="muted sm">услуг: ${num(m.services)} · записей за 30 дней: ${num(m.bookings_30d)} · ${m.reviews ? '★ ' + rate1(m.rating) + ' (' + num(m.reviews) + ')' : 'нет отзывов'}</div></div>
    <button class="btn sm" onclick="adRemoveMaster('${m.id}')">Снять роль</button>
  </div>`).join('')}</div></div>`;
}
function adRemoveMaster(id){
  if(!confirm('Снять роль мастера? Он пропадёт из каталога и станет обычным хозяином.')) return;
  adRun(() => API.rpc('admin_remove_master', {p_user: id}), 'Роль мастера снята');
}

/* ---------- people ---------- */
let adSearchT;
function adSearch(v){ clearTimeout(adSearchT); adSearchT = setTimeout(() => { AD.q = v; AD.users = null; render(); const i = $('#adQ'); if(i){ i.focus(); i.setSelectionRange(v.length, v.length); } }, 400); }
function adUsers(){
  const list = adNeed('users', () => API.rpc('admin_users', {p_q: AD.q}));
  const box = `<div class="search" style="margin-bottom:14px">${icon('search', 20)}<input id="adQ" type="search" placeholder="Почта или имя" value="${esc(AD.q)}" oninput="adSearch(this.value)"></div>`;
  if(!list) return box + loadingCard();
  if(list.error) return box + errorCard(list.error);
  if(!list.length) return box + `<div class="card empty"><p>Никого не нашли.</p></div>`;
  return box + `<p class="muted sm" style="margin:0 0 8px">${AD.q ? 'Найдено' : 'Последние регистрации'}: ${list.length}${list.length >= 100 ? ' (показаны первые 100)' : ''}</p>
  <div class="card"><div class="list">${list.map(u => `<div class="li">
    <div class="grow"><div class="t">${esc(u.name || 'Без имени')} <span class="pill ${u.role === 'owner' ? '' : 'ok'}">${AD_ROLE[u.role] || esc(u.role)}</span></div>
      <div class="muted sm">${esc(u.email)}</div>
      <div class="muted sm">с ${adDate(u.created_at)} · питомцев: ${num(u.pets)}${u.has_push ? ' · push вкл.' : ''}${u.last_sign_in ? ' · вход ' + adDate(u.last_sign_in) : ''}</div></div>
  </div>`).join('')}</div></div>`;
}

/* ---------- start ---------- */
async function boot(){
  const h = new URLSearchParams(location.hash.slice(1)), recovery = h.get('type') === 'recovery';
  if(!(CFG.supabaseUrl && CFG.supabaseAnonKey)){ $('#main').innerHTML = errorCard('Нет настроек Supabase в config.js.'); return; }
  try { AD.me = await API.session(); } catch(e){ console.error(e); AD.me = null; }
  if(h.has('access_token') || h.has('error')) history.replaceState(null, '', location.pathname);
  if(new URLSearchParams(location.search).has('apps')){ AD.tab = 'apps'; history.replaceState(null, '', location.pathname); }
  adReset(); render(); pushSetup();
  if(recovery && AD.me) openForm({title: 'Новый пароль', submitLabel: 'Сохранить', fields: [{k: 'password', l: 'Новый пароль (минимум 8 символов)', type: 'password', req: 1, ac: 'new-password'}],
    onSubmit: async d => { try { await API.newPassword(d.password); toast('Пароль изменён'); return true; } catch(e){ toast(e.message); return false; } }});
}
// a push about a new application opens the «Заявки» tab (sw.js → postMessage)
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { if(e.data && e.data.open === 'apps'){ AD.tab = 'apps'; adReset(); render(); } });
}
document.addEventListener('visibilitychange', () => { if(!document.hidden && AD.me?.admin && AD.tab === 'overview'){ AD.stats = null; render(); } });
boot();
