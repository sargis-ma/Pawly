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
const fmt = (s, o) => fmtDate(parse(s), o);
const dayLabel = s => s === today() ? t('d.today') : s === addDays(today(), 1) ? t('d.tomorrow') : s === addDays(today(), -1) ? t('d.yesterday') : fmt(s, {weekday:'short', day:'numeric', month:'short'});
// "today / tomorrow / yesterday" in the middle of a sentence
const dayLow = s => s === today() || s === addDays(today(), 1) || s === addDays(today(), -1) ? dayLabel(s).toLowerCase() : dayLabel(s);
// many phones have no Armenian number data ("30,500"); Armenian writes 30 500 like Russian
const numLocale = () => { const l = locale(); if(LANG !== 'hy') return l; try { return Intl.NumberFormat.supportedLocalesOf([l]).length ? l : 'ru-RU'; } catch(e){ return 'ru-RU'; } };
const money = n => n == null ? '—' : new Intl.NumberFormat(numLocale()).format(n) + ' ֏';
const minutes = n => !n ? '' : n < 60 ? t('u.min', {n}) : n % 60 ? t('u.hmin', {h: n / 60 | 0, m: n % 60}) : t('u.h', {h: n / 60});
const ago = ts => { const m = Math.round((Date.now() - new Date(ts)) / 6e4); return m < 1 ? t('ago.now') : m < 60 ? t('ago.min', {n: m}) : m < 1440 ? t('ago.h', {n: Math.round(m / 60)}) : fmtDate(new Date(ts), {day:'numeric', month:'short'}); };
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
const loadPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch(e){ return {}; } };
const prefs = Object.assign({sound: true}, loadPrefs());
const savePrefs = () => localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
// species: origami icons from ../species.js; other icons: line icons from ../icons.js (ic = 1em, icon = px)
const sp = k => SPECIES_KEYS.includes(k) ? [speciesIcon(k), t('sp.' + k)] : [speciesIcon('other'), t('sp.other')];
const STATUS = {requested:'new', accepted:'ok', declined:'no', cancelled:'off', completed:'done', no_show:'miss'};
const CAT_IC = {vet:'stetho', grooming:'scissors', hotel:'bed', training:'cap', visits:'home', other:'paw'};   // icon names
const catName = k => CAT_IC[k] ? t('cat.' + k) : k;
const DURATIONS = [10,15,20,30,45,60,90,120,180,240];
const SLOTS = Array.from({length: 27}, (_, i) => { const m = 8 * 60 + i * 30; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const declineReasons = () => [t('dr.1'), t('dr.2'), t('dr.3'), t('dr.4')];
function ageText(bd){
  if(!bd) return ''; const b = parse(bd), n = new Date(); let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if(n.getDate() < b.getDate()) m--;
  if(m < 1) return t('age.lt1'); if(m < 12) return t('age.m', {n: m});
  const y = m / 12 | 0, r = m % 12;
  return r ? `${t('age.y', {n: y})} ${t('age.m', {n: r})}` : t('age.y', {n: y});
}

/* ---------- live backend (Supabase) ---------- */
function loadScript(src){ return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }
const Live = {
  async init(){
    if(this.sb) return;
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth:{storageKey:'pawly-partner-auth'}});
    // The sign-in can end without «Выйти» here (signed out on another device, or it could not be renewed).
    // Then every call goes out as a signed-out visitor, so the screen must go back to the login (sessionEnded).
    this.sb.auth.onAuthStateChange?.(ev => { if(ev === 'SIGNED_OUT' && !this.leaving) setTimeout(sessionEnded, 0); });
  },
  async leave(fn){ this.leaving = true; try { return await fn(); } finally { this.leaving = false; } },
  ok({data, error}){ if(error) throw error; return data; },
  async session(){
    await this.init(); const {data:{session}} = await this.sb.auth.getSession(); if(!session) return null;
    const p = this.ok(await this.sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle());
    // a sign-in kept on this computer for an account that no longer exists: forget it, show the login
    if(!p){ await this.leave(() => this.sb.auth.signOut({scope: 'local'})); return null; }
    const shop = p.role === 'company' ? this.ok(await this.sb.from('shops').select('*').eq('owner_id', p.id).maybeSingle()) : null;
    return {id: p.id, role: p.role, email: session.user.email, name: shop?.name || p.name, shop};
  },
  async signIn(email, password){
    await this.init(); const {error} = await this.sb.auth.signInWithPassword({email: email.trim(), password});
    if(error) throw new Error(/not confirmed/i.test(error.message) ? t('err.notConfirmed') : t('err.badLogin'));
    return this.session();
  },
  async resetPassword(email){
    await this.init(); const {error} = await this.sb.auth.resetPasswordForEmail(email.trim(), {redirectTo: OWNER_APP});
    if(error) throw new Error(/rate|seconds/i.test(error.message) ? t('err.wait') : error.message);
  },
  async signOut(){ await this.init(); this.stop(); await this.leave(() => this.sb.auth.signOut()); },
  async bookings(){
    const me = P.me.id;
    const bs = this.ok(await this.sb.from('bookings').select('*').eq('specialist_id', me).gte('date', addDays(today(), -730)).order('date').order('time').limit(3000));
    const ids = [...new Set(bs.map(b => b.client_id).filter(Boolean))];
    const [names, phones] = ids.length ? await Promise.all([
      this.sb.from('profiles').select('id,name').in('id', ids).then(r => this.ok(r)),
      this.sb.from('contacts').select('id,phone').in('id', ids).then(r => this.ok(r))]) : [[], []];
    // a booking by phone (supabase/partner_clients.sql) has no Pawly account: name and phone are in the booking
    // (no client and no name: the owner deleted their Pawly account)
    return bs.map(b => ({...b, pet_info: b.pet_info || {}, manual: !b.client_id && !!b.manual_name,
      client_name: b.client_id ? names.find(n => n.id === b.client_id)?.name || t('client.fallback') : b.manual_name || t('client.fallback'),
      client_phone: b.client_id ? phones.find(c => c.id === b.client_id)?.phone || '' : b.manual_phone}));
  },
  async notes(){
    const {data, error} = await this.sb.from('visit_notes').select('booking_id,note').eq('provider_id', P.me.id).limit(5000);
    if(error){ console.warn('visit notes', error.message); return {}; }   // partner_clients.sql not run yet
    return Object.fromEntries(data.map(n => [n.booking_id, n.note]));
  },
  async saveNote(id, note){
    this.ok(note ? await this.sb.from('visit_notes').upsert({booking_id: id, provider_id: P.me.id, note, updated_at: new Date().toISOString()})
                 : await this.sb.from('visit_notes').delete().eq('booking_id', id));
  },
  async addBooking(f){
    return this.ok(await this.sb.rpc('partner_add_booking', {p_service: f.service_id, p_date: f.date, p_time: f.time, p_name: f.name, p_phone: f.phone,
      p_pet_name: f.pet_name, p_pet_species: f.pet_species, p_note: f.note, ...(f.staff_id ? {p_staff: f.staff_id} : {})}));
  },
  // staff with own calendars (supabase/staff.sql)
  async staff(){
    const {data, error} = await this.sb.from('staff').select('*').eq('provider_id', P.me.id).order('sort').order('created_at');
    if(error){ console.warn('staff', error.message); return []; }   // staff.sql not run yet
    return data;
  },
  async saveStaff(x){
    const {id, ...f} = x;
    this.ok(id ? await this.sb.from('staff').update(f).eq('id', id) : await this.sb.from('staff').insert({...f, provider_id: P.me.id}));
  },
  async deleteStaff(id){ this.ok(await this.sb.from('staff').delete().eq('id', id)); },
  async setStaff(id, staff){ this.ok(await this.sb.rpc('partner_set_staff', {p_booking: id, p_staff: staff || null})); },
  async services(){ return this.ok(await this.sb.from('services').select('*').eq('specialist_id', P.me.id).order('created_at')); },
  async saveService(s){
    const row = {category: s.category, name: s.name, price: s.price, duration: s.duration, specialist_id: P.me.id};
    this.ok(s.id ? await this.sb.from('services').update(row).eq('id', s.id) : await this.sb.from('services').insert(row));
  },
  async deleteService(id){ this.ok(await this.sb.from('services').delete().eq('id', id)); },
  async hours(){ return this.ok(await this.sb.from('work_hours').select('*').eq('provider_id', P.me.id).maybeSingle()); },
  async profile(){ return this.ok(await this.sb.from('shops').select('*').eq('owner_id', P.me.id).maybeSingle()); },
  async saveProfile(f){ this.ok(await this.sb.from('shops').update(f).eq('owner_id', P.me.id)); },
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
    if(!d || d.day !== today() || d.lang !== LANG){ const h = d?.hours, pf = d?.profile, st = d?.lang === LANG ? d?.staff : null; d = this.seed(); if(h) d.hours = h; if(pf) d.profile = pf; if(st) d.staff = st; this.save(d); }
    return d;
  },
  save(d){ localStorage.setItem(DEMO_KEY, JSON.stringify(d)); },
  seed(){
    const t0 = today(), at = (h) => new Date(Date.now() - h * 36e5).toISOString();
    const T = PL_DEMO[LANG], clients = T.clients.slice(0, 7).map((n, i) => [n, '+374 00 000 10' + (i + 1)]);
    // [name, breed, allergies, notes] come from PL_DEMO in the current language
    const pet = (i, species, info) => { const [name, breed, allergies, notes] = T.pets[i]; return [name, species, {breed, ...info, ...(allergies ? {allergies} : {}), ...(notes ? {notes} : {})}]; };
    const pets = [
      pet(0, 'dog', {sex:'Female', birthday: addDays(t0, -1500), weight: 29.2}),
      pet(1, 'cat', {sex:'Male', birthday: addDays(t0, -850), weight: 5.1}),
      pet(2, 'dog', {sex:'Male', birthday: addDays(t0, -2300), weight: 9.4}),
      pet(3, 'cat', {sex:'Male', birthday: addDays(t0, -400), weight: 6.8}),
      pet(4, 'dog', {sex:'Male', birthday: addDays(t0, -1100), weight: 7.2, microchip:'985 112 004 553 210'}),
      pet(5, 'rabbit', {sex:'Female', birthday: addDays(t0, -300), weight: 1.4}),
      pet(6, 'dog', {sex:'Male', birthday: addDays(t0, -700), weight: 3.1})];
    const svc = [['s1','vet',0,5000,30],['s2','vet',1,8000,20],['s3','grooming',2,15000,120],['s4','grooming',3,2000,15],['s5','vet',4,12000,40],['s6','vet',5,10000,20]]
      .map(([id, category, n, price, duration]) => ({id, category, name: T.svc[n], price, duration}));
    const staff = T.staff.map(([name, title], i) => ({id: 'st' + (i + 1), name, title, days: null, service_ids: i ? ['s3', 's4'] : ['s1', 's2', 's5', 's6'], days_off: [], active: true, sort: i}));
    const bookings = []; let n = 0;
    const add = (ci, pi, si, dayOff, time, status, extra = {}) => {
      const s = svc[si], [pn, ps, info] = pets[pi];
      bookings.push({id: 'b' + (++n), client_id: 'c' + ci, client_name: clients[ci][0], client_phone: clients[ci][1], service_id: s.id, service_name: s.name, price: s.price,
        pet_name: pn, pet_species: ps, pet_info: info, date: addDays(t0, dayOff), time, comment: '', status, partner_note: '', prev_date: null, prev_time: null,
        created_at: at(extra.h ?? 30), seen_at: status === 'requested' && !extra.seen ? null : at(1), staff_id: s.category === 'grooming' ? 'st2' : 'st1', ...extra});
    };
    add(0, 0, 2, 0, '10:00', 'accepted', {h: 50});
    add(1, 1, 1, 0, '11:30', 'accepted', {h: 40, comment: T.c1});
    add(2, 2, 0, 0, '13:00', 'requested', {h: 0.3, comment: T.c2});
    add(3, 3, 3, 0, '15:30', 'accepted', {h: 26});
    add(4, 4, 4, 0, '17:00', 'completed', {h: 70});
    add(5, 5, 0, 1, '10:30', 'requested', {h: 1.2, seen: true, comment: T.c3});
    add(6, 6, 2, 1, '12:00', 'accepted', {h: 20, prev_date: addDays(t0, 1), prev_time: '11:00', partner_note: T.moved});
    add(0, 0, 1, 2, '09:30', 'accepted', {h: 10});
    add(1, 1, 5, 3, '14:00', 'requested', {h: 3, seen: true});
    add(2, 2, 2, 4, '11:00', 'accepted', {h: 60});
    add(3, 3, 0, 5, '16:00', 'declined', {h: 15, partner_note: t('dr.1')});
    add(4, 4, 1, -7, '12:00', 'completed', {h: 200});
    add(0, 0, 0, -30, '10:00', 'completed', {h: 800});
    add(0, 0, 3, -60, '10:00', 'completed', {h: 1500});
    return {day: t0, lang: LANG, svc, staff, bookings, next: 0};
  },
  async session(){ return {id: 'demo', role: 'company', email: 'demo@pawly.am', name: t('demo.name'), demo: true}; },
  async signIn(){ return this.session(); },
  async resetPassword(){},
  async signOut(){ localStorage.removeItem(DEMO_KEY); },
  async bookings(){ return this.db().bookings; },
  async services(){ return this.db().svc; },
  async saveService(s){ const d = this.db(); if(s.id) Object.assign(d.svc.find(x => x.id === s.id), s); else d.svc.push({...s, id: 's' + Date.now()}); this.save(d); },
  async deleteService(id){ const d = this.db(); d.svc = d.svc.filter(x => x.id !== id); this.save(d); },
  async hours(){ return this.db().hours || null; },
  async saveHours(h){ const d = this.db(); d.hours = h; this.save(d); },
  async profile(){ const d = this.db(); return {id: 'demo-shop', name: t('demo.name'), kinds: ['vet', 'grooming'], is_listed: true, about: '', logo: null, photo: null, phone: '', address: '', ...d.profile}; },
  async saveProfile(f){ const d = this.db(); d.profile = {...d.profile, ...f}; this.save(d); },
  upd(id, f){ const d = this.db(), b = d.bookings.find(x => x.id === id); Object.assign(b, f(b)); this.save(d); },
  async answer(id, status, note){ this.upd(id, b => ({status, partner_note: note || '', seen_at: b.seen_at || new Date().toISOString()})); },
  async reschedule(id, date, time, note){ this.upd(id, b => ({prev_date: b.prev_date || b.date, prev_time: b.prev_time || b.time, date, time, status: 'accepted', partner_note: note || '', seen_at: b.seen_at || new Date().toISOString()})); },
  async markSeen(id){ this.upd(id, b => ({seen_at: b.seen_at || new Date().toISOString()})); },
  async notes(){ return this.db().notes || {}; },
  async saveNote(id, note){ const d = this.db(); d.notes = {...d.notes, [id]: note}; if(!note) delete d.notes[id]; this.save(d); },
  async staff(){ return this.db().staff || []; },
  async saveStaff(x){ const d = this.db(); d.staff = d.staff || []; if(x.id) Object.assign(d.staff.find(y => y.id === x.id), x); else d.staff.push({...x, id: 'st' + Date.now(), active: true, sort: d.staff.length}); this.save(d); },
  async deleteStaff(id){ const d = this.db(); d.staff = d.staff.filter(x => x.id !== id); d.bookings.forEach(b => { if(b.staff_id === id) b.staff_id = null; }); this.save(d); },
  async setStaff(id, staff){ this.upd(id, () => ({staff_id: staff || null})); },
  async addBooking(f){
    const d = this.db(), s = d.svc.find(x => x.id === f.service_id), id = 'm' + Date.now();
    d.bookings.push({id, client_id: null, manual: true, client_name: f.name, client_phone: f.phone, manual_name: f.name, manual_phone: f.phone, service_id: s.id, service_name: s.name, price: s.price,
      pet_name: f.pet_name, pet_species: f.pet_species, pet_info: {}, date: f.date, time: f.time, comment: f.note, status: 'accepted', partner_note: '', prev_date: null, prev_time: null,
      created_at: new Date().toISOString(), seen_at: new Date().toISOString(), staff_id: f.staff_id || pickStaff(f.service_id, f.date, f.time) || null});
    this.save(d); return id;
  },
  // a new booking "arrives" shortly after opening the demo, so the alert can be seen and heard
  listen(onChange){
    P.realtime = true;
    clearTimeout(this.tm);
    this.tm = setTimeout(() => {
      const d = this.db(); if(d.next) return; d.next = 1;
      const T = PL_DEMO[LANG];
      d.bookings.push({id: 'b-new', client_id: 'c7', client_name: T.clients[7], client_phone: '+374 00 000 108', service_id: 's1', service_name: T.svc[0], price: 5000,
        pet_name: T.pets[7][0], pet_species: 'cat', pet_info: {breed: T.pets[7][1], sex: 'Female', birthday: addDays(today(), -1200), weight: 4.6, notes: T.pets[7][3]},
        date: addDays(today(), 1), time: '15:00', comment: T.c4, status: 'requested', partner_note: '', created_at: new Date().toISOString(), seen_at: null, staff_id: d.staff?.[0]?.id || null});
      this.save(d); onChange();
    }, 7000);
  },
  stop(){ clearTimeout(this.tm); }
};
const API = DEMO ? Demo : Live;

/* ---------- state ---------- */
const P = {openId: new URLSearchParams(location.search).get('b'), me: undefined, bookings: null, services: null, view: 'today', day: today(), weekStart: mondayOf(today()), sel: null, filter: 'all', staffF: 'all', staff: [], sxPer: 'month', sxStart: null,
  realtime: false, lastSync: null, error: null, known: null, alerts: [], drawer: false};

async function refresh(){
  if(!P.me) return;
  try {
    const [list, notes, staff] = await Promise.all([API.bookings(), API.notes().catch(() => ({})), API.staff().catch(() => [])]);
    P.notes = notes; P.staff = staff;
    const fresh = P.known ? list.filter(b => b.status === 'requested' && !P.known.has(b.id)) : [];
    P.known = new Set(list.map(b => b.id));
    P.bookings = list; P.lastSync = new Date(); P.error = null;
    if(fresh.length) alertNew(fresh);
    if(P.openId && byId(P.openId)){ const id = P.openId; P.openId = null; if(location.search.includes('b=')) history.replaceState(null, '', location.pathname + location.search.replace(/[?&]b=[^&]*/, '').replace(/^&/, '?')); P.view = ['services', 'clients', 'stats'].includes(P.view) ? 'today' : P.view; P.day = byId(id).date; select(id); return; }
  } catch(e){ if(await sessionGone(e)) return; console.error(e); P.error = t('err.offline'); }
  render();
}
// «permission denied for table …» is what the database answers a signed-out visitor: the sign-in ended
// while Partner was open. Then go back to the login (no error report); with a live sign-in it is a real problem.
async function sessionGone(e){
  if(DEMO || !/permission denied/.test(e?.message || '')) return false;
  const {data} = await API.sb.auth.getSession().catch(() => ({data: {}}));
  if(data?.session) return false;
  sessionEnded(); return true;
}
function sessionEnded(){
  if(DEMO || !P.me) return;
  API.stop(); clearInterval(P.poll); stopTitle();
  P.me = null; P.bookings = null; P.services = null; P.known = null; P.sel = null;
  toast(t('err.sessionEnded')); render();
}
async function loadServices(){
  try { P.services = await API.services(); } catch(e){ console.error(e); P.services = []; }
  try { P.hours = await API.hours(); } catch(e){ console.warn('no work hours', e); P.hours = null; }   // null: not set or work_hours.sql not run yet
  try { P.profile = await API.profile(); } catch(e){ console.warn('no company card', e); P.profile = null; }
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
  titleTimer = setInterval(() => { on = !on; document.title = on ? t('alert.title', {n: unseen().length}) : 'Pawly Partner'; }, 1000);
  // with server push on, the notification comes from the server (also when this window is closed): don't show it twice
  if(!prefs.push && 'Notification' in window && Notification.permission === 'granted'){
    const b = list[0], body = `${b.pet_name} · ${b.service_name}\n${dayLabel(b.date)}, ${b.time}`;
    navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification(t('alert.notif'), {body, icon: 'icon-192.png', tag: 'booking-' + b.id})
      : new Notification(t('alert.notif'), {body, icon: 'icon-192.png'})).catch(() => {});
  }
}
function stopTitle(){ clearInterval(titleTimer); titleTimer = null; document.title = 'Pawly Partner'; }
window.addEventListener('focus', () => { if(!unseen().length) stopTitle(); });

/* ---------- derived data ---------- */
const all = () => P.bookings || [];
const unseen = () => all().filter(b => b.status === 'requested' && !b.seen_at);
const requests = () => all().filter(b => b.status === 'requested' && b.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const onDay = d => all().filter(b => b.date === d && b.status !== 'declined').sort((a, b) => a.time.localeCompare(b.time));
// one client: a Pawly account, or (booked by phone) the same phone number / name
const clientKey = b => b.client_id || (b.manual ? 'm:' + (String(b.client_phone || '').replace(/\D/g, '') || String(b.client_name || '').trim().toLowerCase()) : 'gone:' + b.id);
const visits = b => all().filter(x => clientKey(x) === clientKey(b) && x.pet_name === b.pet_name && x.id !== b.id).sort((a, c) => (c.date + c.time).localeCompare(a.date + a.time));
const byId = id => all().find(b => b.id === id);

/* ---------- actions ---------- */
function toast(msg, kind){ const t = $('#toast'); t.textContent = msg; t.className = 'show ' + (kind || ''); clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 3200); }
async function run(fn, okMsg){
  try { await fn(); toast(okMsg, 'ok'); closeModal(); await refresh(); return true; }
  catch(e){ console.error(e); toast(/invalid status/i.test(e.message) ? t('err.changed') : /past/i.test(e.message) ? t('err.past') : t('err.generic'), 'err'); refresh(); return false; }
}
function select(id){
  P.sel = id; P.drawer = true; P.alerts = P.alerts.filter(a => a.id !== id);
  const b = byId(id);
  if(b && b.status === 'requested' && !b.seen_at){ b.seen_at = new Date().toISOString(); API.markSeen(id).catch(() => {}); if(!unseen().length) stopTitle(); }
  render();
}
/* ---------- language ---------- */
function setLang(l){
  if(!PL[l] || l === LANG) return;
  LANG = l; prefs.lang = l; savePrefs(); document.documentElement.lang = l;
  if(pushSub) pushSetup();   // push texts follow the chosen language
  closeModal(); stopTitle();
  if(DEMO){ P.me.name = t('demo.name'); P.known = null; P.alerts = []; refresh(); if(P.services) loadServices(); }   // demo records are in the chosen language
  render();
}
const langSelect = cls => `<select class="${cls}" onchange="setLang(this.value)" aria-label="${t('m.lang')}" title="${t('m.lang')}">${Object.keys(PL_LANGS).map(l => `<option value="${l}" ${l === LANG ? 'selected' : ''}>${PL_SHORT[l]}</option>`).join('')}</select>`;
const langPills = () => `<div class="lang-pills" role="group" aria-label="${t('m.lang')}">${Object.entries(PL_LANGS).map(([l, n]) => `<button type="button" class="${l === LANG ? 'on' : ''}" onclick="setLang('${l}')">${n}</button>`).join('')}</div>`;
function closeDrawer(){ P.drawer = false; render(); }
function go(view){ P.view = view; if(view === 'services' && !P.services) loadServices(); render(); }
function shiftDay(n){ P.day = n ? addDays(P.day, n) : today(); render(); }
function shiftWeek(n){ P.weekStart = n ? addDays(P.weekStart, 7 * n) : mondayOf(today()); render(); }
function openDay(d){ P.day = d; P.view = 'today'; render(); }
const confirmBooking = id => run(() => API.answer(id, 'accepted', ''), t('ok.confirmed'));
const completeBooking = id => run(() => API.answer(id, 'completed', byId(id)?.partner_note || ''), t('ok.completed'));
function toggleSound(){
  prefs.sound = !prefs.sound; savePrefs();
  if(prefs.sound){ chime(); toast(t('sound.on')); } else toast(t('sound.off'));
  render();
}
async function enableNotifications(){
  prefs.askedNotif = true; savePrefs();
  if(!('Notification' in window)) return toast(t('notif.unsupported'));
  const r = await Notification.requestPermission();
  chime();
  if(r === 'granted') await pushSetup();
  toast(r === 'granted' ? t('notif.on') : t('notif.denied'));
  render();
}

/* ---------- push from the server: new bookings arrive even when Pawly Partner is closed ---------- */
// Needs supabase/partner_push.sql (and the push setup of the Pawly app: push.sql, push_secret.sql, send-reminders).
const VAPID = CFG.vapidPublicKey || '';
const pushSupported = () => !DEMO && !!VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol === 'https:';
let pushSub = null;
function b64uBytes(s){ const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
// Partner's own worker (scope /partner/), not the Pawly app's one: the subscription must belong to Partner
async function partnerWorker(){
  const reg = await navigator.serviceWorker.register('sw.js');
  if(reg.active) return reg;
  const w = reg.installing || reg.waiting;
  await new Promise(ok => { const f = () => { if(w.state === 'activated'){ w.removeEventListener('statechange', f); ok(); } }; w.addEventListener('statechange', f); f(); });
  return reg;
}
async function pushSetup(){
  if(!pushSupported() || Notification.permission !== 'granted' || P.me?.role !== 'company') return;
  try {
    const reg = await partnerWorker();
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uBytes(VAPID)});
    const j = sub.toJSON();
    Live.ok(await Live.sb.rpc('push_subscribe', {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth,
      p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '', p_lang: LANG, p_app: 'partner'}));
    pushSub = j;
    if(!prefs.push){ prefs.push = true; savePrefs(); }
  } catch(e){ console.warn('push setup failed', e); pushSub = null; if(prefs.push){ prefs.push = false; savePrefs(); } }
}
// signing out: this computer stops getting the clinic's bookings
async function pushLeave(){
  const sub = pushSub; pushSub = null;
  if(prefs.push){ prefs.push = false; savePrefs(); }
  if(!sub) return;
  try { await Live.sb.rpc('push_unsubscribe', {p_endpoint: sub.endpoint, p_auth: sub.keys.auth}); } catch(e){ console.warn('push unsubscribe failed', e); }
}
// a click on a push notification: open that booking
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const id = e.data?.open; if(!id) return; if(byId(id)){ P.day = byId(id).date; if(['services', 'clients'].includes(P.view)) P.view = 'today'; select(id); } else { P.openId = id; refresh(); } });

/* ---------- clients: no-show, visit notes, booking by phone, client list (supabase/partner_clients.sql) ---------- */
const noShow = id => run(() => API.answer(id, 'no_show', byId(id)?.partner_note || ''), t('ok.noShow'));
async function saveNote(id){
  const v = document.getElementById('vnote').value.trim();
  try { await API.saveNote(id, v); P.notes = {...P.notes, [id]: v}; if(!v) delete P.notes[id]; toast(t('dt.noteSaved'), 'ok'); render(); }
  catch(e){ console.error(e); toast(t('err.generic'), 'err'); }
}
function openAdd(pre = {}){
  if(!P.services) loadServices().then(() => openAdd(pre));
  if(!P.services) return;
  if(!P.services.length) return toast(t('ad.noSvc'), 'err');
  const day = pre.date || today();
  openModal(`<h2>${t('ad.title')}</h2>
    <p class="muted">${t('ad.intro')}</p>
    <form onsubmit="event.preventDefault();submitAdd('new',this)">
      <div class="two"><label class="fld"><span>${t('ad.name')}</span><input name="name" maxlength="60" required autofocus value="${esc(pre.name || '')}"></label>
        <label class="fld"><span>${t('ad.phone')}</span><input name="phone" type="tel" maxlength="30" inputmode="tel" placeholder="+374 …" value="${esc(pre.phone || '')}"></label></div>
      <div class="two"><label class="fld"><span>${t('ad.pet')}</span><input name="pet" maxlength="60" value="${esc(pre.pet || '')}"></label>
        <label class="fld"><span>${t('ad.species')}</span><select name="species">${SPECIES_KEYS.map(k => `<option value="${k}" ${k === (pre.species || 'dog') ? 'selected' : ''}>${t('sp.' + k)}</option>`).join('')}</select></label></div>
      ${staffList().length ? `<label class="fld"><span>${t('stf.who')}</span>${staffSelect('staff', pre.staff || (P.staffF !== 'all' && P.staffF !== 'none' ? P.staffF : ''), t('stf.any'), 'markBusy(this.form)')}</label>` : ''}
      <label class="fld"><span>${t('ad.svc')}</span><select name="service">${P.services.map(x => `<option value="${x.id}">${esc(x.name)}${x.price != null ? ' · ' + money(x.price) : ''}</option>`).join('')}</select></label>
      <label class="fld"><span>${t('rs.date')}</span><input type="date" name="date" value="${day}" required onchange="markBusy(this.form)"></label>
      <div class="fld"><span>${t('rs.time')}</span><div class="slots" id="slots">${slotButtons(day, '', 'new', staffList().length && P.staffF !== 'all' && P.staffF !== 'none' ? (pre.staff || P.staffF) : pre.staff)}</div></div>
      <input type="hidden" name="time" value="">
      <label class="fld"><span>${t('ad.note')} <i>${t('optional')}</i></span><textarea name="note" rows="2" maxlength="1000"></textarea></label>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary">${t('save')}</button></div>
    </form>`);
}
async function submitAdd(_, f){
  if(!f.time.value) return toast(t('ad.needTime'), 'err');
  const btn = f.querySelector('button.primary'); btn.disabled = true;
  try {
    const id = await API.addBooking({service_id: f.service.value, date: f.date.value, time: f.time.value, name: f.name.value.trim(), phone: f.phone.value.trim(),
      pet_name: f.pet.value.trim(), pet_species: f.species.value, note: f.note.value.trim(), staff_id: f.staff?.value || null});
    toast(t('ad.ok'), 'ok'); closeModal(); P.day = f.date.value; P.view = 'today'; await refresh(); if(id && byId(id)) select(id);
  } catch(e){ console.error(e); btn.disabled = false; toast(/bad date/i.test(e.message) ? t('err.past') : t('err.generic'), 'err'); }
}
function clientList(){
  const m = new Map();
  for(const b of all()){
    const k = clientKey(b), c = m.get(k) || {key: k, name: b.client_name, phone: b.client_phone, manual: b.manual, pets: new Map(), visits: 0, missed: 0, last: '', next: ''};
    if(b.client_phone) c.phone = b.client_phone;
    if(b.pet_name) c.pets.set(b.pet_name, b.pet_species);
    if(b.status === 'completed'){ c.visits++; if(b.date > c.last) c.last = b.date; }
    if(b.status === 'no_show') c.missed++;
    if(['requested', 'accepted'].includes(b.status) && b.date >= today() && (!c.next || b.date < c.next)) c.next = b.date;
    m.set(k, c);
  }
  return [...m.values()].sort((a, b) => (b.next || b.last).localeCompare(a.next || a.last) || a.name.localeCompare(b.name));
}
function vClients(){
  const q = (P.cq || '').trim().toLowerCase(), qd = q.replace(/\D/g, '');
  const list = clientList(), shown = list.filter(c => !q || c.name.toLowerCase().includes(q) || [...c.pets.keys()].some(p => p.toLowerCase().includes(q)) || (qd.length > 2 && c.phone.replace(/\D/g, '').includes(qd)));
  return `<div class="pane-head"><div><h1>${t('cl.title')}</h1><p class="muted">${t('cl.sub')}</p></div><button class="btn primary" onclick="openAdd()">${t('ad.btn')}</button></div>
    ${list.length ? `<input class="cl-search" type="search" placeholder="${esc(t('cl.search'))}" value="${esc(P.cq || '')}" oninput="P.cq=this.value;clearTimeout(P.cqT);P.cqT=setTimeout(()=>{render();const i=document.querySelector('.cl-search');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)">` : ''}
    ${!list.length ? empty(ic('users'), t('cl.emptyT'), t('cl.emptyS')) : !shown.length ? empty(ic('search'), t('cl.none'), '') : `<div class="table cl"><div class="thead"><span>${t('th.client')}</span><span>${t('th.pets')}</span><span>${t('th.visits')}</span><span>${t('th.last')}</span></div>
      ${shown.map(c => `<button class="row" onclick="openClient(${esc(JSON.stringify(c.key))})"><span class="r-main"><b>${esc(c.name)}</b>${c.manual ? ` <span class="tag">${t('cl.phoneTag')}</span>` : ''}<small class="muted">${esc(c.phone || '')}</small></span>
        <span>${[...c.pets].map(([n, s]) => `${sp(s)[0]} ${esc(n)}`).join(', ') || '—'}</span>
        <span>${c.visits}${c.missed ? ` <span class="pill miss">${t('cl.missed', {n: c.missed})}</span>` : ''}</span>
        <span>${c.next ? `<b>${esc(dayLabel(c.next))}</b>` : c.last ? esc(fmt(c.last, {day: 'numeric', month: 'short', year: 'numeric'})) : '—'}</span></button>`).join('')}</div>`}`;
}
function openClient(key){
  const c = clientList().find(x => x.key === key); if(!c) return;
  const bs = all().filter(b => clientKey(b) === key).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const pets = [...c.pets.keys()];
  openModal(`<div class="cl-head"><div><h2>${esc(c.name)}</h2>${c.phone ? `<a href="${telHref(c.phone)}">${esc(c.phone)}</a>` : `<span class="muted">${t('dt.noPhone')}</span>`}
      ${c.missed ? ` <span class="pill miss">${t('cl.missed', {n: c.missed})}</span>` : ''}</div>
      <button class="btn primary" onclick="openAdd(${esc(JSON.stringify({name: c.name, phone: c.phone, pet: pets[0] || '', species: c.pets.get(pets[0]) || 'dog'}))})">${t('cl.again')}</button></div>
    ${pets.concat(bs.some(b => !b.pet_name) ? [''] : []).map(p => { const list = bs.filter(b => b.pet_name === p); return `<section class="d-card"><h3>${sp(c.pets.get(p))[0]} ${esc(p || t('pet'))}</h3>
      <ul class="hist">${list.map(h => `<li><button onclick="closeModal();P.view='today';P.day='${h.date}';select('${h.id}')"><span>${esc(fmt(h.date, {day: 'numeric', month: 'short', ...(h.date.slice(0, 4) !== today().slice(0, 4) ? {year: 'numeric'} : {})}))}</span><span class="grow">${esc(h.service_name)}</span>${pill(h.status)}</button>${P.notes?.[h.id] ? `<p class="hist-note">${ic('note')} ${esc(P.notes[h.id])}</p>` : ''}</li>`).join('')}</ul></section>`; }).join('')}
    <div class="dlg-actions"><button class="btn" onclick="closeModal()">${t('close')}</button></div>`);
}

/* ---------- modals ---------- */
let modalOpener = null;   // focus goes back here when the dialog closes
function openModal(html){ const m = $('#modal'); if(!m.classList.contains('show')) modalOpener = document.activeElement;
  m.innerHTML = `<div class="dialog" role="dialog" aria-modal="true"><button type="button" class="btn icon dialog-x" onclick="closeModal()" aria-label="${t('close')}">✕</button>${html}</div>`;
  m.classList.add('show'); (m.querySelector('[autofocus]') || m.querySelector('.dialog-x'))?.focus(); }
function closeModal(){ $('#modal').classList.remove('show'); $('#modal').innerHTML = ''; const el = modalOpener; modalOpener = null; if(el && document.contains(el)) el.focus?.(); }
// Tab stays inside an open dialog
document.addEventListener('keydown', e => {
  const m = $('#modal'); if(e.key !== 'Tab' || !m.classList.contains('show') || document.querySelector('.ask-bg')) return;
  const f = [...m.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled && el.offsetParent !== null);
  if(!f.length) return; const i = f.indexOf(document.activeElement);
  if(e.shiftKey && i <= 0){ e.preventDefault(); f[f.length - 1].focus(); } else if(!e.shiftKey && (i === -1 || i === f.length - 1)){ e.preventDefault(); f[0].focus(); }
});
document.addEventListener('keydown', e => { if(e.key === 'Escape'){ if($('#modal').classList.contains('show')) closeModal(); else if(P.drawer){ closeDrawer(); } } });

function openReschedule(id){
  const b = byId(id); if(!b) return;
  const day0 = b.date >= today() ? b.date : today();
  openModal(`<h2>${t('rs.title')}</h2>
    <p class="muted">${esc(b.pet_name)} · ${esc(b.service_name)} · ${t('rs.now')} ${esc(dayLabel(b.date))}, ${esc(b.time)}</p>
    <form onsubmit="event.preventDefault();submitReschedule('${b.id}',this)">
      <label class="fld"><span>${t('rs.date')}</span><input type="date" name="date" value="${day0}" min="${today()}" required onchange="markBusy(this.form)"></label>
      <div class="fld"><span>${t('rs.time')}</span><div class="slots" id="slots">${slotButtons(day0, b.time, b.id, b.staff_id)}</div></div>
      <input type="hidden" name="time" value="${esc(b.time)}"><input type="hidden" name="staff" value="${esc(b.staff_id || '')}">
      <label class="fld"><span>${t('rs.note')} <i>${t('optional')}</i></span><textarea name="note" rows="2" maxlength="500" placeholder="${esc(t('rs.notePh'))}"></textarea></label>
      <p class="hint">${t('rs.hint')}</p>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary" autofocus>${t('rs.btn')}</button></div>
    </form>`);
}
// times for the reschedule picker: the clinic's own hours if set, otherwise 08:00–21:00
function daySlots(){
  const h = P.hours; if(!h) return SLOTS;
  const [a, b] = [h.open_from, h.open_to].map(v => { const [x, y] = v.split(':').map(Number); return x * 60 + y; }), out = [];
  for(let m = a; m < b; m += h.slot_minutes){ const v = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if(!inBreak(h, v)) out.push(v); }
  return out;
}
/* ---------- staff with own calendars (supabase/staff.sql) ---------- */
const staffList = () => (P.staff || []).filter(x => x.active !== false);
const staffById = id => (P.staff || []).find(x => x.id === id);
const dowOf = d => (parse(d).getDay() + 6) % 7 + 1;
const staffWorks = (x, d) => (!x.days || x.days.includes(dowOf(d))) && !(x.days_off || []).some(p => d >= p.from && d <= p.to);
const staffDoes = (x, svc) => !x.service_ids?.length || x.service_ids.includes(svc);
const staffMatch = b => !staffList().length || P.staffF === 'all' || (P.staffF === 'none' ? !staffById(b.staff_id) : b.staff_id === P.staffF);
const liveAt = (d, time, skip) => all().filter(b => b.date === d && b.time === time && b.id !== skip && ['requested', 'accepted'].includes(b.status));
// the same choice the database makes: a free staff member who does the service, with the fewest bookings that day
function pickStaff(svc, d, time){
  const busy = new Set(liveAt(d, time).map(b => b.staff_id)), load = id => onDay(d).filter(b => b.staff_id === id && ['requested', 'accepted'].includes(b.status)).length;
  return staffList().filter(x => staffWorks(x, d) && staffDoes(x, svc) && !busy.has(x.id)).sort((a, b) => load(a.id) - load(b.id))[0]?.id || null;
}
function staffChips(list){
  const st = staffList(); if(!st.length) return '';
  if(P.staffF !== 'all' && P.staffF !== 'none' && !st.some(x => x.id === P.staffF)) P.staffF = 'all';
  const live = list.filter(b => b.status !== 'cancelled'), loose = live.filter(b => !staffById(b.staff_id)).length;
  const c = (k, l, n) => `<button class="chip ${P.staffF === k ? 'on' : ''}" onclick="P.staffF='${k}';render()">${esc(l)} <b>${n}</b></button>`;
  return `<div class="staff-f" role="group" aria-label="${esc(t('stf.card'))}">${c('all', t('stf.all'), live.length)}${st.map(x => c(x.id, x.name, live.filter(b => b.staff_id === x.id).length)).join('')}${loose ? c('none', t('stf.unassigned'), loose) : ''}</div>`;
}
const staffLine = x => [x.title, x.days ? x.days.slice().sort().map(d => DOW()[d - 1]).join(', ') : t('stf.dayAll'),
  x.service_ids?.length ? t('stf.svcN', {n: x.service_ids.length}) : t('stf.allSvc'),
  (x.days_off || []).filter(p => p.to >= today() && p.from <= addDays(today(), 30)).map(p => t('stf.onVac', {d: fmt(p.to, {day: 'numeric', month: 'short'})}))[0]].filter(Boolean).join(' · ');
function staffCard(){
  const st = staffList();
  return `<div class="hours-card staff-card"><div class="grow"><b>${ic('users')} ${t('stf.card')}</b>
      ${st.length ? `<ul class="staff-list">${st.map(x => `<li><button onclick="openStaff('${x.id}')"><b>${esc(x.name)}</b><span class="muted">${esc(staffLine(x))}</span></button></li>`).join('')}</ul>` : `<p class="muted">${t('stf.none')}</p>`}</div>
    <button class="btn" onclick="openStaff()">${t('stf.add')}</button></div>`;
}
function openStaff(id){
  if(!P.services){ loadServices().then(() => openStaff(id)); return; }
  const x = id ? staffById(id) : null, days = x?.days || P.hours?.days || [1,2,3,4,5,6,7], vac = (x?.days_off || []).find(p => p.to >= today()) || {};
  openModal(`<h2>${x ? t('stf.title') : t('stf.newTitle')}</h2>
    <form onsubmit="event.preventDefault();submitStaff(${x ? `'${x.id}'` : 'null'},this)">
      <div class="two"><label class="fld"><span>${t('stf.name')}</span><input name="name" maxlength="60" required autofocus value="${esc(x?.name || '')}"></label>
        <label class="fld"><span>${t('stf.role')} <i>${t('optional')}</i></span><input name="title" maxlength="60" placeholder="${esc(t('stf.rolePh'))}" value="${esc(x?.title || '')}"></label></div>
      <div class="fld"><span>${t('stf.days')}</span><div class="days">${DOW().map((d, i) => `<label class="day"><input type="checkbox" name="d${i + 1}" ${days.includes(i + 1) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      ${P.services.length ? `<div class="fld"><span>${t('stf.svc')}</span><div class="svc-pick">${P.services.map(v => `<label><input type="checkbox" name="svc" value="${v.id}" ${!x?.service_ids?.length || x.service_ids.includes(v.id) ? 'checked' : ''}> ${esc(v.name)}</label>`).join('')}</div></div>` : ''}
      <div class="fld"><span>${t('stf.vac')} <i>${t('optional')}</i></span><div class="two"><input type="date" name="vfrom" aria-label="${esc(t('stf.vacFrom'))}" value="${vac.from || ''}" min="${today()}" onchange="if(!this.form.vto.value||this.form.vto.value<this.value)this.form.vto.value=this.value"><input type="date" name="vto" aria-label="${esc(t('stf.vacTo'))}" value="${vac.to || ''}" min="${today()}"></div><p class="hint">${t('stf.vacHint')}</p></div>
      <div class="dlg-actions">${x ? `<button type="button" class="btn danger ghost" onclick="removeStaff('${x.id}')">${t('stf.del')}</button>` : ''}<span class="grow"></span><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary">${t('save')}</button></div>
    </form>`);
}
async function submitStaff(id, f){
  const name = f.name.value.trim(); if(!name) return toast(t('stf.needName'), 'err');
  const days = [1,2,3,4,5,6,7].filter(d => f['d' + d].checked); if(!days.length) return toast(t('hr.needDay'), 'err');
  const svc = [...f.querySelectorAll('[name=svc]')], picked = svc.filter(c => c.checked).map(c => c.value);
  if(svc.length && !picked.length) return toast(t('stf.needSvc'), 'err');
  const from = f.vfrom.value, to = f.vto.value || from;
  if(from && to < from) return toast(t('off.bad'), 'err');
  const clinicDays = (P.hours?.days || [1,2,3,4,5,6,7]).slice().sort().join();
  const x = {id, name, title: f.title.value.trim(), days: days.join() === clinicDays ? null : days, service_ids: picked.length === svc.length ? [] : picked, days_off: from ? [{from, to}] : []};
  if(!id) delete x.id;
  try { await API.saveStaff(x); P.staff = await API.staff(); toast(t('saved'), 'ok'); closeModal(); render(); }
  catch(e){ console.error(e); toast(t('err.generic'), 'err'); }
}
async function removeStaff(id){
  if(!await ask({text:t('stf.delConfirm'), ok:t('del'), danger:true})) return;
  try { await API.deleteStaff(id); toast(t('stf.deleted'), 'ok'); closeModal(); await refresh(); } catch(e){ console.error(e); toast(t('err.generic'), 'err'); }
}
const setStaff = (id, v) => run(() => API.setStaff(id, v), t('stf.moved', {name: staffById(v)?.name || t('stf.unassigned')}));
const staffSelect = (name, cur, first, onchange, short) => `<select name="${name}" ${onchange ? `onchange="${onchange}"` : ''}><option value="">${esc(first)}</option>${staffList().concat(cur && !staffList().some(x => x.id === cur) && staffById(cur) ? [staffById(cur)] : []).map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}${x.title && !short ? ' · ' + esc(x.title) : ''}</option>`).join('')}</select>`;
/* ---------- lunch break and days off (supabase/days_off.sql) ---------- */
const inBreak = (h, v) => !!(h?.break_from && v >= h.break_from && v < h.break_to);
const offPeriods = () => (P.hours?.days_off || []).slice().sort((a, b) => a.from.localeCompare(b.from));
const offOn = d => offPeriods().find(x => d >= x.from && d <= x.to) || null;   // a marked day off / holiday
const closedOn = d => !!P.hours && (!P.hours.days.includes((parse(d).getDay() + 6) % 7 + 1) || !!offOn(d));
const periodText = x => x.from === x.to ? fmt(x.from, {weekday: 'short', day: 'numeric', month: 'short'}) : `${fmt(x.from, {day: 'numeric', month: 'short'})} – ${fmt(x.to, {day: 'numeric', month: 'short'})}`;
function offCard(){
  const list = offPeriods().filter(x => x.to >= today());
  return `<div class="hours-card off-card"><div class="grow"><b>${ic('sun')} ${t('off.card')}</b>
      ${!P.hours ? `<p class="muted">${t('off.needHours')}</p>` : list.length ? `<ul class="off-list">${list.map(x => `<li><span>${esc(periodText(x))}${x.note ? ` <span class="muted">· ${esc(x.note)}</span>` : ''}</span><button class="btn icon sm" onclick="removeOff('${x.from}','${x.to}')" aria-label="${t('del')}" title="${t('del')}">✕</button></li>`).join('')}</ul>` : `<p class="muted">${t('off.none')}</p>`}</div>
    <button class="btn" onclick="openOff()" ${P.hours ? '' : 'disabled'}>${t('off.add')}</button></div>`;
}
function openOff(){
  const d0 = addDays(today(), 1);
  openModal(`<h2>${t('off.title')}</h2>
    <p class="muted">${t('off.intro')}</p>
    <form onsubmit="event.preventDefault();submitOff(this)">
      <div class="two"><label class="fld"><span>${t('off.from')}</span><input type="date" name="from" value="${d0}" min="${today()}" required onchange="if(this.form.to.value<this.value)this.form.to.value=this.value;this.form.to.min=this.value"></label>
        <label class="fld"><span>${t('off.to')}</span><input type="date" name="to" value="${d0}" min="${d0}" required></label></div>
      <label class="fld"><span>${t('off.note')} <i>${t('optional')}</i></span><input name="note" maxlength="60" placeholder="${esc(t('off.notePh'))}"></label>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary" autofocus>${t('save')}</button></div>
    </form>`);
}
async function saveOff(list, msg){
  const h = {...P.hours, days_off: list.filter(x => x.to >= today()).slice(-40)};
  try { await API.saveHours(h); P.hours = h; toast(msg, 'ok'); closeModal(); render(); return true; }
  catch(e){ console.error(e); toast(t('hr.saveErr'), 'err'); return false; }
}
async function submitOff(f){
  const x = {from: f.from.value, to: f.to.value, note: f.note.value.trim().slice(0, 60)};
  if(x.to < x.from) return toast(t('off.bad'), 'err');
  const clash = all().filter(b => b.date >= x.from && b.date <= x.to && ['requested', 'accepted'].includes(b.status)).length;
  if(await saveOff([...offPeriods(), x], t('saved')) && clash) setTimeout(() => toast(t('off.clash', {n: clash}), 'err'), 1200);
}
const removeOff = (from, to) => saveOff(offPeriods().filter(x => !(x.from === from && x.to === to)), t('saved'));
function slotButtons(day, cur, id, staff){
  const st = staff && staffById(staff);
  const busy = new Set(onDay(day).filter(x => x.id !== id && ['requested','accepted'].includes(x.status) && (!st || x.staff_id === st.id)).map(x => x.time));
  return (closedOn(day) ? `<p class="hint off-hint">${ic('sun')} ${t('off.dayNote')}</p>` : '') + (st && !staffWorks(st, day) ? `<p class="hint off-hint">${ic('sun')} ${t('stf.off')}</p>` : '') + daySlots().map(s => `<button type="button" class="slot ${s === cur ? 'on' : ''} ${busy.has(s) ? 'busy' : ''}" title="${busy.has(s) ? esc(t('rs.busy')) : ''}" onclick="pickSlot(this,'${s}')">${s}</button>`).join('');
}
function pickSlot(el, s){ el.form.time.value = s; el.parentNode.querySelectorAll('.slot').forEach(x => x.classList.toggle('on', x === el)); }
function markBusy(form){ const id = form.getAttribute('onsubmit').match(/'([^']+)'/)[1]; $('#slots').innerHTML = slotButtons(form.date.value, form.time.value, id, form.staff?.value); }
function submitReschedule(id, f){
  const b = byId(id);
  if(f.date.value === b.date && f.time.value === b.time) return toast(t('rs.same'), 'err');
  run(() => API.reschedule(id, f.date.value, f.time.value, f.note.value.trim()), t('rs.ok', {when: `${dayLow(f.date.value)}, ${f.time.value}`}));
}
function openDecline(id){
  const b = byId(id); if(!b) return;
  const accepted = b.status === 'accepted';
  openModal(`<h2>${accepted ? t('dc.cancelTitle') : t('dc.declineTitle')}</h2>
    <p class="muted">${esc(b.pet_name)} · ${esc(b.service_name)} · ${esc(dayLabel(b.date))}, ${esc(b.time)}</p>
    <form onsubmit="event.preventDefault();submitDecline('${b.id}',this)">
      <div class="fld"><span>${t('dc.reason')}</span>
        ${declineReasons().map((r, i) => `<label class="radio"><input type="radio" name="reason" value="${esc(r)}" ${i ? '' : 'checked'}> ${esc(r)}</label>`).join('')}
        <label class="radio"><input type="radio" name="reason" value=""> ${t('dc.other')}</label></div>
      <label class="fld"><span>${t('dc.note')} <i>${t('optional')}</i></span><textarea name="note" rows="2" maxlength="400" placeholder="${esc(t('dc.notePh'))}"></textarea></label>
      <p class="hint">${t('dc.hint')}</p>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">${t('back')}</button><button class="btn danger" autofocus>${accepted ? t('dc.cancelBtn') : t('dc.declineBtn')}</button></div>
    </form>`);
}
function submitDecline(id, f){
  const b = byId(id), note = [f.reason.value, f.note.value.trim()].filter(Boolean).join('. ');
  if(!note) return toast(t('dc.needReason'), 'err');
  run(() => API.answer(id, b.status === 'accepted' ? 'cancelled' : 'declined', note), b.status === 'accepted' ? t('dc.cancelled') : t('dc.declined'));
}
function openService(id){
  const s = id ? P.services.find(x => x.id === id) : {category: (P.me.shop?.kinds || [])[0] === 'grooming' ? 'grooming' : 'vet', name: '', price: '', duration: 30};
  openModal(`<h2>${id ? t('sv.title') : t('sv.new')}</h2>
    <form onsubmit="event.preventDefault();submitService(${id ? `'${id}'` : 'null'},this)">
      <label class="fld"><span>${t('sv.name')}</span><input name="name" value="${esc(s.name)}" maxlength="80" required autofocus placeholder="${esc(t('sv.namePh'))}"></label>
      <div class="two"><label class="fld"><span>${t('sv.cat')}</span><select name="category">${Object.keys(CAT_IC).map(k => `<option value="${k}" ${k === s.category ? 'selected' : ''}>${catName(k)}</option>`).join('')}</select></label>
        <label class="fld"><span>${t('sv.dur')}</span><select name="duration">${DURATIONS.map(d => `<option value="${d}" ${d === s.duration ? 'selected' : ''}>${minutes(d)}</option>`).join('')}</select></label></div>
      <label class="fld"><span>${t('sv.price')} <i>${t('sv.priceHint')}</i></span><input name="price" type="number" min="0" step="500" inputmode="numeric" value="${s.price ?? ''}"></label>
      <div class="dlg-actions">${id ? `<button type="button" class="btn danger ghost" style="margin-right:auto" onclick="removeService('${id}')">${t('del')}</button>` : ''}<button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary">${t('save')}</button></div>
    </form>`);
}
/* ---------- company card in Pawly: logo, photo, address, phone, description ---------- */
const isImg = v => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v || '');
function profileCard(){
  const pf = P.profile; if(!pf) return '';
  const miss = [['logo', isImg(pf.logo)], ['photo', isImg(pf.photo)], ['address', pf.address], ['phone', pf.phone], ['about', pf.about]].filter(x => !x[1]).map(x => t('pf.' + x[0]));
  return `<div class="pf-card">
    ${isImg(pf.photo) ? `<div class="pf-cover"><img src="${pf.photo}" alt=""></div>` : ''}
    <div class="pf-main">${pfLogo(pf.logo)}<div class="grow"><b>${esc(pf.name || P.me.name)}</b>
      <p class="muted sm">${t('pf.sub')}</p>
      ${pf.address ? `<div class="sm">${ic('pin')} ${esc(pf.address)}</div>` : ''}${pf.phone ? `<div class="sm">${ic('phone')} ${esc(pf.phone)}</div>` : ''}
      ${pf.about ? `<p class="pf-about sm">${esc(pf.about)}</p>` : ''}
      ${miss.length ? `<p class="sm pf-miss">${esc(t('pf.missing', {list: miss.join(', ')}))}</p>` : ''}
      ${pf.is_listed === false ? `<p class="sm pf-miss">${t('pf.hidden')}</p>` : ''}</div>
      <div class="pf-acts"><button class="btn ${miss.length > 2 ? 'primary' : ''}" onclick="openProfile()">${miss.length > 2 ? t('pf.fill') : t('pf.edit')}</button>
        ${!DEMO && pf.id && pf.is_listed !== false ? `<a class="btn ghost sm" href="${OWNER_APP}?store=${encodeURIComponent(pf.id)}" target="_blank" rel="noopener">${t('pf.open')}</a>` : ''}</div></div></div>`;
}
const pfLogo = v => isImg(v) ? `<span class="pf-logo"><img src="${v}" alt=""></span>` : `<span class="pf-logo none">${ic('store')}</span>`;
// the picture is made smaller on this computer: a square logo (256 px) and a 16:9 photo (up to 1280 px)
function shrinkImage(file, w, h){
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const r = Math.min(img.width / w, img.height / h), sw = w * r, sh = h * r, k = Math.min(1, img.width / w, img.height / h);
      const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      let q = .85, out = c.toDataURL('image/jpeg', q);
      while(out.length > 300000 && q > .4){ q -= .1; out = c.toDataURL('image/jpeg', q); }
      ok(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('bad image')); };
    img.src = url;
  });
}
const PF_DRAFT = {}, cap = v => v.charAt(0).toUpperCase() + v.slice(1);
function openProfile(){
  const pf = P.profile || {};
  PF_DRAFT.logo = pf.logo || null; PF_DRAFT.photo = pf.photo || null;
  openModal(`<h2>${t('pf.title')}</h2>
    <form onsubmit="event.preventDefault();submitProfile(this)">
      <div class="pf-pics">
        <div class="fld"><span>${cap(t('pf.logo'))}</span><div class="pf-pick" id="pfLogo"></div></div>
        <div class="fld grow"><span>${cap(t('pf.photo'))} <i>${t('pf.photoHint')}</i></span><div class="pf-pick wide" id="pfPhoto"></div></div>
      </div>
      <label class="fld"><span>${t('pf.name')} <i>${t('pf.nameHint')}</i></span><input value="${esc(pf.name || P.me.name)}" disabled></label>
      <label class="fld"><span>${cap(t('pf.address'))}</span><input name="address" value="${esc(pf.address || '')}" maxlength="200" placeholder="${esc(t('pf.addressPh'))}"></label>
      <label class="fld"><span>${cap(t('pf.phone'))}</span><input name="phone" type="tel" value="${esc(pf.phone || '')}" maxlength="30" placeholder="+374 …" inputmode="tel"></label>
      <label class="fld"><span>${cap(t('pf.about'))}</span><textarea name="about" rows="5" maxlength="2000" placeholder="${esc(t('pf.aboutPh'))}">${esc(pf.about || '')}</textarea></label>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary">${t('save')}</button></div>
    </form>`);
  pfPics();
}
function pfPics(){
  const box = (id, key, w, h) => {
    const el = document.getElementById(id); if(!el) return;
    const v = PF_DRAFT[key];
    el.innerHTML = `${isImg(v) ? `<img src="${v}" alt="">` : `<span class="muted sm">${ic(key === 'logo' ? 'store' : 'image')}</span>`}
      <div class="pf-pick-acts"><label class="btn sm">${t('pf.pick')}<input type="file" accept="image/*" hidden></label>${isImg(v) ? `<button type="button" class="btn sm">${t('pf.remove')}</button>` : ''}</div>`;
    el.querySelector('input').onchange = e => { const f = e.target.files[0]; if(f) shrinkImage(f, w, h).then(d => { PF_DRAFT[key] = d; pfPics(); }).catch(() => toast(t('pf.photoErr'), 'err')); };
    const rm = el.querySelector('button'); if(rm) rm.onclick = () => { PF_DRAFT[key] = null; pfPics(); };
  };
  box('pfLogo', 'logo', 256, 256); box('pfPhoto', 'photo', 1280, 720);
}
async function submitProfile(f){
  const pf = P.profile || {}, next = {address: f.address.value.trim(), phone: f.phone.value.trim(), about: f.about.value.trim(), logo: PF_DRAFT.logo, photo: PF_DRAFT.photo};
  const changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => (v ?? '') !== (pf[k] ?? '')));
  if(!Object.keys(changed).length){ closeModal(); return; }
  const btn = f.querySelector('button.primary'); btn.disabled = true;
  try { await API.saveProfile(changed); Object.assign(P.profile, changed); toast(t('pf.saved'), 'ok'); closeModal(); render(); }
  catch(e){ console.error(e); btn.disabled = false; toast(t('err.generic'), 'err'); }
}

const DOW = () => t('dow');
const HOURS_DEFAULT = {days: [1,2,3,4,5,6], open_from: '09:00', open_to: '19:00', slot_minutes: 30, capacity: 1};
const hoursLine = h => h ? t('hr.line', {days: h.days.length === 7 ? t('hr.daily') : h.days.slice().sort().map(d => DOW()[d - 1]).join(', '), from: h.open_from, to: h.open_to, step: h.slot_minutes, cap: staffList().length ? t('stf.cap', {n: staffList().length}) : h.capacity}) + (h.break_from ? ' · ' + t('hr.breakLine', {from: h.break_from, to: h.break_to}) : '') : t('hr.none');
function openHours(){
  const h = P.hours || HOURS_DEFAULT, times = Array.from({length: 49}, (_, i) => `${String(i / 2 | 0).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).slice(0, 48).concat('24:00');
  const sel = (name, val, list) => `<select name="${name}">${list.map(v => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
  openModal(`<h2>${t('hr.title')}</h2>
    <p class="muted">${t('hr.intro')}</p>
    <form onsubmit="event.preventDefault();submitHours(this)">
      <div class="fld"><span>${t('hr.days')}</span><div class="days">${DOW().map((d, i) => `<label class="day"><input type="checkbox" name="d${i + 1}" ${h.days.includes(i + 1) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      <div class="two"><label class="fld"><span>${t('hr.from')}</span>${sel('open_from', h.open_from, times.slice(0, -1))}</label><label class="fld"><span>${t('hr.to')}</span>${sel('open_to', h.open_to, times.slice(1))}</label></div>
      <div class="two"><label class="fld"><span>${t('hr.break')}</span><select name="break_from"><option value="">${t('hr.noBreak')}</option>${times.slice(1, -1).map(v => `<option value="${v}" ${v === h.break_from ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="fld"><span>${t('hr.breakTo')}</span>${sel('break_to', h.break_to || '14:00', times.slice(1))}</label></div>
      <div class="two"><label class="fld"><span>${t('hr.step')}</span>${sel('slot_minutes', h.slot_minutes, [10,15,20,30,45,60,90,120])}</label>
        <label class="fld"><span>${t('hr.cap')}</span>${sel('capacity', h.capacity, [1,2,3,4,5,6,8,10])}</label></div>
      <p class="hint">${staffList().length ? t('stf.capHint') : t('hr.capHint')}</p>
      <div class="dlg-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button class="btn primary">${t('save')}</button></div>
    </form>`);
}
async function submitHours(f){
  const days = [1,2,3,4,5,6,7].filter(d => f['d' + d].checked);
  if(!days.length) return toast(t('hr.needDay'), 'err');
  if(f.open_from.value >= f.open_to.value) return toast(t('hr.badRange'), 'err');
  const bf = f.break_from.value || null, bt = bf ? f.break_to.value : null;
  if(bf && !(f.open_from.value <= bf && bf < bt && bt <= f.open_to.value)) return toast(t('hr.breakBad'), 'err');
  const h = {...(P.hours || {}), days, open_from: f.open_from.value, open_to: f.open_to.value, break_from: bf, break_to: bt, slot_minutes: +f.slot_minutes.value, capacity: +f.capacity.value};
  delete h.updated_at;
  try { await API.saveHours(h); P.hours = h; toast(t('hr.saved'), 'ok'); closeModal(); render(); }
  catch(e){ console.error(e); toast(t('hr.saveErr'), 'err'); }
}
async function submitService(id, f){
  try { await API.saveService({id, name: f.name.value.trim(), category: f.category.value, duration: +f.duration.value, price: f.price.value === '' ? null : +f.price.value}); toast(t('saved'), 'ok'); closeModal(); loadServices(); }
  catch(e){ console.error(e); toast(t('sv.saveErr'), 'err'); }
}
async function removeService(id){
  if(!await ask({text:t('sv.delConfirm'), ok:t('del'), danger:true})) return;
  try { await API.deleteService(id); toast(t('sv.deleted'), 'ok'); closeModal(); loadServices(); } catch(e){ toast(t('sv.delErr'), 'err'); }
}

/* ---------- install as an app, light / dark theme ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if(P.me) render(); });
window.addEventListener('appinstalled', () => { installEvt = null; toast(t('in.done'), 'ok'); if(P.me) render(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canInstall = () => !standalone() && (!!installEvt || isIOS());
const showInstallBar = () => canInstall() && (!prefs.installHidden || (Date.now() - prefs.installHidden) > 14 * 864e5);
async function doInstall(){
  if(installEvt){ const e = installEvt; installEvt = null; e.prompt(); const r = await e.userChoice.catch(() => null); if(r?.outcome !== 'accepted') installEvt = null; render(); return; }
  openModal(`<h2>${t('in.iosTitle')}</h2><ol class="steps"><li>${t('in.ios1')}</li><li>${t('in.ios2')}</li><li>${t('in.ios3')}</li></ol>
    <div class="dlg-actions"><button class="btn primary" onclick="closeModal()" autofocus>${t('in.ok')}</button></div>`);
}
function hideInstall(){ prefs.installHidden = Date.now(); savePrefs(); render(); }
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){ const m = prefs.theme || 'auto'; document.documentElement.dataset.theme = m === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : m; }
darkMQ.addEventListener?.('change', applyTheme);
function setTheme(m){ prefs.theme = m; savePrefs(); applyTheme(); render(); }
const themePills = () => `<div class="lang-pills theme-pills" role="group" aria-label="${t('tm.theme')}">${['auto', 'light', 'dark'].map(m => `<button type="button" class="${(prefs.theme || 'auto') === m ? 'on' : ''}" onclick="setTheme('${m}')">${t('tm.' + m)}</button>`).join('')}</div>`;
applyTheme();

/* ---------- stats: week / month, popular services, cancellations (from the loaded bookings) ---------- */
const monthStart = d => d.slice(0, 8) + '01';
const monthEnd = d => { const x = parse(monthStart(d)); x.setMonth(x.getMonth() + 1, 0); return iso(x); };
const sxRange = (start = P.sxStart) => P.sxPer === 'week' ? [start, addDays(start, 6)] : [start, monthEnd(start)];
const sxPrevStart = (start = P.sxStart) => P.sxPer === 'week' ? addDays(start, -7) : monthStart(addDays(start, -1));
function shiftStats(n){
  if(!n) P.sxStart = P.sxPer === 'week' ? mondayOf(today()) : monthStart(today());
  else P.sxStart = P.sxPer === 'week' ? addDays(P.sxStart, 7 * n) : (n < 0 ? sxPrevStart() : addDays(monthEnd(P.sxStart), 1));
  render();
}
function setStatsPer(per){ P.sxPer = per; shiftStats(0); }
// everything that counts as a booking in a period: not declined by the clinic
function sxSum(from, to){
  const list = all().filter(b => b.date >= from && b.date <= to), real = list.filter(b => b.status !== 'declined');
  const n = s => list.filter(b => b.status === s).length, done = real.filter(b => b.status === 'completed');
  return {list, real, done: done.length, revenue: done.reduce((a, b) => a + (b.price || 0), 0), declined: n('declined'), cancelled: n('cancelled'), noShow: n('no_show'),
    phone: real.filter(b => b.manual).length};
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
// change against the previous period as a plain difference («+3 к прошлой неделе»): percentages explode on small numbers
function delta(cur, prev){
  const d = cur - prev, w = P.sxPer === 'week';
  if(!d) return prev ? `<small class="dl">${t(w ? 'sx.same' : 'sx.sameM')}</small>` : '';
  return `<small class="dl ${d > 0 ? 'up' : 'down'}">${esc(t(w ? 'sx.vsWeek' : 'sx.vsMonth', {d: (d > 0 ? '+' : '−') + Math.abs(d)}))}</small>`;
}
function vStats(){
  if(!P.sxStart) P.sxStart = P.sxPer === 'week' ? mondayOf(today()) : monthStart(today());
  const [from, to] = sxRange(), [pf, pt] = sxRange(sxPrevStart()), cur = sxSum(from, to), prev = sxSum(pf, pt);
  const thisStart = P.sxPer === 'week' ? mondayOf(today()) : monthStart(today());
  const title = P.sxPer === 'week' ? `${fmt(from, {day: 'numeric', month: 'short'})} — ${fmt(to, {day: 'numeric', month: 'short', year: 'numeric'})}`
    : fmt(from, {month: 'long', year: 'numeric'}).replace(/^./, c => c.toUpperCase());
  // a client is new in this period when their first booking ever falls into it
  const first = {}; all().filter(b => b.status !== 'declined').forEach(b => { const k = clientKey(b); if(!first[k] || b.date < first[k]) first[k] = b.date; });
  const newCl = Object.values(first).filter(d => d >= from && d <= to).length;
  const lost = cur.cancelled + cur.noShow;
  const tile = (label, value, sub) => `<div class="kpi"><span>${label}</span><b>${value}</b>${sub || ''}</div>`;
  const seg = (k, l) => `<button class="seg ${P.sxPer === k ? 'on' : ''}" onclick="setStatsPer('${k}')">${l}</button>`;
  const head = `<div class="pane-head"><div class="daynav"><button class="btn icon" onclick="shiftStats(-1)" aria-label="${t('sx.prev')}">‹</button><button class="btn" onclick="shiftStats(0)" ${P.sxStart === thisStart ? 'disabled' : ''}>${P.sxPer === 'week' ? t('wk.this') : t('sx.thisMonth')}</button><button class="btn icon" onclick="shiftStats(1)" aria-label="${t('sx.next')}">›</button><h1>${esc(title)}</h1></div>
      <div class="segs">${seg('week', t('sx.week'))}${seg('month', t('sx.month'))}</div></div>`;
  if(!cur.list.length) return head + empty(ic('chart'), t('sx.emptyT'), t('sx.emptyS'));
  // bookings per day (one series: no legend; the exact number is in the tooltip)
  const days = []; for(let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const live = cur.real.filter(b => b.status !== 'cancelled'), per = days.map(d => live.filter(b => b.date === d).length), max = Math.max(1, ...per);
  const xl = (d, i) => P.sxPer === 'week' ? esc(fmt(d, {weekday: 'short'})) : [0, 4, 9, 14, 19, 24, 29].includes(i) ? parse(d).getDate() : '';
  const chart = `<section class="sx-card"><h3>${t('sx.perDay')} <span class="muted sm">${esc(t('sx.max', {n: max}))}</span></h3>
    <div class="bars ${P.sxPer}" role="img" aria-label="${esc(t('sx.perDay'))}">${days.map((d, i) => `<button class="bar ${d === today() ? 'now' : ''}" onclick="openDay('${d}')" data-tip="${esc(fmt(d, {weekday: 'short', day: 'numeric', month: 'short'}))}: ${esc(t('wk.n', {n: per[i]}))}" aria-label="${esc(fmt(d, {day: 'numeric', month: 'long'}))}: ${esc(t('wk.n', {n: per[i]}))}"><i style="height:${per[i] ? Math.max(4, per[i] / max * 100) : 0}%"></i></button>`).join('')}</div>
    <div class="bars-x ${P.sxPer}">${days.map((d, i) => `<span>${xl(d, i)}</span>`).join('')}</div></section>`;
  // popular services
  const by = {}; live.forEach(b => { const k = b.service_name || '—'; by[k] = by[k] || {n: 0, rev: 0}; by[k].n++; if(b.status === 'completed') by[k].rev += b.price || 0; });
  const svc = Object.entries(by).sort((a, b) => b[1].n - a[1].n || b[1].rev - a[1].rev).slice(0, 8), top = svc[0]?.[1].n || 1;
  const popular = `<section class="sx-card"><h3>${t('sx.popular')}</h3>
    <div class="sx-table"><div class="sx-row th"><span>${t('th.svc')}</span><span>${t('th.count')}</span><span>${t('th.rev')}</span></div>
    ${svc.map(([name, v]) => `<div class="sx-row"><span class="sx-name">${esc(name)}<i style="width:${v.n / top * 100}%"></i></span><span class="num">${v.n}</span><span class="num">${v.rev ? money(v.rev) : '—'}</span></div>`).join('')}</div></section>`;
  // cancellations
  const total = cur.list.length;
  const cancel = `<section class="sx-card"><h3>${t('sx.cancel')}</h3><ul class="sx-list">
    ${[['sx.cancelled', cur.cancelled], ['sx.noShow', cur.noShow], ['sx.declined', cur.declined]].map(([k, n]) => `<li><span>${t(k)}</span><b>${n}</b><small class="muted">${n ? esc(t('sx.ofTotal', {p: pct(n, total)})) : ''}</small></li>`).join('')}</ul></section>`;
  // busiest hours
  const hrs = {}; live.forEach(b => { if(b.time) { const h = b.time.slice(0, 2) + ':00'; hrs[h] = (hrs[h] || 0) + 1; } });
  const busy = Object.entries(hrs).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const hours = busy.length ? `<section class="sx-card"><h3>${t('sx.busiest')}</h3><ul class="sx-list">${busy.map(([h, n]) => `<li><span>${h}–${String(+h.slice(0, 2) + 1).padStart(2, '0')}:00</span><b>${n}</b><small></small></li>`).join('')}</ul></section>` : '';
  const st = staffList();
  const staffSec = st.length ? `<section class="sx-card"><h3>${t('sx.staff')}</h3><ul class="sx-list">${st.map(x => { const mine = live.filter(b => b.staff_id === x.id); return `<li><span>${esc(x.name)}</span><b>${mine.length}</b><small class="muted">${mine.filter(b => b.status === 'completed').reduce((a, b) => a + (b.price || 0), 0) ? money(mine.filter(b => b.status === 'completed').reduce((a, b) => a + (b.price || 0), 0)) : ''}</small></li>`; }).join('')}</ul></section>` : '';
  return head + `<div class="kpis">
      ${tile(t('sx.total'), cur.real.length, delta(cur.real.length, prev.real.length) + (cur.phone ? `<small class="muted">${esc(t('sx.phone', {n: cur.phone}))}</small>` : ''))}
      ${tile(t('sx.done'), cur.done, delta(cur.done, prev.done))}
      ${tile(t('sx.revenue'), money(cur.revenue), `<small class="muted">${t('sx.revenueHint')}</small>`)}
      ${tile(t('sx.lost'), lost, `<small class="muted">${lost ? esc(t('sx.ofTotal', {p: pct(lost, cur.real.length)})) : ''}</small>`)}
      ${tile(t('sx.newCl'), newCl, '')}
    </div>${chart}<div class="sx-grid">${popular}${cancel}${hours}${staffSec}</div>`;
}

/* ---------- views ---------- */
const pill = (s, id) => `<span class="pill ${STATUS[s]}"${id ? ` data-bid="${id}"` : ''}>${t('st.' + s)}</span>`;
const petLine = b => { const [e, l] = sp(b.pet_species), i = b.pet_info || {}; return `${e} <b>${esc(b.pet_name || t('pet'))}</b><span class="muted"> · ${esc(i.breed || l)}${i.birthday ? ', ' + ageText(i.birthday) : ''}</span>`; };
function row(b, opts = {}){
  const isNew = b.status === 'requested', fresh = isNew && !b.seen_at;
  return `<button class="row ${STATUS[b.status]} ${P.sel === b.id ? 'sel' : ''} ${fresh ? 'fresh' : ''}" data-bid="${b.id}" onclick="select('${b.id}')">
    <span class="r-time">${opts.date ? `<small>${esc(dayLabel(b.date))}</small>` : ''}${esc(b.time || '—')}</span>
    <span class="r-main"><span class="r-pet">${petLine(b)}</span><span class="r-svc">${esc(b.service_name)}${staffList().length && staffById(b.staff_id) ? ` · <span class="who">${esc(staffById(b.staff_id).name)}</span>` : ''}${b.prev_date ? ` · <span class="moved">${t('moved')}</span>` : ''}</span></span>
    <span class="r-owner">${esc(b.client_name)}<small>${esc(b.client_phone || '')}</small></span>
    <span class="r-st">${fresh ? `<span class="dot" title="${esc(t('dot.title'))}"></span>` : ''}${pill(b.status, b.id)}${isNew && opts.ago !== false ? `<small>${esc(ago(b.created_at))}</small>` : ''}</span>
  </button>`;
}
function vRequests(){
  const list = requests();
  return `<div class="pane-head"><div><h1>${t('rq.title')}</h1><p class="muted">${t('rq.sub')}</p></div></div>
    ${list.length ? `<div class="table">${list.map(b => row(b, {date: true})).join('')}</div>` : empty(ic('check'), t('rq.emptyT'), t('rq.emptyS'))}`;
}
function vToday(){
  const d = P.day, dayAll = onDay(d).filter(staffMatch), list = dayAll.filter(b => P.filter === 'all' || (P.filter === 'new' ? b.status === 'requested' : b.status === P.filter));
  const cnt = s => dayAll.filter(b => b.status === s).length, who = staffById(P.staffF);
  const reqOther = requests().filter(b => b.date !== d);
  const f = (k, l, n) => `<button class="seg ${P.filter === k ? 'on' : ''}" onclick="P.filter='${k}';render()">${l}${n != null ? ` <b>${n}</b>` : ''}</button>`;
  return `<div class="pane-head">
      <div class="daynav"><button class="btn icon" onclick="shiftDay(-1)" aria-label="${t('dy.prev')}">‹</button><button class="btn" onclick="shiftDay(0)" ${d === today() ? 'disabled' : ''}>${t('d.today')}</button><button class="btn icon" onclick="shiftDay(1)" aria-label="${t('dy.next')}">›</button>
        <h1>${esc(dayLabel(d))}<span class="muted">${d === today() || d === addDays(today(), 1) ? ', ' + esc(fmt(d, {weekday: 'long', day: 'numeric', month: 'long'})) : ''}</span></h1></div>
      <button class="btn primary" onclick="openAdd({date: '${d >= today() ? d : today()}'})">${t('ad.btn')}</button>
      <div class="segs">${f('all', t('f.all'), dayAll.length)}${f('new', t('f.new'), cnt('requested'))}${f('accepted', t('f.accepted'), cnt('accepted'))}${f('completed', t('f.completed'), cnt('completed'))}</div>
    </div>
    ${staffChips(onDay(d))}
    ${who && !staffWorks(who, d) && !(P.hours && closedOn(d)) ? `<div class="callout off">${ic('sun')} <b>${esc(who.name)}</b> <span class="muted">${t('stf.off')}</span></div>` : ''}
    ${P.hours && closedOn(d) ? `<div class="callout off">${ic('sun')} <b>${t('off.today')}</b>${offOn(d)?.note ? ` · ${esc(offOn(d).note)}` : ''} <span class="muted">${t('off.dayNote')}</span></div>` : ''}
    ${reqOther.length && d === today() ? `<div class="callout" onclick="go('requests')"><b>${t('dy.other', {n: reqOther.length})}</b> ${t('dy.otherTail')} <span>${t('dy.open')}</span></div>` : ''}
    ${list.length ? `<div class="table"><div class="thead"><span>${t('th.time')}</span><span>${t('th.petSvc')}</span><span>${t('th.owner')}</span><span>${t('th.status')}</span></div>${list.map(b => row(b, {ago: false})).join('')}</div>`
      : empty(ic('calendar'), P.filter === 'all' ? t('dy.emptyAll') : t('dy.emptyF'), t('dy.emptyS'))}`;
}
function vWeek(){
  const days = Array.from({length: 7}, (_, i) => addDays(P.weekStart, i)), end = days[6];
  const title = `${fmt(days[0], {day: 'numeric', month: 'short'})} — ${fmt(end, {day: 'numeric', month: 'short', year: 'numeric'})}`;
  return `<div class="pane-head"><div class="daynav"><button class="btn icon" onclick="shiftWeek(-1)" aria-label="${t('wk.prev')}">‹</button><button class="btn" onclick="shiftWeek(0)" ${P.weekStart === mondayOf(today()) ? 'disabled' : ''}>${t('wk.this')}</button><button class="btn icon" onclick="shiftWeek(1)" aria-label="${t('wk.next')}">›</button><h1>${esc(title)}</h1></div>
      <div class="legend"><span class="lg new">${t('st.requested')}</span><span class="lg ok">${t('st.accepted')}</span><span class="lg done">${t('st.completed')}</span></div></div>
    ${staffChips(days.flatMap(onDay))}
    <div class="week">${days.map(d => { const list = onDay(d).filter(b => b.status !== 'cancelled' && staffMatch(b)); return `<div class="wcol ${d === today() ? 'today' : ''} ${d < today() ? 'past' : ''} ${P.hours && closedOn(d) ? 'off' : ''}">
      <button class="whead" onclick="openDay('${d}')"><span>${esc(fmt(d, {weekday: 'short'}))}</span><b>${parse(d).getDate()}</b><small>${P.hours && closedOn(d) ? ic('sun') + ' ' + t('off.today') + (list.length ? ' · ' + list.length : '') : list.length ? t('wk.n', {n: list.length}) : '—'}</small></button>
      <div class="wlist">${list.map(b => `<button class="chipb ${STATUS[b.status]} ${P.sel === b.id ? 'sel' : ''} ${b.status === 'requested' && !b.seen_at ? 'fresh' : ''}" onclick="select('${b.id}')"><b>${esc(b.time)}</b> ${sp(b.pet_species)[0]} ${esc(b.pet_name)}<small>${esc(b.service_name)}</small></button>`).join('')}</div></div>`; }).join('')}</div>`;
}
function vServices(){
  const list = P.services;
  return `<div class="pane-head"><div><h1>${t('sv.head')}</h1><p class="muted">${t('sv.sub')}</p></div><button class="btn primary" onclick="openService()">${t('sv.add')}</button></div>
    ${profileCard()}
    <div class="hours-card"><div><b>${ic('clock')} ${t('hr.card')}</b><p class="muted">${esc(hoursLine(P.hours))}</p></div><button class="btn" onclick="openHours()">${P.hours ? t('hr.change') : t('hr.set')}</button></div>
    ${offCard()}
    ${staffCard()}
    ${!list ? `<div class="loading">${t('sv.loading')}</div>` : list.length ? `<div class="table svc"><div class="thead"><span>${t('th.svc')}</span><span>${t('th.cat')}</span><span>${t('th.dur')}</span><span>${t('th.price')}</span></div>${list.map(s => `<button class="row" onclick="openService('${s.id}')"><span class="r-main"><b>${esc(s.name)}</b></span><span>${CAT_IC[s.category] ? ic(CAT_IC[s.category]) + ' ' : ''}${esc(catName(s.category))}</span><span>${esc(minutes(s.duration) || '—')}</span><span class="num">${s.price == null ? `<span class="muted">${t('sv.onRequest')}</span>` : money(s.price)}</span></button>`).join('')}</div>`
      : empty(ic('stetho'), t('sv.emptyT'), t('sv.emptyS'))}`;
}
const empty = (ic, t, s) => `<div class="empty"><div class="e-ic">${ic}</div><b>${t}</b><p class="muted">${s}</p></div>`;

function vDetail(){
  const b = byId(P.sel);
  if(!b) return `<div class="detail-empty"><div class="e-ic">${ic('paw')}</div><b>${t('dt.pickT')}</b><p class="muted">${t('dt.pickS')}</p></div>`;
  const i = b.pet_info || {}, [e, l] = sp(b.pet_species), hist = visits(b);
  const kv = [[t('dt.species'), l], [t('dt.breed'), i.breed], [t('dt.sex'), i.sex ? (['Male', 'Female'].includes(i.sex) ? t('sex.' + i.sex) : i.sex) : ''], [t('dt.age'), i.birthday ? `${ageText(i.birthday)} · ${fmt(i.birthday, {day: 'numeric', month: 'short', year: 'numeric'})}` : ''],
    [t('dt.weight'), i.weight ? `${LANG === 'en' ? i.weight : String(i.weight).replace('.', ',')} ${t('dt.kg')}` : ''], [t('dt.chip'), i.microchip], [t('dt.food'), i.food]].filter(x => x[1]);
  const warn = [i.allergies ? t('dt.allergy', {v: i.allergies}) : '', i.meds ? t('dt.meds', {v: i.meds}) : ''].filter(Boolean);
  const acts = b.status === 'requested'
    ? `<button class="btn ok big" onclick="confirmBooking('${b.id}')">${t('dt.confirm')}</button><button class="btn big" onclick="openReschedule('${b.id}')">${t('dt.resched')}</button><button class="btn danger ghost big" onclick="openDecline('${b.id}')">${t('dt.decline')}</button>`
    : b.status === 'accepted'
    ? `${b.date <= today() ? `<button class="btn ok big" onclick="completeBooking('${b.id}')">${t('dt.done')}</button><button class="btn big" onclick="noShow('${b.id}')">${t('dt.noShow')}</button>` : ''}<button class="btn big" onclick="openReschedule('${b.id}')">${t('dt.resched')}</button><button class="btn danger ghost big" onclick="openDecline('${b.id}')">${t('dt.cancel')}</button>`
    : b.status === 'no_show' ? `<button class="btn big" onclick="completeBooking('${b.id}')">${t('dt.cameAfter')}</button>`
    : b.status === 'completed' ? `<button class="btn ghost sm" onclick="noShow('${b.id}')">${t('dt.noShow')}</button>` : '';
  return `<div class="d-top"><button class="btn icon close" onclick="closeDrawer()" aria-label="${t('close')}">✕</button>${pill(b.status, b.id)}<span class="muted sm">${esc(t('dt.req', {ago: ago(b.created_at)}))}</span></div>
    <div class="d-when"><b>${esc(dayLabel(b.date))}, ${esc(b.time || '—')}</b><span>${esc(fmt(b.date, {weekday: 'long', day: 'numeric', month: 'long'}))}</span>
      ${b.prev_date ? `<span class="moved">${esc(t('dt.movedFrom', {when: `${dayLow(b.prev_date)}, ${b.prev_time || ''}`}))}</span>` : ''}</div>
    <div class="d-svc"><span>${esc(b.service_name)}</span><b>${money(b.price)}</b></div>
    ${staffList().length || staffById(b.staff_id) ? `<label class="d-staff"><span>${ic('person')} ${t('stf.who')}</span>${staffSelect('dstaff', b.staff_id || '', t('stf.noOne'), `setStaff('${b.id}',this.value)`, true)}</label>` : ''}
    ${acts ? `<div class="d-acts">${acts}</div>` : ''}
    ${b.partner_note ? `<div class="note mine"><small>${t('dt.yourNote')}</small>${esc(b.partner_note)}</div>` : ''}
    ${b.comment ? `<div class="note"><small>${b.manual ? t('ad.note') : t('dt.ownerNote')}</small>${esc(b.comment)}</div>` : ''}
    <section class="d-card vnote"><h3>${ic('note')} ${t('dt.note')} <span class="muted sm">${t('dt.noteHint')}</span></h3>
      <textarea id="vnote" rows="3" maxlength="2000" placeholder="${esc(t('dt.notePh'))}" oninput="document.getElementById('vnoteBtn').disabled=this.value.trim()===(P.notes?.['${b.id}']||'')">${esc(P.notes?.[b.id] || '')}</textarea>
      <button id="vnoteBtn" class="btn sm" onclick="saveNote('${b.id}')" disabled>${t('dt.noteSave')}</button></section>
    <section class="d-card"><h3>${e} ${esc(b.pet_name || t('pet'))}</h3>
      ${warn.length ? `<div class="warn">${ic('alert')} ${warn.map(esc).join('<br>')}</div>` : ''}
      <dl>${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${i.notes ? `<p class="sm"><span class="muted">${t('dt.traits')}</span> ${esc(i.notes)}</p>` : ''}
      ${!i.breed && !i.birthday && !i.weight ? `<p class="muted sm">${t('dt.noProfile')}</p>` : ''}</section>
    <section class="d-card"><h3>${ic('person')} ${t('dt.owner')}</h3>
      <div class="owner"><div><b>${esc(b.client_name)}</b>${b.manual ? `<span class="tag">${ic('phone')} ${t('dt.phoneBooking')}</span>` : ''}${b.client_phone ? `<a href="${telHref(b.client_phone)}">${esc(b.client_phone)}</a>` : `<span class="muted sm">${t('dt.noPhone')}</span>`}</div>
        ${b.client_phone ? `<div class="owner-acts"><a class="btn sm" href="${telHref(b.client_phone)}">${t('dt.call')}</a><a class="btn sm" href="https://wa.me/${esc(b.client_phone.replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a></div>` : ''}</div></section>
    <section class="d-card"><h3>${ic('folder')} ${t('dt.hist')}</h3>
      ${hist.length ? `<ul class="hist">${hist.slice(0, 6).map(h => `<li><button onclick="select('${h.id}')"><span>${esc(fmt(h.date, {day: 'numeric', month: 'short', ...(h.date.slice(0, 4) !== today().slice(0, 4) ? {year: 'numeric'} : {})}))}</span><span class="grow">${esc(h.service_name)}</span>${pill(h.status)}</button>${P.notes?.[h.id] ? `<p class="hist-note">${ic('note')} ${esc(P.notes[h.id])}</p>` : ''}</li>`).join('')}</ul>` : `<p class="muted sm">${esc(t('dt.first', {name: b.pet_name}))}</p>`}</section>`;
}

function renderStatus(){
  const el = $('#sync'); if(!el) return;
  const ok = !P.error, tm = P.lastSync ? hhmm(P.lastSync) : '';
  el.className = 'sync ' + (ok ? (P.realtime ? 'on' : 'poll') : 'off');
  el.innerHTML = `<i></i>${ok ? (P.realtime ? t('sy.online') : t('sy.updated', {t: tm})) : t('sy.off')}`;
  el.title = ok ? (P.realtime ? t('sy.rt') : t('sy.poll')) : P.error;
}

function render(){
  const app = $('#app');
  if(P.me === undefined){ app.innerHTML = `<div class="splash"><img class="logo-mark" src="icon-192.png" alt=""></div>`; return; }
  if(!P.me) return renderLogin();
  if(P.me.role !== 'company') return renderNoAccess();
  const reqN = requests().length, newN = unseen().length;
  const tab = (v, l, n) => `<button class="tab ${P.view === v ? 'on' : ''}" onclick="go('${v}')">${l}${n ? ` <span class="badge ${v === 'requests' && newN ? 'hot' : ''}">${n}</span>` : ''}</button>`;
  const needsNotif = !prefs.askedNotif && 'Notification' in window && Notification.permission === 'default';
  const single = ['services', 'clients', 'stats'].includes(P.view);   // no booking details pane on these tabs
  const body = !P.bookings ? `<div class="loading">${t('loadingB')}</div>` : {today: vToday, week: vWeek, requests: vRequests, clients: vClients, stats: vStats, services: vServices}[P.view]();
  const scroll = app.querySelector('.list-pane')?.scrollTop || 0;
  app.innerHTML = `<header class="top">
      <div class="brand"><img class="logo-mark" src="icon-192.png" alt=""><span>Pawly <b>Partner</b></span></div>
      <nav class="tabs">${tab('today', t('tab.day'))}${tab('week', t('tab.week'))}${tab('requests', t('tab.req'), reqN)}${tab('clients', t('tab.cl'))}${tab('stats', t('tab.stats'))}${tab('services', t('tab.svc'))}</nav>
      <div class="top-right">
        <span id="sync"></span>
        ${langSelect('top-btn lang-sel')}
        <button class="btn top-btn ${prefs.sound ? '' : 'muted-on'}" onclick="toggleSound()" title="${prefs.sound ? t('sound.onTitle') : t('sound.offTitle')}">${icon(prefs.sound ? 'bell' : 'bellOff', 18)}</button>
        <details class="acct"><summary><span class="clinic">${esc(P.me.name)}</span><span class="caret">▾</span></summary>
          <div class="menu"><div class="muted sm">${esc(P.me.email)}</div>${P.me.shop?.kinds ? `<div class="sm">${P.me.shop.kinds.map(k => esc(catName(k))).join(' · ')}</div>` : ''}
            <div class="sm muted">${t('tm.theme')}</div>${themePills()}
            ${canInstall() ? `<button class="btn sm" onclick="doInstall()">${t('in.menu')}</button>` : ''}
            <button class="btn sm" onclick="enableNotifications()">${t('m.notif')}</button><button class="btn sm" onclick="signOut()">${t('m.out')}</button></div></details>
      </div></header>
    ${DEMO ? `<div class="demo-bar">${t('demo.bar')}</div>` : ''}
    ${needsNotif ? `<div class="setup-bar">${ic('bell')} ${t('setup.bar')} <button class="btn sm primary" onclick="enableNotifications()">${t('setup.on')}</button><button class="btn sm ghost" onclick="prefs.askedNotif=true;savePrefs();render()">${t('setup.later')}</button></div>` : ''}
    ${!needsNotif && showInstallBar() ? `<div class="setup-bar install-bar">${t('in.bar')} <button class="btn sm primary" onclick="doInstall()">${t('in.btn')}</button><button class="btn sm ghost" onclick="hideInstall()">${t('in.later')}</button></div>` : ''}
    ${P.alerts.length ? `<div class="alerts">${P.alerts.map(b => `<div class="alert" onclick="select('${b.id}')"><span class="a-ic">${ic('bell')}</span><div><b>${t('alert.new')} ${sp(b.pet_species)[0]} ${esc(b.pet_name)} · ${esc(b.service_name)}</b><span>${esc(dayLabel(b.date))}, ${esc(b.time)} · ${esc(b.client_name)}</span></div><button class="btn sm primary">${t('open')}</button><button class="x" onclick="event.stopPropagation();P.alerts=P.alerts.filter(a=>a.id!=='${b.id}');render()" aria-label="${t('hide')}">✕</button></div>`).join('')}</div>` : ''}
    ${P.error ? `<div class="err-bar">${esc(P.error)}</div>` : ''}
    <div class="work ${single ? 'single' : ''} ${P.drawer && !single ? 'drawer-open' : ''}">
      <section class="list-pane">${body}</section>
      ${single ? '' : `<aside class="detail">${vDetail()}</aside><div class="scrim" onclick="closeDrawer()"></div>`}
    </div>`;
  const lp = app.querySelector('.list-pane'); if(lp) lp.scrollTop = scroll;
  renderStatus();
}

function renderLogin(){
  $('#app').innerHTML = `<div class="login"><form class="login-card" onsubmit="event.preventDefault();doSignIn(this)">
      <div class="brand big"><img class="logo-mark" src="icon-192.png" alt=""><span>Pawly <b>Partner</b></span></div>
      <p class="muted">${t('tagline')}</p>
      <label class="fld"><span>${t('lg.email')}</span><input name="email" type="email" autocomplete="username" required autofocus></label>
      <label class="fld"><span>${t('lg.pass')}</span><input name="password" type="password" autocomplete="current-password" required></label>
      <div class="login-err" id="lerr"></div>
      <button class="btn primary big wide">${t('lg.in')}</button>
      <button type="button" class="link" onclick="doReset(this.form)">${t('lg.forgot')}</button>
      ${langPills()}
    </form>
    <p class="login-foot">${t('lg.access')}${CFG.partnerPhone ? ` <a href="${telHref(CFG.partnerPhone)}">${esc(CFG.partnerPhone)}</a>` : ''}<br><a href="?demo">${t('lg.demo')}</a> · <a href="../privacy.html#${LANG === 'hy' ? 'ru' : LANG}" target="_blank" rel="noopener">${t('lg.privacy')}</a></p></div>`;
}
function renderNoAccess(){
  $('#app').innerHTML = `<div class="login"><div class="login-card"><div class="brand big"><img class="logo-mark" src="icon-192.png" alt=""><span>Pawly <b>Partner</b></span></div>
    <h2>${t('na.title')}</h2><p>${t('na.text', {email: `<b>${esc(P.me.email)}</b>`})}</p>
    ${CFG.partnerPhone ? `<p>${t('na.call')} <a href="${telHref(CFG.partnerPhone)}">${esc(CFG.partnerPhone)}</a></p>` : ''}
    ${langPills()}<button class="btn wide" onclick="signOut()">${t('m.out')}</button><a class="link" href="${OWNER_APP}">${t('na.openApp')}</a></div></div>`;
}
async function doSignIn(f){
  const btn = f.querySelector('button.primary'); btn.disabled = true; $('#lerr').textContent = '';
  try { P.me = await API.signIn(f.email.value, f.password.value); start(); }
  catch(e){ $('#lerr').textContent = e.message; btn.disabled = false; }
}
async function doReset(f){
  if(!f.email.value) { $('#lerr').textContent = t('lg.needEmail'); return; }
  try { await API.resetPassword(f.email.value); $('#lerr').textContent = ''; toast(t('lg.sent', {email: f.email.value}), 'ok'); } catch(e){ $('#lerr').textContent = e.message; }
}
async function signOut(){ if(!DEMO) await pushLeave(); await API.signOut(); P.me = null; P.bookings = null; P.services = null; P.known = null; P.sel = null; stopTitle(); clearInterval(P.poll); if(DEMO) location.href = location.pathname; else render(); }

/* ---------- start ---------- */
function start(){
  render();
  if(!P.me || P.me.role !== 'company') return;
  refresh();
  API.listen(refresh);
  pushSetup();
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
