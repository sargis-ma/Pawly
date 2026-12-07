/* ======================= Pawly Partner =======================
 * Work app for partner clinics and grooming salons (reception computer or tablet).
 * Shows bookings made through Pawly, alerts about new ones, and lets staff
 * confirm, reschedule or decline. The pet owner sees the answer in Pawly.
 * Backends: Supabase (live, from ../config.js) or a demo on this device (?demo). */
'use strict';
const CFG = window.PAWLY_CONFIG || {};
const DEMO = new URLSearchParams(location.search).has('demo') || !(CFG.supabaseUrl && CFG.supabaseAnonKey);
const OWNER_APP = new URL('../', location.href).href;
const PREFS_KEY = 'pawly-partner-prefs';

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const mondayOf = s => { const d = parse(s), wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return iso(d); };
const fmt = (s, o) => parse(s).toLocaleDateString('ru-RU', o);
const dayLabel = s => s === today() ? 'Сегодня' : s === addDays(today(), 1) ? 'Завтра' : s === addDays(today(), -1) ? 'Вчера' : fmt(s, {weekday:'short', day:'numeric', month:'short'});
const money = n => n == null ? '—' : new Intl.NumberFormat('ru-RU').format(n) + ' ֏';
const minutes = n => !n ? '' : n < 60 ? `${n} мин` : n % 60 ? `${n / 60 | 0} ч ${n % 60} мин` : `${n / 60} ч`;
const ago = ts => { const m = Math.round((Date.now() - new Date(ts)) / 6e4); return m < 1 ? 'только что' : m < 60 ? `${m} мин назад` : m < 1440 ? `${Math.round(m / 60)} ч назад` : new Date(ts).toLocaleDateString('ru-RU', {day:'numeric', month:'short'}); };
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
const loadPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch(e){ return {}; } };
const prefs = Object.assign({sound: true}, loadPrefs());
const savePrefs = () => localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
const SPECIES = {dog:['🐕','Собака'], cat:['🐈','Кошка'], bird:['🦜','Птица'], rabbit:['🐇','Кролик'], fish:['🐠','Рыбка'], reptile:['🦎','Рептилия'], rodent:['🐹','Грызун'], other:['🐾','Питомец']};
const sp = k => SPECIES[k] || SPECIES.other;
const STATUS = {requested:['Новая','new'], accepted:['Подтверждена','ok'], declined:['Отказано','no'], cancelled:['Отменена','off'], completed:['Выполнена','done']};
const CATS = {vet:'🩺 Ветеринар', grooming:'✂️ Груминг', hotel:'🏨 Гостиница', training:'🎓 Дрессировка', visits:'🏠 Визит на дом', other:'🐾 Другое'};
const DURATIONS = [10,15,20,30,45,60,90,120,180,240];
const SLOTS = Array.from({length: 27}, (_, i) => { const m = 8 * 60 + i * 30; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const DECLINE_REASONS = ['Нет свободного времени в этот день', 'Не оказываем эту услугу', 'Нужен звонок для уточнения', 'Клиника закрыта в этот день'];
function ageText(bd){
  if(!bd) return ''; const b = parse(bd), n = new Date(); let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if(n.getDate() < b.getDate()) m--;
  if(m < 1) return 'меньше месяца'; if(m < 12) return `${m} мес.`;
  const y = m / 12 | 0, r = m % 12, w = y % 10 === 1 && y % 100 !== 11 ? 'год' : [2,3,4].includes(y % 10) && ![12,13,14].includes(y % 100) ? 'года' : 'лет';
  return r ? `${y} ${w} ${r} мес.` : `${y} ${w}`;
}

/* ---------- live backend (Supabase) ---------- */
function loadScript(src){ return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }
const Live = {
  async init(){
    if(this.sb) return;
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth:{storageKey:'pawly-partner-auth'}});
  },
  ok({data, error}){ if(error) throw error; return data; },
  async session(){
    await this.init(); const {data:{session}} = await this.sb.auth.getSession(); if(!session) return null;
    const p = this.ok(await this.sb.from('profiles').select('*').eq('id', session.user.id).single());
    const shop = p.role === 'company' ? this.ok(await this.sb.from('shops').select('*').eq('owner_id', p.id).maybeSingle()) : null;
    return {id: p.id, role: p.role, email: session.user.email, name: shop?.name || p.name, shop};
  },
  async signIn(email, password){
    await this.init(); const {error} = await this.sb.auth.signInWithPassword({email: email.trim(), password});
    if(error) throw new Error(/not confirmed/i.test(error.message) ? 'Почта не подтверждена. Откройте письмо от Pawly.' : 'Неверная почта или пароль.');
    return this.session();
  },
  async resetPassword(email){
    await this.init(); const {error} = await this.sb.auth.resetPasswordForEmail(email.trim(), {redirectTo: OWNER_APP});
    if(error) throw new Error(/rate|seconds/i.test(error.message) ? 'Подождите минуту и попробуйте снова.' : error.message);
  },
  async signOut(){ await this.init(); this.stop(); await this.sb.auth.signOut(); },
  async bookings(){
    const me = P.me.id;
    const bs = this.ok(await this.sb.from('bookings').select('*').eq('specialist_id', me).gte('date', addDays(today(), -90)).order('date').order('time').limit(1000));
    const ids = [...new Set(bs.map(b => b.client_id))];
    const [names, phones] = ids.length ? await Promise.all([
      this.sb.from('profiles').select('id,name').in('id', ids).then(r => this.ok(r)),
      this.sb.from('contacts').select('id,phone').in('id', ids).then(r => this.ok(r))]) : [[], []];
    return bs.map(b => ({...b, pet_info: b.pet_info || {}, client_name: names.find(n => n.id === b.client_id)?.name || 'Клиент Pawly', client_phone: phones.find(c => c.id === b.client_id)?.phone || ''}));
  },
  async services(){ return this.ok(await this.sb.from('services').select('*').eq('specialist_id', P.me.id).order('created_at')); },
  async saveService(s){
    const row = {category: s.category, name: s.name, price: s.price, duration: s.duration, specialist_id: P.me.id};
    this.ok(s.id ? await this.sb.from('services').update(row).eq('id', s.id) : await this.sb.from('services').insert(row));
  },
  async deleteService(id){ this.ok(await this.sb.from('services').delete().eq('id', id)); },
  async hours(){ return this.ok(await this.sb.from('work_hours').select('*').eq('provider_id', P.me.id).maybeSingle()); },
  async saveHours(h){ this.ok(await this.sb.from('work_hours').upsert({...h, provider_id: P.me.id})); },
  async answer(id, status, note){ this.ok(await this.sb.rpc('partner_answer', {p_booking: id, p_status: status, p_note: note || ''})); },
  async reschedule(id, date, time, note){ this.ok(await this.sb.rpc('partner_reschedule', {p_booking: id, p_date: date, p_time: time, p_note: note || ''})); },
  async markSeen(id){ await this.sb.rpc('partner_mark_seen', {p_booking: id}); },
  // instant updates through Supabase Realtime; polling in app.js covers the rest
  listen(onChange){
    this.stop();
    this.ch = this.sb.channel('partner-' + P.me.id)
      .on('postgres_changes', {event: '*', schema: 'public', table: 'bookings', filter: `specialist_id=eq.${P.me.id}`}, () => onChange())
      .subscribe(st => { P.realtime = st === 'SUBSCRIBED'; renderStatus(); });
  },
  stop(){ if(this.ch){ this.sb.removeChannel(this.ch); this.ch = null; } }
};

/* ---------- demo backend (this device only) ---------- */
const DEMO_KEY = 'pawly-partner-demo-v1';
const Demo = {
  db(){
    let d; try { d = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch(e){}
    if(!d || d.day !== today()){ d = this.seed(); this.save(d); }
    return d;
  },
  save(d){ localStorage.setItem(DEMO_KEY, JSON.stringify(d)); },
  seed(){
    const t0 = today(), at = (h) => new Date(Date.now() - h * 36e5).toISOString();
    const clients = [['Анна Петросян','+374 00 000 101'],['Давид Саргсян','+374 00 000 102'],['Мария Акопян','+374 00 000 103'],['Арам Григорян','+374 00 000 104'],['Елена Ованнисян','+374 00 000 105'],['Тигран Манукян','+374 00 000 106'],['Нарине Арутюнян','+374 00 000 107']];
    const pets = [
      ['Луна','dog',{breed:'Золотистый ретривер', sex:'Female', birthday: addDays(t0, -1500), weight: 29.2, allergies:'Курица', notes:'Боится фена'}],
      ['Мило','cat',{breed:'Табби', sex:'Male', birthday: addDays(t0, -850), weight: 5.1, notes:'Кастрирован'}],
      ['Бублик','dog',{breed:'Мопс', sex:'Male', birthday: addDays(t0, -2300), weight: 9.4, notes:'Храпит, одышка при жаре'}],
      ['Симба','cat',{breed:'Мейн-кун', sex:'Male', birthday: addDays(t0, -400), weight: 6.8}],
      ['Рокки','dog',{breed:'Джек-рассел-терьер', sex:'Male', birthday: addDays(t0, -1100), weight: 7.2, microchip:'985 112 004 553 210'}],
      ['Ника','rabbit',{breed:'Карликовый', sex:'Female', birthday: addDays(t0, -300), weight: 1.4}],
      ['Тоша','dog',{breed:'Шпиц', sex:'Male', birthday: addDays(t0, -700), weight: 3.1, allergies:'Говядина'}]];
    const svc = [['s1','vet','Осмотр терапевта',5000,30],['s2','vet','Вакцинация (комплексная)',8000,20],['s3','grooming','Комплексный груминг',15000,120],['s4','grooming','Стрижка когтей',2000,15],['s5','vet','УЗИ брюшной полости',12000,40],['s6','vet','Чипирование',10000,20]]
      .map(([id, category, name, price, duration]) => ({id, category, name, price, duration}));
    const bookings = []; let n = 0;
    const add = (ci, pi, si, dayOff, time, status, extra = {}) => {
      const s = svc[si], [pn, ps, info] = pets[pi];
      bookings.push({id: 'b' + (++n), client_id: 'c' + ci, client_name: clients[ci][0], client_phone: clients[ci][1], service_id: s.id, service_name: s.name, price: s.price,
        pet_name: pn, pet_species: ps, pet_info: info, date: addDays(t0, dayOff), time, comment: '', status, partner_note: '', prev_date: null, prev_time: null,
        created_at: at(extra.h ?? 30), seen_at: status === 'requested' && !extra.seen ? null : at(1), ...extra});
    };
    add(0, 0, 2, 0, '10:00', 'accepted', {h: 50});
    add(1, 1, 1, 0, '11:30', 'accepted', {h: 40, comment: 'Вторая прививка по графику'});
    add(2, 2, 0, 0, '13:00', 'requested', {h: 0.3, comment: 'Кашляет третий день, ест хорошо'});
    add(3, 3, 3, 0, '15:30', 'accepted', {h: 26});
    add(4, 4, 4, 0, '17:00', 'completed', {h: 70});
    add(5, 5, 0, 1, '10:30', 'requested', {h: 1.2, seen: true, comment: 'Первый визит, не ест второй день'});
    add(6, 6, 2, 1, '12:00', 'accepted', {h: 20, prev_date: addDays(t0, 1), prev_time: '11:00', partner_note: 'Перенесли на 12:00 — в 11:00 занят мастер.'});
    add(0, 0, 1, 2, '09:30', 'accepted', {h: 10});
    add(1, 1, 5, 3, '14:00', 'requested', {h: 3, seen: true});
    add(2, 2, 2, 4, '11:00', 'accepted', {h: 60});
    add(3, 3, 0, 5, '16:00', 'declined', {h: 15, partner_note: 'Нет свободного времени в этот день'});
    add(4, 4, 1, -7, '12:00', 'completed', {h: 200});
    add(0, 0, 0, -30, '10:00', 'completed', {h: 800});
    add(0, 0, 3, -60, '10:00', 'completed', {h: 1500});
    return {day: t0, svc, bookings, next: 0};
  },
  async session(){ return {id: 'demo', role: 'company', email: 'demo@pawly.am', name: 'Демо-клиника «Лапа»', demo: true}; },
  async signIn(){ return this.session(); },
  async resetPassword(){},
  async signOut(){ localStorage.removeItem(DEMO_KEY); },
  async bookings(){ return this.db().bookings; },
  async services(){ return this.db().svc; },
  async saveService(s){ const d = this.db(); if(s.id) Object.assign(d.svc.find(x => x.id === s.id), s); else d.svc.push({...s, id: 's' + Date.now()}); this.save(d); },
  async deleteService(id){ const d = this.db(); d.svc = d.svc.filter(x => x.id !== id); this.save(d); },
  async hours(){ return this.db().hours || null; },
  async saveHours(h){ const d = this.db(); d.hours = h; this.save(d); },
  upd(id, f){ const d = this.db(), b = d.bookings.find(x => x.id === id); Object.assign(b, f(b)); this.save(d); },
  async answer(id, status, note){ this.upd(id, b => ({status, partner_note: note || '', seen_at: b.seen_at || new Date().toISOString()})); },
  async reschedule(id, date, time, note){ this.upd(id, b => ({prev_date: b.prev_date || b.date, prev_time: b.prev_time || b.time, date, time, status: 'accepted', partner_note: note || '', seen_at: b.seen_at || new Date().toISOString()})); },
  async markSeen(id){ this.upd(id, b => ({seen_at: b.seen_at || new Date().toISOString()})); },
  // a new booking "arrives" shortly after opening the demo, so the alert can be seen and heard
  listen(onChange){
    P.realtime = true;
    clearTimeout(this.tm);
    this.tm = setTimeout(() => {
      const d = this.db(); if(d.next) return; d.next = 1;
      d.bookings.push({id: 'b-new', client_id: 'c7', client_name: 'Лилит Карапетян', client_phone: '+374 00 000 108', service_id: 's1', service_name: 'Осмотр терапевта', price: 5000,
        pet_name: 'Персик', pet_species: 'cat', pet_info: {breed: 'Британская короткошёрстная', sex: 'Female', birthday: addDays(today(), -1200), weight: 4.6, notes: 'Нервничает в переноске'},
        date: addDays(today(), 1), time: '15:00', comment: 'Плохо ест, вялая со вчерашнего дня', status: 'requested', partner_note: '', created_at: new Date().toISOString(), seen_at: null});
      this.save(d); onChange();
    }, 7000);
  },
  stop(){ clearTimeout(this.tm); }
};
const API = DEMO ? Demo : Live;

/* ---------- state ---------- */
const P = {me: undefined, bookings: null, services: null, view: 'today', day: today(), weekStart: mondayOf(today()), sel: null, filter: 'all',
  realtime: false, lastSync: null, error: null, known: null, alerts: [], drawer: false};

async function refresh(){
  try {
    const list = await API.bookings();
    const fresh = P.known ? list.filter(b => b.status === 'requested' && !P.known.has(b.id)) : [];
    P.known = new Set(list.map(b => b.id));
    P.bookings = list; P.lastSync = new Date(); P.error = null;
    if(fresh.length) alertNew(fresh);
  } catch(e){ console.error(e); P.error = 'Нет связи с сервером. Пробуем снова…'; }
  render();
}
async function loadServices(){
  try { P.services = await API.services(); } catch(e){ console.error(e); P.services = []; }
  try { P.hours = await API.hours(); } catch(e){ console.warn('no work hours', e); P.hours = null; }   // null: not set or work_hours.sql not run yet
  render();
}

/* ---------- new booking alert: sound, banner, title, system notification ---------- */
let audioCtx = null;
function chime(){
  if(!prefs.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if(audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    [[880, 0], [1175, .16], [1568, .32]].forEach(([f, d]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.28, t + d + .02); g.gain.exponentialRampToValueAtTime(.001, t + d + .45);
      o.start(t + d); o.stop(t + d + .5);
    });
  } catch(e){}
}
let titleTimer = null;
function alertNew(list){
  P.alerts = [...list, ...P.alerts].slice(0, 3);
  chime();
  clearInterval(titleTimer); let on = false;
  titleTimer = setInterval(() => { on = !on; document.title = on ? `● Новая запись (${unseen().length})` : 'Pawly Partner'; }, 1000);
  if('Notification' in window && Notification.permission === 'granted'){
    const b = list[0], body = `${b.pet_name} · ${b.service_name}\n${dayLabel(b.date)}, ${b.time}`;
    navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification('Новая запись в Pawly', {body, icon: 'icon-192.png', tag: 'booking-' + b.id})
      : new Notification('Новая запись в Pawly', {body, icon: 'icon-192.png'})).catch(() => {});
  }
}
function stopTitle(){ clearInterval(titleTimer); titleTimer = null; document.title = 'Pawly Partner'; }
window.addEventListener('focus', () => { if(!unseen().length) stopTitle(); });

/* ---------- derived data ---------- */
const all = () => P.bookings || [];
const unseen = () => all().filter(b => b.status === 'requested' && !b.seen_at);
const requests = () => all().filter(b => b.status === 'requested' && b.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const onDay = d => all().filter(b => b.date === d && b.status !== 'declined').sort((a, b) => a.time.localeCompare(b.time));
const visits = b => all().filter(x => x.client_id === b.client_id && x.pet_name === b.pet_name && x.id !== b.id).sort((a, c) => (c.date + c.time).localeCompare(a.date + a.time));
const byId = id => all().find(b => b.id === id);

/* ---------- actions ---------- */
function toast(msg, kind){ const t = $('#toast'); t.textContent = msg; t.className = 'show ' + (kind || ''); clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 3200); }
async function run(fn, okMsg){
  try { await fn(); toast(okMsg, 'ok'); closeModal(); await refresh(); return true; }
  catch(e){ console.error(e); toast(/invalid status/i.test(e.message) ? 'Запись уже изменилась — обновили список.' : /past/i.test(e.message) ? 'Эта дата уже прошла.' : 'Не получилось. Проверьте интернет и попробуйте снова.', 'err'); refresh(); return false; }
}
function select(id){
  P.sel = id; P.drawer = true; P.alerts = P.alerts.filter(a => a.id !== id);
  const b = byId(id);
  if(b && b.status === 'requested' && !b.seen_at){ b.seen_at = new Date().toISOString(); API.markSeen(id).catch(() => {}); if(!unseen().length) stopTitle(); }
  render();
}
function closeDrawer(){ P.drawer = false; render(); }
function go(view){ P.view = view; if(view === 'services' && !P.services) loadServices(); render(); }
function shiftDay(n){ P.day = n ? addDays(P.day, n) : today(); render(); }
function shiftWeek(n){ P.weekStart = n ? addDays(P.weekStart, 7 * n) : mondayOf(today()); render(); }
function openDay(d){ P.day = d; P.view = 'today'; render(); }
const confirmBooking = id => run(() => API.answer(id, 'accepted', ''), 'Запись подтверждена. Клиент увидит это в Pawly.');
const completeBooking = id => run(() => API.answer(id, 'completed', byId(id)?.partner_note || ''), 'Визит отмечен как выполненный.');
function toggleSound(){
  prefs.sound = !prefs.sound; savePrefs();
  if(prefs.sound){ chime(); toast('Звук оповещений включён'); } else toast('Звук выключен');
  render();
}
async function enableNotifications(){
  prefs.askedNotif = true; savePrefs();
  if(!('Notification' in window)) return toast('Этот браузер не поддерживает уведомления');
  const r = await Notification.requestPermission();
  chime();
  toast(r === 'granted' ? 'Готово: оповещения о новых записях включены' : 'Уведомления запрещены в браузере. Звук и мигание вкладки остаются.');
  render();
}

/* ---------- modals ---------- */
function openModal(html){ const m = $('#modal'); m.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`; m.classList.add('show'); m.querySelector('[autofocus]')?.focus(); }
function closeModal(){ $('#modal').classList.remove('show'); $('#modal').innerHTML = ''; }
document.addEventListener('keydown', e => { if(e.key === 'Escape'){ if($('#modal').classList.contains('show')) closeModal(); else if(P.drawer){ closeDrawer(); } } });

function openReschedule(id){
  const b = byId(id); if(!b) return;
  const day0 = b.date >= today() ? b.date : today();
  openModal(`<h2>Перенести запись</h2>
    <p class="muted">${esc(b.pet_name)} · ${esc(b.service_name)} · сейчас: ${esc(dayLabel(b.date))}, ${esc(b.time)}</p>
    <form onsubmit="event.preventDefault();submitReschedule('${b.id}',this)">
      <label class="fld"><span>Новая дата</span><input type="date" name="date" value="${day0}" min="${today()}" required onchange="markBusy(this.form)"></label>
      <div class="fld"><span>Время</span><div class="slots" id="slots">${slotButtons(day0, b.time, b.id)}</div></div>
      <input type="hidden" name="time" value="${esc(b.time)}">
      <label class="fld"><span>Комментарий для клиента <i>(необязательно)</i></span><textarea name="note" rows="2" maxlength="500" placeholder="Например: в это время врач на операции"></textarea></label>
      <p class="hint">Клиент увидит новое время в Pawly. Если оно ему не подойдёт, он отменит запись.</p>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">Отмена</button><button class="btn primary" autofocus>Перенести</button></div>
    </form>`);
}
// times for the reschedule picker: the clinic's own hours if set, otherwise 08:00–21:00
function daySlots(){
  const h = P.hours; if(!h) return SLOTS;
  const [a, b] = [h.open_from, h.open_to].map(v => { const [x, y] = v.split(':').map(Number); return x * 60 + y; }), out = [];
  for(let m = a; m < b; m += h.slot_minutes) out.push(`${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  return out;
}
function slotButtons(day, cur, id){
  const busy = new Set(onDay(day).filter(x => x.id !== id && ['requested','accepted'].includes(x.status)).map(x => x.time));
  return daySlots().map(s => `<button type="button" class="slot ${s === cur ? 'on' : ''} ${busy.has(s) ? 'busy' : ''}" title="${busy.has(s) ? 'Уже есть запись' : ''}" onclick="pickSlot(this,'${s}')">${s}</button>`).join('');
}
function pickSlot(el, s){ el.form.time.value = s; el.parentNode.querySelectorAll('.slot').forEach(x => x.classList.toggle('on', x === el)); }
function markBusy(form){ const id = form.getAttribute('onsubmit').match(/'([^']+)'/)[1]; $('#slots').innerHTML = slotButtons(form.date.value, form.time.value, id); }
function submitReschedule(id, f){
  const b = byId(id);
  if(f.date.value === b.date && f.time.value === b.time) return toast('Выберите другую дату или время', 'err');
  run(() => API.reschedule(id, f.date.value, f.time.value, f.note.value.trim()), `Перенесено на ${dayLabel(f.date.value).toLowerCase()}, ${f.time.value}. Клиент увидит это в Pawly.`);
}
function openDecline(id){
  const b = byId(id); if(!b) return;
  const accepted = b.status === 'accepted';
  openModal(`<h2>${accepted ? 'Отменить запись' : 'Отказать в записи'}</h2>
    <p class="muted">${esc(b.pet_name)} · ${esc(b.service_name)} · ${esc(dayLabel(b.date))}, ${esc(b.time)}</p>
    <form onsubmit="event.preventDefault();submitDecline('${b.id}',this)">
      <div class="fld"><span>Причина — её увидит клиент</span>
        ${DECLINE_REASONS.map((r, i) => `<label class="radio"><input type="radio" name="reason" value="${esc(r)}" ${i ? '' : 'checked'}> ${esc(r)}</label>`).join('')}
        <label class="radio"><input type="radio" name="reason" value=""> Другое</label></div>
      <label class="fld"><span>Комментарий <i>(необязательно)</i></span><textarea name="note" rows="2" maxlength="400" placeholder="Например: можем принять в четверг после 14:00"></textarea></label>
      <p class="hint">Лучше предложить другое время кнопкой «Перенести» — так клиент не уйдёт.</p>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">Назад</button><button class="btn danger" autofocus>${accepted ? 'Отменить запись' : 'Отказать'}</button></div>
    </form>`);
}
function submitDecline(id, f){
  const b = byId(id), note = [f.reason.value, f.note.value.trim()].filter(Boolean).join('. ');
  if(!note) return toast('Укажите причину', 'err');
  run(() => API.answer(id, b.status === 'accepted' ? 'cancelled' : 'declined', note), b.status === 'accepted' ? 'Запись отменена. Клиент увидит причину.' : 'Отказ отправлен. Клиент увидит причину.');
}
function openService(id){
  const s = id ? P.services.find(x => x.id === id) : {category: (P.me.shop?.kinds || [])[0] === 'grooming' ? 'grooming' : 'vet', name: '', price: '', duration: 30};
  openModal(`<h2>${id ? 'Услуга' : 'Новая услуга'}</h2>
    <form onsubmit="event.preventDefault();submitService(${id ? `'${id}'` : 'null'},this)">
      <label class="fld"><span>Название</span><input name="name" value="${esc(s.name)}" maxlength="80" required autofocus placeholder="Например: Осмотр терапевта"></label>
      <div class="two"><label class="fld"><span>Раздел</span><select name="category">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === s.category ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="fld"><span>Длительность</span><select name="duration">${DURATIONS.map(d => `<option value="${d}" ${d === s.duration ? 'selected' : ''}>${minutes(d)}</option>`).join('')}</select></label></div>
      <label class="fld"><span>Цена, ֏ <i>(пусто — «цена по запросу»)</i></span><input name="price" type="number" min="0" step="500" inputmode="numeric" value="${s.price ?? ''}"></label>
      <div class="dlg-actions">${id ? `<button type="button" class="btn danger ghost" style="margin-right:auto" onclick="removeService('${id}')">Удалить</button>` : ''}<button type="button" class="btn" onclick="closeModal()">Отмена</button><button class="btn primary">Сохранить</button></div>
    </form>`);
}
const DOW = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const HOURS_DEFAULT = {days: [1,2,3,4,5,6], open_from: '09:00', open_to: '19:00', slot_minutes: 30, capacity: 1};
const hoursLine = h => h ? `${h.days.length === 7 ? 'Ежедневно' : h.days.slice().sort().map(d => DOW[d - 1]).join(', ')} · ${h.open_from}–${h.open_to} · запись каждые ${h.slot_minutes} мин · одновременно: ${h.capacity}` : 'Не указаны: клиенты видят любое время с 07:00 до 21:00';
function openHours(){
  const h = P.hours || HOURS_DEFAULT, times = Array.from({length: 49}, (_, i) => `${String(i / 2 | 0).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).slice(0, 48).concat('24:00');
  const sel = (name, val, list) => `<select name="${name}">${list.map(v => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
  openModal(`<h2>Часы работы</h2>
    <p class="muted">Клиенты в Pawly смогут записаться только на свободное время в эти часы.</p>
    <form onsubmit="event.preventDefault();submitHours(this)">
      <div class="fld"><span>Рабочие дни</span><div class="days">${DOW.map((d, i) => `<label class="day"><input type="checkbox" name="d${i + 1}" ${h.days.includes(i + 1) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      <div class="two"><label class="fld"><span>С</span>${sel('open_from', h.open_from, times.slice(0, -1))}</label><label class="fld"><span>До</span>${sel('open_to', h.open_to, times.slice(1))}</label></div>
      <div class="two"><label class="fld"><span>Запись каждые, мин</span>${sel('slot_minutes', h.slot_minutes, [10,15,20,30,45,60,90,120])}</label>
        <label class="fld"><span>Клиентов одновременно</span>${sel('capacity', h.capacity, [1,2,3,4,5,6,8,10])}</label></div>
      <p class="hint">«Клиентов одновременно» — сколько врачей или мастеров принимают в одно время.</p>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">Отмена</button><button class="btn primary">Сохранить</button></div>
    </form>`);
}
async function submitHours(f){
  const days = [1,2,3,4,5,6,7].filter(d => f['d' + d].checked);
  if(!days.length) return toast('Отметьте хотя бы один рабочий день', 'err');
  if(f.open_from.value >= f.open_to.value) return toast('Время «до» должно быть позже, чем «с»', 'err');
  const h = {days, open_from: f.open_from.value, open_to: f.open_to.value, slot_minutes: +f.slot_minutes.value, capacity: +f.capacity.value};
  try { await API.saveHours(h); P.hours = h; toast('Часы работы сохранены', 'ok'); closeModal(); render(); }
  catch(e){ console.error(e); toast('Не получилось сохранить часы', 'err'); }
}
async function submitService(id, f){
  try { await API.saveService({id, name: f.name.value.trim(), category: f.category.value, duration: +f.duration.value, price: f.price.value === '' ? null : +f.price.value}); toast('Сохранено', 'ok'); closeModal(); loadServices(); }
  catch(e){ console.error(e); toast('Не получилось сохранить', 'err'); }
}
async function removeService(id){
  if(!confirm('Удалить услугу? Уже созданные записи останутся.')) return;
  try { await API.deleteService(id); toast('Удалено', 'ok'); closeModal(); loadServices(); } catch(e){ toast('Не получилось удалить', 'err'); }
}

/* ---------- views ---------- */
const pill = s => `<span class="pill ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
const petLine = b => { const [e, l] = sp(b.pet_species), i = b.pet_info || {}; return `${e} <b>${esc(b.pet_name || 'Питомец')}</b><span class="muted"> · ${esc(i.breed || l)}${i.birthday ? ', ' + ageText(i.birthday) : ''}</span>`; };
function row(b, opts = {}){
  const isNew = b.status === 'requested', fresh = isNew && !b.seen_at;
  return `<button class="row ${STATUS[b.status][1]} ${P.sel === b.id ? 'sel' : ''} ${fresh ? 'fresh' : ''}" onclick="select('${b.id}')">
    <span class="r-time">${opts.date ? `<small>${esc(dayLabel(b.date))}</small>` : ''}${esc(b.time || '—')}</span>
    <span class="r-main"><span class="r-pet">${petLine(b)}</span><span class="r-svc">${esc(b.service_name)}${b.prev_date ? ' · <span class="moved">перенесена</span>' : ''}</span></span>
    <span class="r-owner">${esc(b.client_name)}<small>${esc(b.client_phone || '')}</small></span>
    <span class="r-st">${fresh ? '<span class="dot" title="Новая, ещё не открыта"></span>' : ''}${pill(b.status)}${isNew && opts.ago !== false ? `<small>${esc(ago(b.created_at))}</small>` : ''}</span>
  </button>`;
}
function vRequests(){
  const list = requests();
  return `<div class="pane-head"><div><h1>Новые заявки</h1><p class="muted">Ждут ответа клиники. Ответьте как можно скорее — клиент видит статус в Pawly.</p></div></div>
    ${list.length ? `<div class="table">${list.map(b => row(b, {date: true})).join('')}</div>` : empty('✓', 'Все заявки разобраны', 'Новые появятся здесь сразу, со звуком.')}`;
}
function vToday(){
  const d = P.day, list = onDay(d).filter(b => P.filter === 'all' || (P.filter === 'new' ? b.status === 'requested' : b.status === P.filter));
  const dayAll = onDay(d), cnt = s => dayAll.filter(b => b.status === s).length;
  const reqOther = requests().filter(b => b.date !== d);
  const f = (k, l, n) => `<button class="seg ${P.filter === k ? 'on' : ''}" onclick="P.filter='${k}';render()">${l}${n != null ? ` <b>${n}</b>` : ''}</button>`;
  return `<div class="pane-head">
      <div class="daynav"><button class="btn icon" onclick="shiftDay(-1)" aria-label="Предыдущий день">‹</button><button class="btn" onclick="shiftDay(0)" ${d === today() ? 'disabled' : ''}>Сегодня</button><button class="btn icon" onclick="shiftDay(1)" aria-label="Следующий день">›</button>
        <h1>${esc(dayLabel(d))}<span class="muted">${d === today() || d === addDays(today(), 1) ? ', ' + esc(fmt(d, {weekday: 'long', day: 'numeric', month: 'long'})) : ''}</span></h1></div>
      <div class="segs">${f('all', 'Все', dayAll.length)}${f('new', 'Новые', cnt('requested'))}${f('accepted', 'Подтверждены', cnt('accepted'))}${f('completed', 'Выполнены', cnt('completed'))}</div>
    </div>
    ${reqOther.length && d === today() ? `<div class="callout" onclick="go('requests')"><b>${reqOther.length} ${plural(reqOther.length, 'новая заявка', 'новые заявки', 'новых заявок')}</b> на другие дни ждут ответа <span>Открыть →</span></div>` : ''}
    ${list.length ? `<div class="table"><div class="thead"><span>Время</span><span>Питомец и услуга</span><span>Владелец</span><span>Статус</span></div>${list.map(b => row(b, {ago: false})).join('')}</div>`
      : empty('📅', P.filter === 'all' ? 'На этот день записей нет' : 'Нет записей с этим статусом', 'Записи из Pawly появятся здесь автоматически.')}`;
}
function vWeek(){
  const days = Array.from({length: 7}, (_, i) => addDays(P.weekStart, i)), end = days[6];
  const title = `${fmt(days[0], {day: 'numeric', month: 'short'})} — ${fmt(end, {day: 'numeric', month: 'short', year: 'numeric'})}`;
  return `<div class="pane-head"><div class="daynav"><button class="btn icon" onclick="shiftWeek(-1)" aria-label="Предыдущая неделя">‹</button><button class="btn" onclick="shiftWeek(0)" ${P.weekStart === mondayOf(today()) ? 'disabled' : ''}>Эта неделя</button><button class="btn icon" onclick="shiftWeek(1)" aria-label="Следующая неделя">›</button><h1>${esc(title)}</h1></div>
      <div class="legend"><span class="lg new">Новая</span><span class="lg ok">Подтверждена</span><span class="lg done">Выполнена</span></div></div>
    <div class="week">${days.map(d => { const list = onDay(d).filter(b => b.status !== 'cancelled'); return `<div class="wcol ${d === today() ? 'today' : ''} ${d < today() ? 'past' : ''}">
      <button class="whead" onclick="openDay('${d}')"><span>${esc(fmt(d, {weekday: 'short'}))}</span><b>${parse(d).getDate()}</b><small>${list.length ? list.length + ' ' + plural(list.length, 'запись', 'записи', 'записей') : '—'}</small></button>
      <div class="wlist">${list.map(b => `<button class="chipb ${STATUS[b.status][1]} ${P.sel === b.id ? 'sel' : ''} ${b.status === 'requested' && !b.seen_at ? 'fresh' : ''}" onclick="select('${b.id}')"><b>${esc(b.time)}</b> ${sp(b.pet_species)[0]} ${esc(b.pet_name)}<small>${esc(b.service_name)}</small></button>`).join('')}</div></div>`; }).join('')}</div>`;
}
function vServices(){
  const list = P.services;
  return `<div class="pane-head"><div><h1>Услуги</h1><p class="muted">На эти услуги хозяева записываются в Pawly. Цены и длительность видны клиентам.</p></div><button class="btn primary" onclick="openService()">+ Добавить услугу</button></div>
    <div class="hours-card"><div><b>🕘 Часы работы</b><p class="muted">${esc(hoursLine(P.hours))}</p></div><button class="btn" onclick="openHours()">${P.hours ? 'Изменить' : 'Указать'}</button></div>
    ${!list ? `<div class="loading">Загрузка…</div>` : list.length ? `<div class="table svc"><div class="thead"><span>Услуга</span><span>Раздел</span><span>Длительность</span><span>Цена</span></div>${list.map(s => `<button class="row" onclick="openService('${s.id}')"><span class="r-main"><b>${esc(s.name)}</b></span><span>${esc(CATS[s.category] || s.category)}</span><span>${esc(minutes(s.duration) || '—')}</span><span class="num">${s.price == null ? '<span class="muted">по запросу</span>' : money(s.price)}</span></button>`).join('')}</div>`
      : empty('🩺', 'Пока нет услуг', 'Добавьте услуги, и клиника появится в Pawly с кнопкой «Записаться».')}`;
}
const empty = (ic, t, s) => `<div class="empty"><div class="e-ic">${ic}</div><b>${t}</b><p class="muted">${s}</p></div>`;
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };

function vDetail(){
  const b = byId(P.sel);
  if(!b) return `<div class="detail-empty"><div class="e-ic">🐾</div><b>Выберите запись</b><p class="muted">Здесь будут данные питомца и владельца, и кнопки ответа.</p></div>`;
  const i = b.pet_info || {}, [e, l] = sp(b.pet_species), hist = visits(b);
  const kv = [['Вид', l], ['Порода', i.breed], ['Пол', i.sex ? ({Male: 'Мальчик', Female: 'Девочка'}[i.sex] || i.sex) : ''], ['Возраст', i.birthday ? `${ageText(i.birthday)} · ${fmt(i.birthday, {day: 'numeric', month: 'short', year: 'numeric'})}` : ''],
    ['Вес', i.weight ? `${String(i.weight).replace('.', ',')} кг` : ''], ['Чип', i.microchip], ['Питание', i.food]].filter(x => x[1]);
  const warn = [i.allergies ? `Аллергия: ${i.allergies}` : '', i.meds ? `Лекарства: ${i.meds}` : ''].filter(Boolean);
  const acts = b.status === 'requested'
    ? `<button class="btn ok big" onclick="confirmBooking('${b.id}')">✓ Подтвердить</button><button class="btn big" onclick="openReschedule('${b.id}')">↻ Перенести</button><button class="btn danger ghost big" onclick="openDecline('${b.id}')">✕ Отказать</button>`
    : b.status === 'accepted'
    ? `${b.date <= today() ? `<button class="btn ok big" onclick="completeBooking('${b.id}')">✓ Визит состоялся</button>` : ''}<button class="btn big" onclick="openReschedule('${b.id}')">↻ Перенести</button><button class="btn danger ghost big" onclick="openDecline('${b.id}')">Отменить</button>` : '';
  return `<div class="d-top"><button class="btn icon close" onclick="closeDrawer()" aria-label="Закрыть">✕</button>${pill(b.status)}<span class="muted sm">Заявка ${esc(ago(b.created_at))}</span></div>
    <div class="d-when"><b>${esc(dayLabel(b.date))}, ${esc(b.time || '—')}</b><span>${esc(fmt(b.date, {weekday: 'long', day: 'numeric', month: 'long'}))}</span>
      ${b.prev_date ? `<span class="moved">Перенесена с ${esc(dayLabel(b.prev_date).toLowerCase())}, ${esc(b.prev_time || '')}</span>` : ''}</div>
    <div class="d-svc"><span>${esc(b.service_name)}</span><b>${money(b.price)}</b></div>
    ${acts ? `<div class="d-acts">${acts}</div>` : ''}
    ${b.partner_note ? `<div class="note mine"><small>Ваш ответ клиенту</small>${esc(b.partner_note)}</div>` : ''}
    ${b.comment ? `<div class="note"><small>Комментарий владельца</small>${esc(b.comment)}</div>` : ''}
    <section class="d-card"><h3>${e} ${esc(b.pet_name || 'Питомец')}</h3>
      ${warn.length ? `<div class="warn">⚠ ${warn.map(esc).join('<br>')}</div>` : ''}
      <dl>${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${i.notes ? `<p class="sm"><span class="muted">Особенности:</span> ${esc(i.notes)}</p>` : ''}
      ${!i.breed && !i.birthday && !i.weight ? `<p class="muted sm">Подробный профиль питомца клиент не заполнил.</p>` : ''}</section>
    <section class="d-card"><h3>👤 Владелец</h3>
      <div class="owner"><div><b>${esc(b.client_name)}</b>${b.client_phone ? `<a href="${telHref(b.client_phone)}">${esc(b.client_phone)}</a>` : '<span class="muted sm">Телефон не указан</span>'}</div>
        ${b.client_phone ? `<div class="owner-acts"><a class="btn sm" href="${telHref(b.client_phone)}">Позвонить</a><a class="btn sm" href="https://wa.me/${esc(b.client_phone.replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a></div>` : ''}</div></section>
    <section class="d-card"><h3>🗂 История визитов в вашу клинику</h3>
      ${hist.length ? `<ul class="hist">${hist.slice(0, 6).map(h => `<li><button onclick="select('${h.id}')"><span>${esc(fmt(h.date, {day: 'numeric', month: 'short', ...(h.date.slice(0, 4) !== today().slice(0, 4) ? {year: 'numeric'} : {})}))}</span><span class="grow">${esc(h.service_name)}</span>${pill(h.status)}</button></li>`).join('')}</ul>` : `<p class="muted sm">Первый визит ${esc(b.pet_name)} через Pawly.</p>`}</section>`;
}

function renderStatus(){
  const el = $('#sync'); if(!el) return;
  const ok = !P.error, t = P.lastSync ? P.lastSync.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'}) : '';
  el.className = 'sync ' + (ok ? (P.realtime ? 'on' : 'poll') : 'off');
  el.innerHTML = `<i></i>${ok ? (P.realtime ? 'Онлайн' : 'Обновлено ' + t) : 'Нет связи'}`;
  el.title = ok ? (P.realtime ? 'Новые записи появляются мгновенно' : 'Список обновляется каждые 20 секунд') : P.error;
}

function render(){
  const app = $('#app');
  if(P.me === undefined){ app.innerHTML = `<div class="splash"><img class="logo-mark" src="icon-192.png" alt=""></div>`; return; }
  if(!P.me) return renderLogin();
  if(P.me.role !== 'company') return renderNoAccess();
  const reqN = requests().length, newN = unseen().length;
  const tab = (v, l, n) => `<button class="tab ${P.view === v ? 'on' : ''}" onclick="go('${v}')">${l}${n ? ` <span class="badge ${v === 'requests' && newN ? 'hot' : ''}">${n}</span>` : ''}</button>`;
  const needsNotif = !prefs.askedNotif && 'Notification' in window && Notification.permission === 'default';
  const body = !P.bookings ? `<div class="loading">Загружаем записи…</div>` : {today: vToday, week: vWeek, requests: vRequests, services: vServices}[P.view]();
  const scroll = app.querySelector('.list-pane')?.scrollTop || 0;
  app.innerHTML = `<header class="top">
      <div class="brand"><img class="logo-mark" src="icon-192.png" alt=""><span>Pawly <b>Partner</b></span></div>
      <nav class="tabs">${tab('today', 'День')}${tab('week', 'Неделя')}${tab('requests', 'Заявки', reqN)}${tab('services', 'Услуги')}</nav>
      <div class="top-right">
        <span id="sync"></span>
        <button class="btn top-btn ${prefs.sound ? '' : 'muted-on'}" onclick="toggleSound()" title="${prefs.sound ? 'Звук включён' : 'Звук выключен'}">${prefs.sound ? '🔔' : '🔕'}</button>
        <details class="acct"><summary><span class="clinic">${esc(P.me.name)}</span><span class="caret">▾</span></summary>
          <div class="menu"><div class="muted sm">${esc(P.me.email)}</div>${P.me.shop?.kinds ? `<div class="sm">${P.me.shop.kinds.map(k => esc(CATS[k] || k)).join(' · ')}</div>` : ''}
            <button class="btn sm" onclick="enableNotifications()">Уведомления браузера</button><button class="btn sm" onclick="signOut()">Выйти</button></div></details>
      </div></header>
    ${DEMO ? `<div class="demo-bar">Демо-режим: записи-примеры, хранятся только на этом устройстве. Через несколько секунд «придёт» новая запись.</div>` : ''}
    ${needsNotif ? `<div class="setup-bar">🔔 Чтобы не пропустить запись, включите звук и уведомления. <button class="btn sm primary" onclick="enableNotifications()">Включить</button><button class="btn sm ghost" onclick="prefs.askedNotif=true;savePrefs();render()">Позже</button></div>` : ''}
    ${P.alerts.length ? `<div class="alerts">${P.alerts.map(b => `<div class="alert" onclick="select('${b.id}')"><span class="a-ic">🔔</span><div><b>Новая запись: ${sp(b.pet_species)[0]} ${esc(b.pet_name)} · ${esc(b.service_name)}</b><span>${esc(dayLabel(b.date))}, ${esc(b.time)} · ${esc(b.client_name)}</span></div><button class="btn sm primary">Открыть</button><button class="x" onclick="event.stopPropagation();P.alerts=P.alerts.filter(a=>a.id!=='${b.id}');render()" aria-label="Скрыть">✕</button></div>`).join('')}</div>` : ''}
    ${P.error ? `<div class="err-bar">${esc(P.error)}</div>` : ''}
    <div class="work ${P.view === 'services' ? 'single' : ''} ${P.drawer ? 'drawer-open' : ''}">
      <section class="list-pane">${body}</section>
      ${P.view === 'services' ? '' : `<aside class="detail">${vDetail()}</aside><div class="scrim" onclick="closeDrawer()"></div>`}
    </div>`;
  const lp = app.querySelector('.list-pane'); if(lp) lp.scrollTop = scroll;
  renderStatus();
}

function renderLogin(){
  $('#app').innerHTML = `<div class="login"><form class="login-card" onsubmit="event.preventDefault();doSignIn(this)">
      <div class="brand big"><img class="logo-mark" src="icon-192.png" alt=""><span>Pawly <b>Partner</b></span></div>
      <p class="muted">Рабочее место клиники и груминг-салона: записи клиентов из приложения Pawly.</p>
      <label class="fld"><span>Почта</span><input name="email" type="email" autocomplete="username" required autofocus></label>
      <label class="fld"><span>Пароль</span><input name="password" type="password" autocomplete="current-password" required></label>
      <div class="login-err" id="lerr"></div>
      <button class="btn primary big wide">Войти</button>
      <button type="button" class="link" onclick="doReset(this.form)">Забыли пароль?</button>
    </form>
    <p class="login-foot">Доступ выдаёт команда Pawly. Хотите подключить клинику?${CFG.partnerPhone ? ` <a href="${telHref(CFG.partnerPhone)}">${esc(CFG.partnerPhone)}</a>` : ''}<br><a href="?demo">Посмотреть демо</a> · <a href="../privacy.html#ru" target="_blank" rel="noopener">Конфиденциальность</a></p></div>`;
}
function renderNoAccess(){
  $('#app').innerHTML = `<div class="login"><div class="login-card"><div class="brand big"><img class="logo-mark" src="icon-192.png" alt=""><span>Pawly <b>Partner</b></span></div>
    <h2>Нет доступа</h2><p>Аккаунт <b>${esc(P.me.email)}</b> не подключён как партнёр. Pawly Partner — для клиник и салонов, которые подключила команда Pawly.</p>
    ${CFG.partnerPhone ? `<p>Чтобы подключиться, позвоните: <a href="${telHref(CFG.partnerPhone)}">${esc(CFG.partnerPhone)}</a></p>` : ''}
    <button class="btn wide" onclick="signOut()">Выйти</button><a class="link" href="${OWNER_APP}">Открыть приложение Pawly</a></div></div>`;
}
async function doSignIn(f){
  const btn = f.querySelector('button.primary'); btn.disabled = true; $('#lerr').textContent = '';
  try { P.me = await API.signIn(f.email.value, f.password.value); start(); }
  catch(e){ $('#lerr').textContent = e.message; btn.disabled = false; }
}
async function doReset(f){
  if(!f.email.value) { $('#lerr').textContent = 'Введите почту, и мы пришлём ссылку для нового пароля.'; return; }
  try { await API.resetPassword(f.email.value); $('#lerr').textContent = ''; toast('Письмо со ссылкой отправлено на ' + f.email.value, 'ok'); } catch(e){ $('#lerr').textContent = e.message; }
}
async function signOut(){ await API.signOut(); P.me = null; P.bookings = null; P.services = null; P.known = null; P.sel = null; stopTitle(); clearInterval(P.poll); if(DEMO) location.href = location.pathname; else render(); }

/* ---------- start ---------- */
function start(){
  render();
  if(!P.me || P.me.role !== 'company') return;
  refresh();
  API.listen(refresh);
  clearInterval(P.poll);
  P.poll = setInterval(() => { if(!document.hidden || !P.realtime) refresh(); }, 20000);
  setInterval(renderStatus, 30000);
  // the date changes at midnight on a reception screen that is never closed
  let d0 = today(); setInterval(() => { if(today() !== d0){ if(P.day === d0) P.day = today(); d0 = today(); refresh(); } }, 60000);
}
document.addEventListener('visibilitychange', () => { if(!document.hidden && P.me) refresh(); });
// browsers allow sound only after the first click on the page
document.addEventListener('pointerdown', () => { if(prefs.sound && !audioCtx){ try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} } }, {once: true});
(async () => {
  try { P.me = await API.session(); } catch(e){ console.error(e); P.me = null; }
  start();
  if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
