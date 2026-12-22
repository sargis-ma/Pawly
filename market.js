/* ======================= Pawly marketplace =======================
 * Independent masters (walking, pet sitting, grooming…), booking requests,
 * ratings and reviews. Two interchangeable backends with the same methods:
 *   SupaAPI  – shared Supabase database (when config.js has the keys)
 *   LocalAPI – demo on this device with sample masters (otherwise)
 * Loaded before app.js; uses its helpers (t, esc, icon, openForm, render…) only at call time. */
const CFG = window.PAWLY_CONFIG || {};
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
const SPEC_CATS = {walking:'route', sitting:'home', visits:'door', grooming:'scissors', training:'cap', vet:'stetho', hotel:'bed', other:'paw'};   // icon names (ICONS in app.js)
const ROLES = ['owner','specialist','company'];   // client · private master · company — fixed at sign-up
const DISTRICTS = ['Аджапняк','Арабкир','Аван','Давташен','Эребуни','Канакер-Зейтун','Кентрон','Малатия-Себастия','Нор-Норк','Норк-Мараш','Нубарашен','Шенгавит'];
const DURATIONS = [15,30,45,60,90,120,180,240,480,1440];
const displayName = u => u?.role === 'company' ? (u.name || '—') : shortName(u?.name);   // companies keep their full name
const shortName = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[1][0]}.` : (p[0] || '—'); };
const isImg = s => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s || '');
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : uid() + uid());
const nowISO = () => new Date().toISOString();
async function sha(s){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join(''); }
function loadScript(src){ return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }
const ACTIVE = ['requested','accepted'];
function canTransition(b, to, me){
  const sp = b.specialist_id === me, cl = b.client_id === me, from = b.status;
  return (sp && from === 'requested' && (to === 'accepted' || to === 'declined'))
      || (sp && from === 'accepted' && (to === 'completed' || to === 'cancelled'))
      || (cl && ACTIVE.includes(from) && to === 'cancelled')
      || (cl && from === 'accepted' && to === 'completed' && selfCloseOk(b));
}
// the client may close a visit only 24 h after its time (the clinic usually closes it)
function selfCloseOk(b){
  const t = /^\d{1,2}:\d{2}$/.test(b.time || '') ? b.time.padStart(5, '0') : '00:00';
  return new Date(b.date + 'T' + t + ':00+04:00').getTime() + 864e5 <= Date.now();
}

/* ---------------- demo backend (this device only) ---------------- */
const MKEY = 'pawly-market-v1';
const LocalAPI = {
  db(){
    if(this._db) return this._db;
    try { this._db = JSON.parse(localStorage.getItem(MKEY)); } catch(e){}
    if(!this._db?.users){ this._db = demoMarket(); this.save(); }
    return this._db;
  },
  save(){ try { localStorage.setItem(MKEY, JSON.stringify(this._db)); } catch(e){ toast(t('common.storageFull')); } },
  me(){ const d = this.db(); return d.users.find(u => u.id === d.session) || null; },
  pub(u){ const {passHash, email, phone, ...rest} = u; return rest; },
  stats(id){ const rs = this.db().reviews.filter(r => r.specialist_id === id); return {rating: rs.length ? rs.reduce((a,r) => a + r.rating, 0) / rs.length : 0, review_count: rs.length}; },
  card(u){ return {...this.pub(u), ...this.stats(u.id), services: this.db().services.filter(s => s.specialist_id === u.id)}; },
  async session(){ const u = this.me(); return u ? {...this.pub(u), email: u.email, phone: u.phone || ''} : null; },
  async signUp({email, password, name, role, phone}){
    const d = this.db(); email = email.trim().toLowerCase();
    if(d.users.some(u => u.email === email)) throw new Error('exists');
    const u = {id:newId(), email, passHash: await sha(email + '|' + password), name: name.trim(), role: 'owner',   // everyone signs up as a pet owner
      phone: phone || '', avatar:'', about:'', districts:[], verified:false, is_listed:false, created_at: nowISO()};
    d.users.push(u); d.session = u.id;
    if(u.role === 'company'){ this.sdb(); d.shops.push({id:newId(), owner_id:u.id, name:u.name.slice(0,60), about:'', logo:'', phone:u.phone, districts:[], kinds:['shop'], address:'', hours:'',
      delivery_fee:0, free_from:null, min_order:0, verified:false, is_listed:false, created_at:nowISO()}); }
    this.save(); return this.session();
  },
  async signIn({email, password}){
    const d = this.db(); email = email.trim().toLowerCase();
    const u = d.users.find(x => x.email === email);
    if(!u?.passHash || u.passHash !== await sha(email + '|' + password)) throw new Error('badLogin');
    d.session = u.id; this.save(); return this.session();
  },
  async signOut(){ this.db().session = null; this.save(); },
  async requestReset(email){ return {demo:true, email: email.trim().toLowerCase()}; },
  async resetDemo(email, password){
    const u = this.db().users.find(x => x.email === email && x.passHash); if(!u) throw new Error('badLogin');
    u.passHash = await sha(email + '|' + password); this.save();
  },
  async updatePassword(password){ const u = this.me(); if(!u) throw new Error('auth'); u.passHash = await sha(u.email + '|' + password); this.save(); },
  async updateMe(f){
    const u = this.me(); if(!u) throw new Error('auth');
    ['name','about','avatar','districts','is_listed','phone'].forEach(k => { if(k in f) u[k] = f[k]; });   // the account type never changes
    this.save(); return this.session();
  },
  async listSpecialists(){ return this.db().users.filter(u => u.role === 'specialist' && u.is_listed && u.verified).map(u => this.card(u)); },   // only masters checked by the admin
  async submitApplication(a){
    const d = this.db(), me = this.me(); if(!me) throw new Error('auth');
    d.applications ||= [];
    if(d.applications.some(x => x.user_id === me.id && x.status === 'pending')) throw new Error('pendingExists');
    d.applications.push({id:newId(), user_id:me.id, services:a.services, districts:a.districts, experience:a.experience, phone:a.phone, status:'pending', admin_note:'', created_at:nowISO()});
    this.save();
  },
  async lastApplication(){ const d = this.db(), me = this.me(); if(!me) return null; return (d.applications || []).filter(x => x.user_id === me.id).sort((a,b) => b.created_at.localeCompare(a.created_at))[0] || null; },
  async deleteAccount(){
    const d = this.db(), me = this.me(); if(!me) throw new Error('auth');
    const id = me.id;
    d.users = d.users.filter(u => u.id !== id);
    ['bookings','orders'].forEach(k => { if(d[k]) d[k] = d[k].filter(x => x.client_id !== id && x.specialist_id !== id); });
    ['reviews','shop_reviews'].forEach(k => { if(d[k]) d[k] = d[k].filter(x => x.client_id !== id); });
    if(d.applications) d.applications = d.applications.filter(x => x.user_id !== id);
    const c = CommLocal.db(); c.posts = c.posts.filter(p => p.author_id !== id); c.comments = c.comments.filter(x => x.author_id !== id && c.posts.some(p => p.id === x.post_id)); CommLocal.save();
    d.session = null; this.save();
  },
  async getSpecialist(id){
    const d = this.db(), u = d.users.find(x => x.id === id && x.role === 'specialist'); if(!u) return null;
    const reviews = d.reviews.filter(r => r.specialist_id === id).sort((a,b) => b.created_at.localeCompare(a.created_at))
      .map(r => ({...r, client_name: shortName(d.users.find(x => x.id === r.client_id)?.name)}));
    return {...this.card(u), reviews};
  },
  async saveService(s){
    const d = this.db(), me = this.me(); if(!['specialist','company'].includes(me?.role)) throw new Error('auth');
    if(s.id){ const x = d.services.find(y => y.id === s.id && y.specialist_id === me.id); if(!x) throw new Error('auth'); Object.assign(x, s); }
    else d.services.push({...s, id:newId(), specialist_id:me.id, created_at:nowISO()});
    this.save();
  },
  async deleteService(id){ const d = this.db(), me = this.me(); d.services = d.services.filter(s => !(s.id === id && s.specialist_id === me?.id)); this.save(); },
  async createBooking(b){
    const d = this.db(), me = this.me(); if(!me) throw new Error('auth');
    if(me.role !== 'owner') throw new Error('clientsOnly');
    const s = d.services.find(x => x.id === b.service_id); if(!s) throw new Error('state');
    if(s.specialist_id === me.id) throw new Error('self');
    if(b.date < todayISO()) throw new Error('state');
    const wh = (d.hours || {})[s.specialist_id];
    if(wh){
      if(dayOff(wh, b.date)) throw new Error('closed');
      if(b.time < wh.open_from || b.time >= wh.open_to || inBreak(wh, b.time)) throw new Error('closed');
      if(d.bookings.filter(x => x.specialist_id === s.specialist_id && x.date === b.date && x.time === b.time && ACTIVE.includes(x.status)).length >= wh.capacity) throw new Error('slotTaken');
    }
    d.bookings.push({id:newId(), client_id:me.id, specialist_id:s.specialist_id, service_id:s.id, service_name:s.name, price:s.price ?? null,
      pet_name:b.pet_name || '', pet_species:b.pet_species || '', date:b.date, time:b.time || '', comment:b.comment || '', status:'requested', created_at:nowISO(), updated_at:nowISO()});
    this.save();
  },
  // sample masters answer by themselves a few seconds later, so the whole flow can be tried on one device
  demoTick(){
    const d = this.db(), now = Date.now(); let ch = false;
    d.bookings.forEach(b => { const sp = d.users.find(u => u.id === b.specialist_id);
      if(sp?.demo && b.status === 'requested' && now - Date.parse(b.created_at) > 4000){ b.status = 'accepted'; b.updated_at = nowISO(); ch = true; } });
    if(ch) this.save();
  },
  bookingsFor(field, otherField){
    this.demoTick();
    const d = this.db(), me = this.me(); if(!me) return [];
    return d.bookings.filter(b => b[field] === me.id).map(b => {
      const o = d.users.find(u => u.id === b[otherField]), open = b.status === 'accepted' || b.status === 'completed';
      return {...b, other_id:o?.id, other_role:o?.role, other_name:displayName(o), other_avatar:o?.avatar || '', other_phone: open ? (o?.phone || '') : '', review: d.reviews.find(r => r.booking_id === b.id) || null};
    }).sort((a,b) => (b.date + b.time).localeCompare(a.date + a.time));
  },
  async myBookings(){ return this.bookingsFor('client_id', 'specialist_id'); },
  async workHours(id){ return (this.db().hours || {})[id] || null; },
  async staff(){ return []; },
  async staffBusy(){ return []; },
  async busySlots(id, date){
    const n = {}; this.db().bookings.filter(b => b.specialist_id === id && b.date === date && ACTIVE.includes(b.status)).forEach(b => { n[b.time] = (n[b.time] || 0) + 1; });
    return n;
  },
  async incomingBookings(){ return ['specialist','company'].includes(this.me()?.role) ? this.bookingsFor('specialist_id', 'client_id') : []; },
  async setBookingStatus(id, status){
    const d = this.db(), me = this.me(), b = d.bookings.find(x => x.id === id);
    if(!b || !me) throw new Error('auth'); if(!canTransition(b, status, me.id)) throw new Error('state');
    b.status = status; b.updated_at = nowISO(); this.save();
  },
  async addReview({booking_id, rating, text}){
    const d = this.db(), me = this.me(), b = d.bookings.find(x => x.id === booking_id);
    if(!b || b.client_id !== me?.id || b.status !== 'completed') throw new Error('state');
    if(d.reviews.some(r => r.booking_id === booking_id)) throw new Error('dup');
    d.reviews.push({id:newId(), booking_id, specialist_id:b.specialist_id, client_id:me.id, rating, text:text || '', reply:'', created_at:nowISO()});
    this.save();
  },
  async replyReview(id, text){
    const d = this.db(), me = this.me(), r = d.reviews.find(x => x.id === id);
    if(!r || r.specialist_id !== me?.id) throw new Error('auth');
    r.reply = text; r.replied_at = nowISO(); this.save();
  }
};

// Sample masters and reviews for demo mode only (clearly marked in the UI).
function demoMarket(){
  const d = {users:[], services:[], bookings:[], reviews:[], session:null}, ago = n => new Date(Date.now() - n*864e5).toISOString();
  const clients = ['Карен Мелконян','Елена Соколова','Тигран Арутюнян','Анна Минасян','Артур Геворгян','Мари Баграмян','Ваче Оганян','Ирина Лазарева']
    .map((name,i) => ({id:'demo-c'+i, demo:true, role:'owner', name, avatar:'', about:'', districts:[], verified:false, is_listed:false, created_at:ago(300)}));
  const masters = [
    ['Ани Петросян', ['Арабкир','Кентрон'], true, 'Гуляю с собаками любого размера уже 4 года. Отправляю фото и трек прогулки. Беру не больше двух собак за раз.',
      [['walking','Прогулка 1 час',3000,60],['walking','Прогулка 30 минут',2000,30],['sitting','Передержка у меня дома (сутки)',8000,1440]],
      [[5,'Ани — чудо! Наш хаски вернулся счастливым и уставшим, а я получила кучу фото.'],[5,'Пунктуальная, внимательная, собака её обожает.'],[5,'Выручила в последний момент, спасибо!'],[4,'Всё хорошо, один раз задержалась на 10 минут, но предупредила.'],[5,'Лучшая! Берём уже третий месяц.']]],
    ['Давид Саргсян', ['Кентрон','Эребуни'], true, 'Кинолог, работаю с щенками и «трудными» собаками. Обучаю командам, отучаю тянуть поводок и бояться улицы.',
      [['training','Индивидуальное занятие',12000,60],['training','Курс «Послушный щенок» (6 занятий)',60000,60]],
      [[5,'За три занятия собака перестала тянуть поводок. Объясняет очень понятно.'],[5,'Терпеливый и знающий. Рекомендую всем со щенками.'],[4,'Хорошие результаты, но хотелось бы больше домашних заданий.']]],
    ['Мариам Аветисян', ['Аджапняк','Давташен'], false, 'Груминг на дому: мытьё, стрижка, когти, уши. Приезжаю со своим инструментом, без стресса для питомца.',
      [['grooming','Комплексный груминг (малые породы)',10000,120],['grooming','Стрижка когтей',2000,15],['grooming','Мытьё и сушка',6000,60]],
      [[5,'Кот дал себя подстричь — это чудо. Мариам очень спокойная.'],[4,'Аккуратно и быстро, цена адекватная.'],[5,'Йорк красавец, спасибо!']]],
    ['Арам Казарян', ['Шенгавит','Малатия-Себастия','Кентрон'], true, 'Ветеринарный врач, выезд на дом: осмотр, прививки, капельницы, обработка от паразитов.',
      [['vet','Осмотр на дому',8000,30],['vet','Вакцинация на дому',10000,30],['vet','Капельница',12000,60]],
      [[5,'Приехал через час, спокойно всё объяснил. Кот даже не испугался.'],[5,'Очень грамотный врач, оставил подробные рекомендации.'],[5,'Сделал прививку дома — для нашей пугливой собаки это спасение.'],[4,'Хороший врач, немного дороже клиники, но удобно.']]],
    ['Лилит Мкртчян', ['Нор-Норк','Аван'], false, 'Частный дом с огороженным двором. Беру на передержку собак до 25 кг, не больше трёх одновременно. Ежедневные фото.',
      [['sitting','Передержка (сутки)',7000,1440],['sitting','Дневной присмотр',4000,480]],
      [[5,'Оставляли собаку на 2 недели — вернулась довольная, фото каждый день.'],[3,'В целом нормально, но собака немного похудела.'],[5,'Уютно, как дома. Обязательно вернёмся.']]],
    ['Гор Акопян', ['Давташен','Арабкир'], false, 'Студент-ветеринар, люблю собак. Гуляю утром и вечером, могу кормить и давать лекарства.',
      [['walking','Прогулка 1 час',2500,60],['visits','Визит: покормить и поиграть',2000,30]],
      [[4,'Ответственный парень, гулял точно по графику.'],[5,'Хорошо справился с лекарствами для нашей старушки.']]],
    ['Нарине Григорян', ['Кентрон','Канакер-Зейтун'], true, 'Кошачья няня: приезжаю кормить, убирать лоток, играть, пока вас нет. Отчёт с фото после каждого визита.',
      [['visits','Визит к кошке (30 мин)',2500,30],['visits','Визит к кошке (1 час)',4000,60]],
      [[5,'Наши две кошки её обожают. Отчёты подробные.'],[5,'Надёжная, приходит вовремя, ключи в безопасности.'],[5,'Ездили в отпуск спокойно благодаря Нарине.'],[5,'Очень заботливая, рекомендую!']]],
    ['Сона Варданян', ['Малатия-Себастия'], false, 'Новый мастер. Груминг кошек и маленьких собак у себя в студии, без седации.',
      [['grooming','Груминг кошки',9000,90],['grooming','Гигиеническая стрижка',5000,45]],
      []]
  ];
  d.users.push(...clients);
  masters.forEach(([name, districts, verified, about, svcs, revs], i) => {
    const id = 'demo-m'+i;
    d.users.push({id, demo:true, role:'specialist', name, avatar:'', about, districts, verified, is_listed:true, phone:`+374 00 000 0${10+i}`, created_at:ago(400 - i*40)});
    svcs.forEach(([category, sname, price, duration], j) => d.services.push({id:`${id}-s${j}`, specialist_id:id, category, name:sname, price, duration, created_at:ago(300)}));
    revs.forEach(([rating, text], j) => {
      const c = clients[(i + j) % clients.length], bid = `${id}-b${j}`, when = ago(5 + j*17 + i*3), sv = d.services.find(s => s.specialist_id === id);
      d.bookings.push({id:bid, client_id:c.id, specialist_id:id, service_id:sv.id, service_name:sv.name, price:sv.price, pet_name:'', pet_species:'', date:when.slice(0,10), time:'10:00', comment:'', status:'completed', created_at:when, updated_at:when});
      d.reviews.push({id:`${id}-r${j}`, booking_id:bid, specialist_id:id, client_id:c.id, rating, text, reply: j === 0 && i % 2 === 0 ? 'Спасибо большое! Всегда рада видеть вашего питомца 🐾' : '', created_at:when});
    });
  });
  return d;
}

/* ---------------- Supabase backend (shared) ---------------- */
const SupaAPI = {
  async init(){
    if(this.sb) return;
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
    // The session can end without «Выйти» here: signed out of this account on another device,
    // or the login could not be renewed. Then every call goes out as a signed-out visitor,
    // so the app must stop showing the account (mkSessionEnded). Our own sign-out is not news.
    this.sb.auth.onAuthStateChange?.(ev => { if(ev === 'SIGNED_OUT' && !this.leaving) setTimeout(mkSessionEnded, 0); });
  },
  async leave(fn){ this.leaving = true; try { return await fn(); } finally { this.leaving = false; } },
  async uid(){ await this.init(); const {data} = await this.sb.auth.getSession(); return data.session?.user?.id || null; },
  ok({data, error}){ if(error) throw error; return data; },
  async session(){
    await this.init(); const {data:{session}} = await this.sb.auth.getSession(); if(!session) return null;
    const p = this.ok(await this.sb.from('profiles').select('*').eq('id', session.user.id).single());
    const c = this.ok(await this.sb.from('contacts').select('phone').eq('id', session.user.id).maybeSingle());
    return {...p, email: session.user.email, phone: c?.phone || ''};
  },
  async signUp({email, password, name, role, phone}){
    await this.init();
    const {data, error} = await this.sb.auth.signUp({email: email.trim(), password, options:{emailRedirectTo: APP_URL, data:{name: name.trim(), role: 'owner', phone: phone || ''}}});
    if(error) throw new Error(/registered|exists/i.test(error.message) ? 'exists' : error.message);
    if(!data.session) return {confirm:true};
    return this.session();
  },
  async signIn({email, password}){
    await this.init(); const {error} = await this.sb.auth.signInWithPassword({email: email.trim(), password});
    if(error) throw new Error(/not confirmed/i.test(error.message) ? 'notConfirmed' : 'badLogin'); return this.session();
  },
  async requestReset(email){
    await this.init(); const {error} = await this.sb.auth.resetPasswordForEmail(email.trim(), {redirectTo: APP_URL});
    if(error) throw new Error(/rate|seconds/i.test(error.message) ? 'rate' : error.message);
  },
  async updatePassword(password){
    await this.init(); const {error} = await this.sb.auth.updateUser({password});
    if(error) throw new Error(/different|same/i.test(error.message) ? 'samePw' : /weak|short|characters/i.test(error.message) ? 'weakPw' : error.message);
  },
  async resendConfirm(email){
    await this.init(); const {error} = await this.sb.auth.resend({type:'signup', email: email.trim(), options:{emailRedirectTo: APP_URL}});
    if(error) throw new Error(/rate|seconds/i.test(error.message) ? 'rate' : error.message);
  },
  async signOut(){ await this.init(); await this.leave(() => this.sb.auth.signOut()); },
  // cloud copy of the pet data (supabase/cloud_data.sql); see sync.js
  async loadData(){
    const id = await this.uid(); if(!id) return null;
    return this.ok(await this.sb.from('user_data').select('data,rev,updated_at').eq('user_id', id).maybeSingle());
  },
  async saveData(data, base){
    const id = await this.uid(); if(!id) throw new Error('auth');
    if(!base){
      const {data:r, error} = await this.sb.from('user_data').insert({user_id:id, data}).select('rev,updated_at').single();
      if(!error) return r;
      if(error.code !== '23505') throw error;
      return {conflict:true, remote: await this.loadData()};
    }
    const {data:r, error} = await this.sb.from('user_data').update({data, rev: base + 1}).eq('user_id', id).eq('rev', base).select('rev,updated_at');
    if(error && !/stale revision/.test(error.message)) throw error;
    return r?.length ? r[0] : {conflict:true, remote: await this.loadData()};
  },
  async loadPhotos(){
    const id = await this.uid(); if(!id) return [];
    return this.ok(await this.sb.from('pet_photos').select('pet_id,photo').eq('user_id', id));
  },
  async savePhoto(key, photo){
    const id = await this.uid(); if(!id) throw new Error('auth');
    this.ok(await this.sb.from('pet_photos').upsert({user_id:id, pet_id:key, photo}));
  },
  async deletePhotosExcept(keys){
    const id = await this.uid(); if(!id) return;
    let q = this.sb.from('pet_photos').delete().eq('user_id', id);
    if(keys.length) q = q.not('pet_id', 'in', `(${keys.map(k => `"${String(k).replace(/"/g, '')}"`).join(',')})`);
    this.ok(await q);
  },
  async updateMe(f){
    const id = await this.uid(); if(!id) throw new Error('auth');
    const cols = ['name','about','avatar','districts','is_listed'], upd = Object.fromEntries(Object.entries(f).filter(([k]) => cols.includes(k)));
    if(Object.keys(upd).length) this.ok(await this.sb.from('profiles').update(upd).eq('id', id));
    if('phone' in f) this.ok(await this.sb.from('contacts').upsert({id, phone: f.phone || ''}));
    return this.session();
  },
  async withServices(cards){
    const ids = cards.map(c => c.id);
    const svcs = ids.length ? this.ok(await this.sb.from('services').select('*').in('specialist_id', ids)) : [];
    return cards.map(c => ({...c, services: svcs.filter(s => s.specialist_id === c.id)}));
  },
  async listSpecialists(){ await this.init(); return this.withServices(this.ok(await this.sb.from('specialist_cards').select('*').eq('is_listed', true).eq('verified', true))); },
  async submitApplication(a){
    const id = await this.uid(); if(!id) throw new Error('auth');
    const {error} = await this.sb.from('master_applications').insert({user_id:id, services:a.services, districts:a.districts, experience:a.experience, phone:a.phone});
    if(error) throw new Error(/duplicate|unique|one_pending/i.test(error.message) ? 'pendingExists' : error.message);
  },
  async lastApplication(){
    const id = await this.uid(); if(!id) return null;
    return this.ok(await this.sb.from('master_applications').select('*').eq('user_id', id).order('created_at', {ascending:false}).limit(1).maybeSingle());
  },
  async deleteAccount(){ await this.init(); this.ok(await this.sb.rpc('delete_my_account')); await this.leave(() => this.sb.auth.signOut()); },
  async names(ids){
    ids = [...new Set(ids.filter(Boolean))]; if(!ids.length) return {};
    return Object.fromEntries(this.ok(await this.sb.from('profiles').select('id,name,avatar,role').in('id', ids)).map(p => [p.id, p]));
  },
  async getSpecialist(id){
    await this.init();
    const c = this.ok(await this.sb.from('specialist_cards').select('*').eq('id', id).maybeSingle()); if(!c) return null;
    const [card] = await this.withServices([c]);
    const rv = this.ok(await this.sb.from('reviews').select('*').eq('specialist_id', id).order('created_at', {ascending:false}));
    const nm = await this.names(rv.map(r => r.client_id));
    return {...card, reviews: rv.map(r => ({...r, client_name: shortName(nm[r.client_id]?.name)}))};
  },
  async saveService(s){
    const id = await this.uid(); const row = {category:s.category, name:s.name, price:s.price, duration:s.duration, specialist_id:id};
    if(s.id) this.ok(await this.sb.from('services').update(row).eq('id', s.id)); else this.ok(await this.sb.from('services').insert(row));
  },
  async deleteService(id){ await this.init(); this.ok(await this.sb.from('services').delete().eq('id', id)); },
  async createBooking(b){
    await this.init();
    const {data:bid, error} = await this.sb.rpc('create_booking', {p_service:b.service_id, p_pet_name:b.pet_name, p_pet_species:b.pet_species, p_date:b.date, p_time:b.time, p_comment:b.comment, ...(b.staff_id ? {p_staff:b.staff_id} : {})});
    if(error) throw new Error(/clients only/i.test(error.message) ? 'clientsOnly' : /yourself/i.test(error.message) ? 'self'
      : /too many/i.test(error.message) ? 'tooMany' : /not available/i.test(error.message) ? 'unavailable' : /too far/i.test(error.message) ? 'tooFar'
      : /slot taken/i.test(error.message) ? 'slotTaken' : /closed/i.test(error.message) ? 'closed' : /time passed/i.test(error.message) ? 'timePassed' : error.message);
    // pet details for the clinic (Pawly Partner); optional, so a missing database function never blocks the booking
    if(bid && b.pet_info && Object.keys(b.pet_info).length) await this.sb.rpc('attach_pet_info', {p_booking:bid, p_info:b.pet_info}).then(() => {}, () => {});
  },
  async bookingsFor(field, otherField){
    const me = await this.uid(); if(!me) return [];
    const bs = this.ok(await this.sb.from('bookings').select('*').eq(field, me).order('date', {ascending:false}));
    const others = bs.map(b => b[otherField]), nm = await this.names(others);
    const contacts = others.length ? this.ok(await this.sb.from('contacts').select('*').in('id', [...new Set(others)])) : [];
    const rv = bs.length ? this.ok(await this.sb.from('reviews').select('*').in('booking_id', bs.map(b => b.id))) : [];
    const sIds = [...new Set(bs.map(b => b.staff_id).filter(Boolean))];
    const staff = sIds.length ? (await this.sb.from('staff').select('id,name').in('id', sIds)).data || [] : [];
    return bs.map(b => ({...b, staff_name: staff.find(x => x.id === b.staff_id)?.name || '', other_id:b[otherField], other_role:nm[b[otherField]]?.role, other_name:displayName(nm[b[otherField]]), other_avatar:nm[b[otherField]]?.avatar || '',
      other_phone: contacts.find(c => c.id === b[otherField])?.phone || '', review: rv.find(r => r.booking_id === b.id) || null}));
  },
  async myBookings(){ return this.bookingsFor('client_id', 'specialist_id'); },
  async workHours(id){ await this.init(); return this.ok(await this.sb.from('work_hours').select('*').eq('provider_id', id).maybeSingle()); },
  // staff with own calendars (supabase/staff.sql); [] when the clinic has none or the SQL is not run yet
  async staff(id){
    await this.init(); const {data, error} = await this.sb.from('staff').select('id,name,title,days,service_ids,days_off').eq('provider_id', id).eq('active', true).order('sort').order('created_at');
    return error ? [] : data;
  },
  async staffBusy(id, date){ await this.init(); return this.ok(await this.sb.rpc('staff_busy', {p_provider: id, p_date: date})) || []; },
  async busySlots(id, date){
    await this.init(); const rows = this.ok(await this.sb.rpc('busy_slots', {p_provider: id, p_date: date}));
    return Object.fromEntries((rows || []).map(r => [r.slot, r.n]));
  },
  async incomingBookings(){ return ['specialist','company'].includes(M.me?.role) ? this.bookingsFor('specialist_id', 'client_id') : []; },
  async setBookingStatus(id, status){ await this.init(); this.ok(await this.sb.rpc('set_booking_status', {p_booking:id, p_status:status})); },
  async addReview({booking_id, rating, text}){ await this.init(); this.ok(await this.sb.rpc('add_review', {p_booking:booking_id, p_rating:rating, p_text:text})); },
  async replyReview(id, text){ await this.init(); this.ok(await this.sb.rpc('reply_review', {p_review:id, p_text:text})); },
  async rpc(name, args){ await this.init(); return this.ok(await this.sb.rpc(name, args)); }
};
const API = LIVE ? SupaAPI : LocalAPI;
const APP_URL = location.origin + location.pathname.replace(/[^/]*$/, '');   // e.g. https://sargis-ma.github.io/Pawly/

/* ---------------- state & loading ---------------- */
let masterSel = null, mkAfterAuth = null;
const MK = {mode:'places', cat:'all', sort:'best', q:'', district:'all', verified:false, min4:false, showFilters:false};
const M = {me: undefined, specs: null, spec: {}, my: null, inc: null};
const mkLoading = new Set();
// Returns cached data, or null while it loads (then re-renders).
function mkNeed(key, fn, sub){
  const val = sub ? M[key][sub] : M[key], k = key + (sub || '');
  if(val != null) return val;
  if(!mkLoading.has(k)){
    mkLoading.add(k);
    fn().then(v => v ?? {missing:true}).catch(e => { console.error(e); return {error:true}; })
      .then(v => { if(sub) M[key][sub] = v; else M[key] = v; mkLoading.delete(k); render(); });
  }
  return null;
}
function mkReset(){ M.specs = null; M.spec = {}; M.my = null; M.inc = null; }
// The account's session ended on its own (see SupaAPI.init): forget the signed-in state on screen,
// so nothing more is sent as a signed-out visitor, and ask to sign in again. Pet data stays on
// this phone; syncPull() keeps accounts apart if someone else signs in next.
function mkSessionEnded(){
  if(!LIVE || !M.me) return;
  M.me = null; mkReset();
  if(typeof shReset === 'function') shReset();
  if(typeof AD !== 'undefined'){ AD.who = null; AD.is = false; AD.checked = false; AD.mfa = null; adReset(); }
  toast(t('mk.sessionEnded'));
  render();
}
async function mkInit(){
  const h = new URLSearchParams(location.hash.slice(1)), linkError = h.get('error_code') || h.get('error'), fromLink = h.has('access_token'), recovery = h.get('type') === 'recovery';
  try { M.me = await API.session() || null; } catch(e){ console.error(e); M.me = null; }
  pushSetup();
  syncPull();
  if(linkError || fromLink) history.replaceState(history.state, '', location.pathname + location.search);   // tidy the address bar
  render();
  // Pawly Partner's «View in Pawly» opens the company page: ?store=<id>
  const store = new URLSearchParams(location.search).get('store');
  if(store && /^[\w-]{1,64}$/.test(store)){ history.replaceState(history.state, '', location.pathname); go('store', store); }
  commFromLink();   // ?post=<id>: a shared post or a push about a comment
  if(recovery && M.me) setTimeout(() => openNewPassword(), 300);
  else if(fromLink && M.me) toast(t('mk.emailConfirmed', {name: displayName(M.me)}));
  else if(linkError){ toast(t(linkError === 'otp_expired' ? 'mk.linkExpired' : 'mk.linkFailed')); setTimeout(() => openAuth('signin'), 400); }
}
const errText = e => t({pendingExists:'ap.errPending', samePw:'mk.errSamePw', weakPw:'mk.errWeakPw', clientsOnly:'mk.errClientsOnly', exists:'mk.errExists', badLogin:'mk.errLogin', notConfirmed:'mk.errNotConfirmed', rate:'mk.errRate', auth:'mk.errAuth', state:'mk.errState', dup:'mk.errDup', self:'mk.errSelf', tooMany:'mk.errTooMany', unavailable:'mk.errUnavailable', tooFar:'mk.errTooFar', slotTaken:'mk.errSlotTaken', closed:'mk.errClosed', timePassed:'mk.errTimePassed'}[e?.message] || 'mk.error');
async function mkRun(fn, okMsg){
  try { await fn(); mkReset(); if(okMsg) toast(okMsg); render(); return true; }
  catch(e){ console.error(e); toast(errText(e)); return false; }
}
const isPro = () => !!M.me && M.me.role !== 'owner';
// Only client accounts book and buy; masters and companies are told why.
function clientOnly(){ if(isPro()){ toast(t('mk.errClientsOnly')); return true; } return false; }
const mkBadge = () => (M.my && !M.my.error ? M.my.filter(b => b.status === 'completed' && !b.review).length : 0)
                    + (M.inc && !M.inc.error ? M.inc.filter(b => b.status === 'requested').length : 0);

/* ---------------- small UI pieces ---------------- */
const mkPrice = n => withCur(num(Math.round(n)), '֏');
const bayes = s => (3*4 + (s.rating || 0) * (s.review_count || 0)) / (3 + (s.review_count || 0));
const specCats = s => [...new Set((s.services || []).map(x => x.category))];
const minSvc = s => { const v = (s.services || []).map(x => x.price).filter(n => n > 0); return v.length ? Math.min(...v) : null; };
const rate1 = r => num(r, {minimumFractionDigits:1, maximumFractionDigits:1});
const stars = (r, cls='') => `<span class="stars ${cls}" role="img" aria-label="${t('mk.ratingOf',{r:rate1(r)})}">${[1,2,3,4,5].map(i => `<i class="${r >= i - .25 ? 'on' : ''}">★</i>`).join('')}</span>`;
const ratingLine = s => s.review_count ? `<b class="rate">★ ${rate1(s.rating)}</b> <span class="muted">· ${t('mk.reviews',{n:s.review_count})}</span>` : `<span class="muted">${t('mk.noReviews')}</span>`;
const verifiedBadge = () => `<span class="verified" title="${t('mk.verifiedHint')}">✓ ${t('mk.verified')}</span>`;
const specAvatar = (u, cls='') => isImg(u.avatar) ? `<div class="avatar ${cls} photo"><img src="${u.avatar}" alt=""></div>`
  : `<div class="avatar ${cls} initial tone-${TONES[[...(u.name || '?')].reduce((a,c) => a + c.charCodeAt(0), 0) % TONES.length]}">${esc((u.name || '?')[0].toUpperCase())}</div>`;
const catLabel = c => t('cat.' + c);
const demoHidden = () => { try { return localStorage.getItem('pawly-demo-hidden') === '1'; } catch(e){ return false; } };
function hideDemo(){ try { localStorage.setItem('pawly-demo-hidden', '1'); } catch(e){} document.querySelectorAll('.demo-line').forEach(el => el.remove()); }
const demoNote = () => LIVE || demoHidden() ? '' : `<div class="demo-note demo-line" role="note" title="${esc(t('mk.demoNote'))}"><span class="grow">${ic('flask')} ${t('mk.demoShort')}</span><button class="demo-x" onclick="hideDemo()" aria-label="${t('mk.hide')}">✕</button></div>`;
const modeSeg = () => seg([['places', t('mk.places')], ['masters', t('mk.masters')]], MK.mode, 'setMkMode');
function setMkMode(m){ MK.mode = m; render(); }
const STATUS_PILL = {requested:'warn', accepted:'ok', declined:'bad', cancelled:'', completed:'ok', no_show:'bad'};
const statusPill = s => `<span class="pill ${STATUS_PILL[s]}">${t('st.' + s)}</span>`;
const loadingCard = () => `<div class="card empty">${t('mk.loading')}</div>`;
const errorCard = () => `<div class="card empty"><div class="e">${ic('alert')}</div><p>${t('mk.error')}</p><button class="btn" onclick="mkReset();render()">${t('common.tryAgain')}</button></div>`;

/* ---------------- masters catalog ---------------- */
function filterSpecs(all){
  const q = MK.q.trim().toLowerCase();
  return all.filter(s => (MK.cat === 'all' || specCats(s).includes(MK.cat))
      && (MK.district === 'all' || (s.districts || []).includes(MK.district))
      && (!MK.verified || s.verified) && (!MK.min4 || (s.review_count && s.rating >= 4))
      && (!q || [s.name, s.about, ...(s.districts || []), ...(s.districts || []).map(distName), ...(s.services || []).map(x => x.name), ...specCats(s).map(c => t('cat.' + c))].join(' ').toLowerCase().includes(q)))
    .sort((a,b) => MK.sort === 'cheap' ? (minSvc(a) ?? 1e12) - (minSvc(b) ?? 1e12)
                 : MK.sort === 'popular' ? (b.review_count - a.review_count) || bayes(b) - bayes(a)
                 : bayes(b) - bayes(a));
}
function vMasters(){
  const head = `<div class="head"><div><h1>${t('services.title')}</h1><p class="sub">${t('mk.sub')}</p></div></div><div style="margin-bottom:14px">${modeSeg()}</div>${demoNote()}`;
  const all = mkNeed('specs', () => API.listSpecialists());
  if(!all) return head + loadingCard();
  if(all.error) return head + errorCard();
  const nF = (MK.district !== 'all') + MK.verified + MK.min4;
  const cat = (k, ic, label) => `<button class="chip cat ${MK.cat===k?'on':''}" onclick="MK.cat='${k}';render()" aria-pressed="${MK.cat===k}"><span class="ci">${ic}</span>${esc(label)}</button>`;
  const sortChip = (k, label) => `<button class="chip ${MK.sort===k?'on':''}" onclick="MK.sort='${k}';render()">${label}</button>`;
  return head + `
  <div class="search">${icon('search')}<input id="mkSearch" type="search" placeholder="${esc(t('mk.search'))}" value="${esc(MK.q)}" oninput="MK.q=this.value;renderMasterList()" autocomplete="off">
    <button class="filterbtn ${MK.showFilters?'on':''}" onclick="MK.showFilters=!MK.showFilters;render()" aria-expanded="${MK.showFilters}">${icon('sliders',20)}<span>${t('services.filters')}</span>${nF ? `<i class="fcount">${nF}</i>` : ''}</button></div>
  <div class="chips cats">${cat('all',ic('paw'),t('mk.allCats'))}${Object.keys(SPEC_CATS).map(k => cat(k, ic(SPEC_CATS[k]), t('cat.'+k))).join('')}</div>
  ${MK.showFilters ? `<div class="row wrap filters">
    <select class="select" aria-label="${esc(t('services.district'))}" onchange="MK.district=this.value;render()"><option value="all">${t('services.allDistricts')}</option>${DISTRICTS.map(d => `<option value="${esc(d)}" ${MK.district===d?'selected':''}>${esc(distName(d))}</option>`).join('')}</select>
    <button class="chip ${MK.verified?'on':''}" onclick="MK.verified=!MK.verified;render()">${t('mk.verifiedOnly')}</button>
    <button class="chip ${MK.min4?'on':''}" onclick="MK.min4=!MK.min4;render()">${t('mk.min4')}</button></div>` : ''}
  <div class="row wrap" style="gap:8px;margin-bottom:12px">${sortChip('best',t('mk.sortBest'))}${sortChip('popular',t('mk.sortPopular'))}${sortChip('cheap',t('mk.sortCheap'))}<span class="grow"></span><span class="muted sm" id="mkCount"></span></div>
  <div class="grid g2" id="mkList"></div>
`;
}
function renderMasterList(){
  const el = document.getElementById('mkList'), all = M.specs; if(!el || !Array.isArray(all)) return;
  const list = filterSpecs(all);
  document.getElementById('mkCount').textContent = t('mk.count', {n:list.length});
  el.innerHTML = list.map(s => { const mp = minSvc(s);
    return `<div class="card mcard" role="button" tabindex="0" onclick="go('master','${s.id}')" onkeydown="if(event.key==='Enter')go('master','${s.id}')">
      <div class="row" style="align-items:flex-start;gap:14px">${specAvatar(s,'lg')}<div class="grow">
        ${favBtn('master', s.id, 'corner')}
        <div class="t">${esc(shortName(s.name))} ${s.verified ? verifiedBadge() : ''}</div>
        <div class="sm">${ratingLine(s)}</div>
        <div class="muted sm">${(s.districts || []).slice(0,2).map(d => esc(distName(d))).join(', ')}</div></div></div>
      <div class="row wrap" style="gap:6px;margin:12px 0">${specCats(s).map(c => `<span class="pill white">${ic(SPEC_CATS[c])} ${catLabel(c)}</span>`).join('')}</div>
      ${s.about ? `<p class="sm clamp2" style="margin:0 0 12px">${esc(s.about)}</p>` : ''}
      <div class="row"><b class="grow">${mp != null ? t('services.from',{p:mkPrice(mp)}) : ''}</b><button class="btn primary sm" onclick="event.stopPropagation();openBooking('${s.id}')">${t('mk.book')}</button></div></div>`; }).join('')
    || (all.length ? `<div class="card empty" style="grid-column:1/-1"><div class="e">${ic('search')}</div><p>${t('mk.noMatch')}</p><button class="btn sm" onclick="Object.assign(MK,{q:'',cat:'all',district:'all',verified:false,min4:false});render()">${t('services.clear')}</button></div>`
        : `<div class="card empty" style="grid-column:1/-1"><div class="e">${ic('paw')}</div><p>${t('mk.emptyCatalog')}</p></div>`);
}

/* ---------------- master page ---------------- */
function vMaster(){
  const back = backBtn(t('mk.back'), 'services');
  const s = mkNeed('spec', () => API.getSpecialist(masterSel), masterSel);
  if(!s) return back + loadingCard();
  if(s.error || s.missing) return back + errorCard();
  const mine = M.me?.id === s.id, dist = [5,4,3,2,1].map(n => [n, s.reviews.filter(r => r.rating === n).length]), mx = Math.max(1, ...dist.map(x => x[1]));
  return `${back}${demoNote()}
  <div class="card mhero tone-lav">${specAvatar(s,'xl')}
    <div class="grow">${favBtn('master', s.id, 'corner')}<h1 style="margin:0">${esc(shortName(s.name))}</h1>${s.verified ? verifiedBadge() : ''}
      <div class="row wrap" style="gap:8px;margin-top:8px">${s.review_count ? `${stars(s.rating,'lg')}<b>${rate1(s.rating)}</b><span class="muted">${t('mk.reviews',{n:s.review_count})}</span>` : `<span class="muted">${t('mk.noReviews')}</span>`}</div>
      <div class="row wrap" style="gap:6px;margin-top:10px">${specCats(s).map(c => `<span class="pill white">${ic(SPEC_CATS[c])} ${catLabel(c)}</span>`).join('')}</div></div></div>
  ${mine ? '' : `<div class="actions"><button class="btn primary big" onclick="openBooking('${s.id}')">${ic('calendar')} ${t('mk.book')}</button></div>`}
  <div class="grid g2">
    <div class="grid">
      <div class="card"><h2>${t('mk.about')}</h2>${s.about ? `<p style="margin:0 0 12px;white-space:pre-line">${esc(s.about)}</p>` : ''}
        <dl class="kv">${(s.districts || []).length ? `<dt>${t('mk.districts')}</dt><dd>${s.districts.map(d => esc(distName(d))).join(', ')}</dd>` : ''}<dt>${t('mk.sinceLabel')}</dt><dd>${fmtLong(s.created_at.slice(0,10))}</dd></dl></div>
      <div class="card"><h2>${t('mk.services')}</h2><div class="list">${(s.services || []).map(x => `<div class="li"><div class="ic">${ic(SPEC_CATS[x.category])}</div><div class="grow"><div class="t">${esc(x.name)}</div><div class="muted sm">${t('cat.'+x.category)}${x.duration ? ` · ⏱ ${fmtDuration(x.duration)}` : ''}</div></div>
        <div style="text-align:right"><b class="price">${x.price != null ? mkPrice(x.price) : t('place.priceOnRequest')}</b>${mine ? '' : `<div><button class="btn sm" style="margin-top:6px" onclick="openBooking('${s.id}','${x.id}')">${t('mk.choose')}</button></div>`}</div></div>`).join('') || `<p class="muted sm">${t('mk.noServices')}</p>`}</div></div>
    </div>
    <div class="card"><h2>${t('mk.reviewsTitle')}</h2>
      ${s.review_count ? `<div class="ratebox"><div class="big">${rate1(s.rating)}</div><div class="grow">${dist.map(([n,c]) => `<div class="rbar"><span>${n}★</span><div class="track"><span style="width:${c/mx*100}%"></span></div><span class="muted">${c}</span></div>`).join('')}</div></div>` : ''}
      <div class="list">${s.reviews.map(r => reviewRow(r, mine)).join('') || `<p class="muted">${t('mk.noReviewsYet')}</p>`}</div></div>
  </div>`;
}
function reviewRow(r, canReply){
  return `<div class="li review"><div class="grow">
    <div class="row wrap" style="gap:8px"><b>${esc(r.client_name || '')}</b>${stars(r.rating)}<span class="muted sm">${fmtLong(r.created_at.slice(0,10))}</span></div>
    ${r.text ? `<p style="margin:6px 0 0">${esc(r.text)}</p>` : ''}
    ${r.reply ? `<div class="reply"><b>${t('mk.reply')}</b><p style="margin:4px 0 0">${esc(r.reply)}</p></div>` : canReply ? `<button class="btn sm ghost" style="margin-top:6px" onclick="openReply('${r.id}')">${t('mk.replyBtn')}</button>` : ''}
  </div></div>`;
}

/* ---------------- account ---------------- */
function openAuth(mode = 'signin', after, role = 'owner'){
  if(after) mkAfterAuth = after;
  const up = mode === 'signup';
  openForm({ title: t(up ? 'mk.signupTitle' : 'mk.signinTitle'), data:{role}, submitLabel: t(up ? 'mk.signupBtn' : 'mk.signinBtn'),
    intro: `<p class="muted" style="margin:-8px 0 16px">${t(up ? 'mk.signupIntro' : 'mk.signinIntro')}</p>${LIVE ? '' : `<div class="demo-note sm">${ic('flask')} ${t('mk.demoAuth')}</div>`}`,
    fields: up ? [{k:'name',l:t('mk.yourName'),req:1,ac:'name'}, {k:'email',l:t('mk.email'),type:'email',req:1,ac:'email'}, {k:'password',l:t('mk.password'),type:'password',req:1,minlength:6,ac:'new-password'},
                  {k:'phone',l:t('mk.phone'),type:'tel',ph:'+374 …',ac:'tel'}]
              : [{k:'email',l:t('mk.email'),type:'email',req:1,ac:'email'}, {k:'password',l:t('mk.password'),type:'password',req:1,ac:'current-password'}],
    footer: `${up ? `<p class="muted sm" style="margin:0 0 10px">${t('legal.agree')}</p>` : `<button type="button" class="linkbtn" onclick="openForgot(document.querySelector('#frm [name=email]').value)">${t('mk.forgot')}</button><br>`}<button type="button" class="linkbtn" onclick="openAuth('${up ? 'signin' : 'signup'}')">${t(up ? 'mk.haveAccount' : 'mk.noAccount')}</button>`,
    onSubmit: async d => {
      try {
        const r = up ? await API.signUp(d) : await API.signIn(d);
        if(r?.confirm){ toast(t('mk.checkEmail')); return true; }
        M.me = r; mkReset(); pushSetup(); syncPull();
        if(!S.settings.ownerName && r.name && r.role !== 'company'){ S.settings.ownerName = r.name.split(' ')[0]; save(); }
        toast(t(up ? 'mk.welcome' : 'mk.signedIn', {name: displayName(r)}));
        const cb = mkAfterAuth; mkAfterAuth = null;
        setTimeout(() => { if(cb) cb(); }, 0);
        return true;
      } catch(e){
        if(e?.message === 'notConfirmed' && API.resendConfirm && await ask({text:t('mk.resendAsk', {email: d.email}), ok:t('mk.resendOk')})){
          try { await API.resendConfirm(d.email); toast(t('mk.resent')); } catch(e2){ toast(errText(e2)); }
          return false;
        }
        toast(errText(e)); return false;
      }
    }});
}
// "Forgot password?": an email with a link back to Pawly (demo mode: set the new password at once).
function openForgot(email = ''){
  openForm({ title: t('mk.resetTitle'), submitLabel: t('mk.resetSend'), data: {email},
    intro: `<p class="muted" style="margin:-8px 0 16px">${t('mk.resetIntro')}</p>`,
    fields: [{k:'email', l:t('mk.email'), type:'email', req:1, ac:'email'}],
    footer: `<button type="button" class="linkbtn" onclick="openAuth('signin')">${t('mk.backToSignin')}</button>`,
    onSubmit: async d => {
      try { const r = await API.requestReset(d.email);
        if(r?.demo){ setTimeout(() => openNewPassword(r.email), 0); return true; }
        toast(t('mk.resetSent')); return true;
      } catch(e){ toast(errText(e)); return false; }
    }});
}
// New password: after the reset link, from the ⋯ menu, or (demo) right after "Forgot password?".
function openNewPassword(demoEmail){
  openForm({ title: t('mk.newPwTitle'), submitLabel: t('common.save'),
    intro: `<p class="muted" style="margin:-8px 0 16px">${t(demoEmail ? 'mk.demoReset' : 'mk.newPwIntro')}</p>`,
    fields: [{k:'pw', l:t('mk.newPw'), type:'password', req:1, minlength:6, ac:'new-password'}, {k:'pw2', l:t('mk.newPw2'), type:'password', req:1, minlength:6, ac:'new-password'}],
    onSubmit: async d => {
      if(d.pw !== d.pw2){ toast(t('mk.pwMismatch')); return false; }
      try { if(demoEmail) await API.resetDemo(demoEmail, d.pw); else await API.updatePassword(d.pw);
        toast(t('mk.pwChanged')); if(demoEmail) setTimeout(() => openAuth('signin'), 0); return true;
      } catch(e){ toast(errText(e)); return false; }
    }});
}
// Signing out: last changes go to the account first, then this phone forgets the account's data
// (pets, name, photos, bookings, cart), so the next person who signs in here never sees it.
async function signOut(){
  if(LIVE && M.me){
    if(!await syncFlush() && !await ask({text:t('sync.unsaved'), ok:t('sync.leaveOk'), cancel:t('sync.stay'), danger:true})) return;
    await pushLeave();
  }
  await API.signOut(); M.me = null; mkReset(); shReset();
  if(LIVE) await syncForget();
  pushSetup(); toast(t('mk.signedOut')); go('profile');
}
function accountCard(){
  if(M.me === undefined) return `<div class="card" style="margin-bottom:16px">${t('mk.loading')}</div>`;
  if(!M.me) return `<div class="card tone-lav" style="margin-bottom:16px"><h2>${t('mk.accountTitle')}</h2><p style="margin:0 0 14px">${t('mk.loginPrompt')}</p>
    <div class="row wrap"><button class="btn primary" onclick="openAuth('signup')">${t('mk.signup')}</button><button class="btn" onclick="openAuth('signin')">${t('mk.signin')}</button></div></div>`;
  const me = M.me, role = me.role, main = ['schedule','profile.bookings'];   // master/company dashboards are hidden for now
  return `<div class="card" style="margin-bottom:16px"><div class="row" style="gap:14px">${specAvatar(me,'lg')}<div class="grow"><b style="font-size:18px">${esc(me.name)}</b>
      <div class="muted sm">${esc(me.email || '')}</div><span class="pill role-${role}" style="margin-top:6px">${t('mk.roleShort.' + role)}</span></div></div>
    <div class="row wrap" style="margin-top:14px"><button class="btn primary" onclick="go('${main[0]}')">${t(main[1])}</button><button class="btn ghost" onclick="signOut()">${t('mk.signout')}</button></div></div>`;
}

/* ---------------- booking ---------------- */
/* ---------- working hours ---------- */
const isoDow = d => ((new Date(d + 'T12:00').getDay() + 6) % 7) + 1;   // 1 = Monday … 7 = Sunday
const hm = m => `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = v => { const [h, m] = v.split(':').map(Number); return h * 60 + m; };
// closed that day: not a working day, or a day off / holiday the clinic marked (supabase/days_off.sql)
const dayOff = (h, date) => !h.days.includes(isoDow(date)) || (h.days_off || []).some(x => date >= x.from && date <= x.to);
const inBreak = (h, v) => !!(h.break_from && v >= h.break_from && v < h.break_to);
function freeSlots(h, date, busy){
  if(dayOff(h, date)) return [];
  const out = [], now = new Date(), nowHM = hm(now.getHours() * 60 + now.getMinutes());
  for(let m = mins(h.open_from); m < mins(h.open_to); m += h.slot_minutes){
    const v = hm(m);
    if(date === todayISO() && v <= nowHM) continue;
    if(inBreak(h, v)) continue;
    if((busy[v] || 0) >= h.capacity) continue;
    out.push(v);
  }
  return out;
}
// with staff (supabase/staff.sql): a time is free when someone who does the service (or the chosen one) is free,
// the same rule as the database. A booking made before staff were added takes one person.
const staffWorks = (x, date) => (!x.days || x.days.includes(isoDow(date))) && !(x.days_off || []).some(p => date >= p.from && date <= p.to);
function staffFree(h, date, staff, rows, svc, who){
  if(h && dayOff(h, date)) return [];
  const working = staff.filter(x => staffWorks(x, date)), now = new Date(), nowHM = hm(now.getHours() * 60 + now.getMinutes()), out = [];
  const [a, b, step] = h ? [mins(h.open_from), mins(h.open_to), h.slot_minutes] : [7 * 60, 21 * 60 + 1, 30];
  for(let m = a; m < b; m += step){
    const v = hm(m);
    if(date === todayISO() && v <= nowHM) continue;
    if(h && inBreak(h, v)) continue;
    const at = rows.filter(r => r.slot === v), taken = new Set(at.map(r => r.staff_id)), loose = at.filter(r => !r.staff_id).length;
    if(working.filter(x => !taken.has(x.id)).length - loose <= 0) continue;
    if(!working.some(x => !taken.has(x.id) && (!x.service_ids?.length || x.service_ids.includes(svc)) && (!who || x.id === who))) continue;
    out.push(v);
  }
  return out;
}
function staffTimeOpts(h, date, staff, rows, svc, who){
  const free = staffFree(h, date, staff, rows, svc, who);
  if(free.length) return Object.fromEntries(free.map(v => [v, fmtTime(v)]));
  const st = who && staff.find(x => x.id === who);
  return {'': t(h && dayOff(h, date) ? 'mk.closedDay' : st && !staffWorks(st, date) ? 'mk.staffOff' : 'mk.noFreeTime')};
}
// options for the time select: free slots, or one empty option saying why there are none
function timeOpts(h, date, busy){
  if(!h) return Object.fromEntries(Array.from({length:29}, (_,i) => { const v = hm(7*60 + i*30); return [v, fmtTime(v)]; }));
  const free = freeSlots(h, date, busy);
  if(free.length) return Object.fromEntries(free.map(v => [v, fmtTime(v)]));
  return {'': t(dayOff(h, date) ? 'mk.closedDay' : 'mk.noFreeTime')};
}
function hoursText(h){
  const names = [1,2,3,4,5,6,7].map(d => fmtDate(new Date(2024, 0, d), {weekday:'short'}));   // 1 Jan 2024 = Monday
  const days = h.days.length === 7 ? t('mk.everyDay') : h.days.slice().sort().map(d => names[d - 1]).join(', ');
  return `${days} · ${fmtTime(h.open_from)}–${fmtTime(h.open_to)}${h.break_from ? ` · ${t('mk.break')} ${fmtTime(h.break_from)}–${fmtTime(h.break_to)}` : ''}`;
}
// the nearest holiday / day off in the next 30 days, e.g. «Не принимает: 31 дек. – 2 янв.»
function offText(h){
  const end = addDays(todayISO(), 30), x = (h.days_off || []).filter(p => p.to >= todayISO() && p.from <= end).sort((a, b) => a.from.localeCompare(b.from))[0];
  if(!x) return '';
  const d = v => fmt(v, {day:'numeric', month:'short'});
  return t('mk.closedFor', {when: x.from === x.to ? d(x.from) : `${d(x.from)} – ${d(x.to)}`}) + (x.note ? ` (${x.note})` : '');
}
async function openBooking(specId, svcId, prov){
  if(!M.me) return openAuth('signup', () => openBooking(specId, svcId, prov));
  if(clientOnly()) return;
  if(specId === M.me.id) return toast(t('mk.errSelf'));
  let s = prov || M.spec[specId];
  if(!s || s.error || s.missing) s = (Array.isArray(M.specs) && M.specs.find(x => x.id === specId)) || await API.getSpecialist(specId).catch(() => null);
  if(!s?.services?.length) return toast(t('mk.noServices'));
  const pets = S.pets.length ? Object.fromEntries(S.pets.map(p => [p.id, p.name])) : null;
  // free times: inside the provider's working hours (if set) and not already taken
  const [hours, staff] = await Promise.all([API.workHours(s.id).catch(() => null), API.staff(s.id).catch(() => [])]);
  const svc0 = svcId || s.services[0].id;
  // with staff the free time depends on the service and the chosen specialist
  const optsFor = async (date, svc, who) => staff.length ? staffTimeOpts(hours, date, staff, await API.staffBusy(s.id, date).catch(() => []), svc, who)
    : timeOpts(hours, date, hours ? await API.busySlots(s.id, date).catch(() => ({})) : {});
  const staffOpts = svc => ({'': t('mk.anyStaff'), ...Object.fromEntries(staff.filter(x => !x.service_ids?.length || x.service_ids.includes(svc)).map(x => [x.id, x.title ? `${x.name} · ${x.title}` : x.name]))});
  let day = addDays(todayISO(), 1);
  if(hours || staff.length) for(let i = 0; i < 21; i++){ const d = addDays(todayISO(), i); if(Object.keys(await optsFor(d, svc0, '')).some(Boolean)){ day = d; break; } }
  const times = await optsFor(day, svc0, '');
  openForm({ title: t('mk.bookTitle', {name: esc(prov ? s.name : shortName(s.name))}), submitLabel: t('mk.sendRequest'),
    data: {service: svc0, date: day, time: hours || staff.length ? Object.keys(times)[0] : '10:00', pet: S.pets[0]?.id || '', staff: ''},
    fields: [{k:'service', l:t('mk.service'), type:'select', opts: Object.fromEntries(s.services.map(x => [x.id, `${x.name} — ${x.price != null ? mkPrice(x.price) : t('place.priceOnRequest')}`]))},
      ...(staff.length ? [{k:'staff', l:t('mk.staff'), type:'select', opts:staffOpts(svc0)}] : []),
      pets ? {k:'pet', l:t('form.pet'), type:'select', opts:pets} : {k:'petName', l:t('mk.petName'), req:1},
      [{k:'date', l:t('form.date'), type:'date', req:1}, {k:'time', l:t('mk.time'), type:'select', opts:times, req:1}],
      {k:'comment', l:t('mk.comment'), type:'textarea', ph:t('mk.commentPh')}],
    intro: `<p class="muted" style="margin:-8px 0 16px">${t('mk.bookIntro')}</p>${hours ? `<p class="sm" style="margin:-8px 0 16px">${ic('clock')} ${esc(hoursText(hours))}${offText(hours) ? `<br>${ic('sun')} ${esc(offText(hours))}` : ''}</p>` : ''}`,
    after: f => {
      f.date.min = todayISO(); f.date.max = addDays(todayISO(), 90);
      const fill = (el, opts, keep) => { const cur = el.value; el.innerHTML = Object.entries(opts).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); if(keep && cur in opts) el.value = cur; };
      const upd = async () => fill(f.time, await optsFor(f.date.value, f.service.value, f.staff?.value || ''), true);
      if(hours || staff.length) f.date.onchange = upd;
      if(staff.length){ f.staff.onchange = upd; f.service.onchange = () => { fill(f.staff, staffOpts(f.service.value), true); upd(); }; }
    },
    onSubmit: async d => {
      const p = pet(d.pet);
      const ok = await mkRun(() => API.createBooking({specialist_id: s.id, service_id: d.service, pet_name: p ? p.name : d.petName, pet_species: p ? p.species : '', pet_info: petInfo(p), date: d.date, time: d.time, comment: d.comment, staff_id: d.staff || null}), t('mk.requestSent'));
      if(ok){ setTimeout(() => go('schedule'), 0); if(!LIVE) setTimeout(() => { M.my = null; if(view === 'schedule') render(); }, 4600); }
      return ok;
    }});
}
// What the clinic sees about the pet with a booking (only what the owner filled in).
function petInfo(p){
  if(!p) return {};
  const w = latestWeight(p.id), i = {breed:p.breed, sex:p.sex, birthday:p.birthday, weight: w ? Math.round((S.settings.unit === 'lb' ? w.value * 0.4536 : w.value) * 10) / 10 : null, microchip:p.microchip, food:p.food, notes:p.notes};
  return Object.fromEntries(Object.entries(i).filter(([,v]) => v != null && v !== '').map(([k,v]) => [k, typeof v === 'string' ? v.slice(0, 300) : v]));
}
async function setStatus(id, status){
  if(status === 'cancelled' && !await ask({text:t('mk.cancelConfirm'), ok:t('mk.cancelOk'), cancel:t('ask.keep'), danger:true})) return;
  await mkRun(() => API.setBookingStatus(id, status), t('st.' + status));
}
function openReview(bookingId){
  openForm({ title: t('mk.reviewTitle'), submitLabel: t('mk.sendReview'), data: {rating:'5'},
    fields: [{k:'rating', l:t('mk.yourRating'), type:'stars'}, {k:'text', l:t('mk.reviewText'), type:'textarea', ph:t('mk.reviewPh')}],
    onSubmit: d => mkRun(() => API.addReview({booking_id: bookingId, rating: +d.rating || 5, text: d.text}), t('mk.thanks')) });
}
function openReply(reviewId){
  openForm({ title: t('mk.replyTitle'), submitLabel: t('mk.replyBtn'), fields: [{k:'text', l:t('mk.reply'), type:'textarea', req:1}],
    onSubmit: d => mkRun(() => API.replyReview(reviewId, d.text), t('common.saved')) });
}
function bookingRow(b, asMaster){
  const when = `${fmt(b.date, {weekday:'short', day:'numeric', month:'short'})}${b.time ? ', ' + fmtTime(b.time) : ''}`;
  const tel = b.other_phone ? `<a class="btn sm" href="tel:${esc(b.other_phone.replace(/[^\d+]/g,''))}">${ic('phone')} ${t('mk.call')}</a>` : '';
  const acts = [];
  if(asMaster){
    if(b.status === 'requested') acts.push(`<button class="btn sm primary" onclick="setStatus('${b.id}','accepted')">${t('mk.accept')}</button>`, `<button class="btn sm danger" onclick="setStatus('${b.id}','declined')">${t('mk.decline')}</button>`);
    if(b.status === 'accepted') acts.push(`<button class="btn sm primary" onclick="setStatus('${b.id}','completed')">${t('mk.complete')}</button>`, tel, `<button class="btn sm ghost" onclick="setStatus('${b.id}','cancelled')">${t('mk.cancel')}</button>`);
  } else {
    if(b.status === 'accepted'){ if(selfCloseOk(b)) acts.push(`<button class="btn sm primary" onclick="setStatus('${b.id}','completed')">${t('mk.complete')}</button>`); acts.push(tel); }
    if(ACTIVE.includes(b.status)) acts.push(`<button class="btn sm ghost" onclick="setStatus('${b.id}','cancelled')">${t('mk.cancel')}</button>`);
    if(b.status === 'completed' && !b.review) acts.push(`<button class="btn sm primary" onclick="openReview('${b.id}')">${t('mk.leaveReview')}</button>`);
  }
  return `<div class="li booking"><div ${asMaster || b.other_role === 'company' ? '' : `onclick="go('master','${b.other_id}')" style="cursor:pointer"`}>${specAvatar({name:b.other_name, avatar:b.other_avatar})}</div><div class="grow">
    <div class="row wrap" style="gap:8px"><b>${esc(b.service_name)}</b>${statusPill(b.status)}</div>
    <div class="muted sm">${asMaster ? t('mk.client') + ': ' : ''}${esc(b.other_name)}${b.staff_name ? ` (${esc(b.staff_name)})` : ''} · ${when}${b.pet_name ? ` · ${speciesIcon(b.pet_species)} ${esc(b.pet_name)}` : ''}${b.price != null ? ' · ' + mkPrice(b.price) : ''}</div>
    ${b.prev_date && ACTIVE.includes(b.status) ? `<div class="sm" style="margin-top:4px;color:var(--warn)">↻ ${t('mk.moved', {when: `${fmt(b.prev_date, {day:'numeric', month:'short'})}${b.prev_time ? ', ' + fmtTime(b.prev_time) : ''}`})}</div>` : ''}
    ${b.partner_note && !asMaster ? `<div class="sm" style="margin-top:4px">${ic('stetho')} ${esc(b.partner_note)}</div>` : ''}
    ${b.comment ? `<div class="sm" style="margin-top:4px">${ic('chat')} ${esc(b.comment)}</div>` : ''}
    ${b.review ? `<div class="sm" style="margin-top:6px">${t('mk.yourReview')}: ${stars(b.review.rating)}</div>` : ''}
    ${acts.filter(Boolean).length ? `<div class="row wrap" style="gap:6px;margin-top:10px">${acts.join('')}</div>` : ''}</div></div>`;
}
// Shown at the top of "Записи"
function bookingsBlock(){
  if(!M.me) return `<div class="card tone-cream cta" style="margin-bottom:16px"><div class="grow">${t('mk.bookingsLogin')}</div><button class="btn primary" onclick="go('services')">${t('mk.findMaster')}</button></div>`;
  const my = mkNeed('my', () => API.myBookings());
  // (master/company dashboards are hidden for now)
  const inc = [];
  const newReq = Array.isArray(inc) ? inc.filter(b => b.status === 'requested').length : 0;
  const hint = newReq ? `<button class="card cta tone-red" style="width:100%;margin-bottom:16px;border:0;cursor:pointer;text-align:left" onclick="go('cabinet')"><div class="grow"><b>${t('mk.incomingHint',{n:newReq})}</b></div>${icon('chevR')}</button>` : '';
  if(!my) return hint + loadingCard();
  if(my.error) return hint + errorCard();
  const active = my.filter(b => ACTIVE.includes(b.status) || (b.status === 'completed' && !b.review)), past = my.filter(b => !active.includes(b)).slice(0, 8);
  return `${hint}<div class="card" style="margin-bottom:16px"><div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">${t('mk.myBookings')}</h2><button class="btn sm" onclick="go('services')">${t('mk.findMaster')}</button></div>
    <div class="list">${active.map(b => bookingRow(b, false)).join('') || `<p class="muted" style="margin:6px 0">${t('mk.noBookings')}</p>`}</div>
    ${past.length ? `<details class="past"><summary>${t('mk.history')} (${past.length})</summary><div class="list">${past.map(b => bookingRow(b, false)).join('')}</div></details>` : ''}</div>`;
}

/* ---------------- master cabinet ---------------- */
function vCabinet(home = false){
  const back = home ? '' : backBtn(t('profile.back'), 'profile');
  if(M.me === undefined) return back + loadingCard();
  if(!M.me) return back + accountCard();
  if(M.me.role === 'company') return back + `<div class="card cta tone-lav"><div class="grow">${t('mk.companyNotMaster')}</div><button class="btn primary" onclick="go('seller')">${t('co.cabinet')}</button></div>`;
  if(M.me.role !== 'specialist') return back + `<div class="card cta tone-cream"><div class="grow">${t('mk.becomeCta')}</div><button class="btn primary" onclick="openMasterApplication()">${t('mk.becomeBtn')}</button></div>`;
  const me = M.me, s = mkNeed('spec', () => API.getSpecialist(me.id), me.id), inc = mkNeed('inc', () => API.incomingBookings());
  if(!s || !inc) return back + loadingCard();
  if(s.error || s.missing || inc.error) return back + errorCard();
  const req = inc.filter(b => b.status === 'requested'), up = inc.filter(b => b.status === 'accepted'), hist = inc.filter(b => !ACTIVE.includes(b.status)).slice(0, 10);
  const done = inc.filter(b => b.status === 'completed').length;
  return `${back}${demoNote()}${dashHead(t('mk.cabinet'), t('mk.cabSub'))}
  <div class="card" style="margin-bottom:16px"><div class="row" style="gap:14px">${specAvatar(me,'lg')}<div class="grow"><b style="font-size:18px">${esc(shortName(me.name))}</b> ${me.verified ? verifiedBadge() : ''}<div class="sm">${ratingLine(s)}</div></div></div>
    <label class="switch"><input type="checkbox" ${me.is_listed ? 'checked' : ''} onchange="toggleListed(this)"><span class="knob"></span><span class="grow"><b>${t('mk.listed')}</b><span class="muted sm" style="display:block">${t(me.is_listed ? 'mk.listedOn' : 'mk.listedHint')}</span></span></label>
    <div class="row wrap" style="margin-top:12px"><button class="btn" onclick="editMasterProfile()">${icon('pencil',18)} ${t('mk.editProfile')}</button><button class="btn ghost" onclick="go('master','${me.id}')">${t('mk.viewAsClient')}</button></div></div>
  <div class="grid g4" style="margin-bottom:16px">${stat(s.review_count ? '★ ' + rate1(s.rating) : '—', t('mk.statRating'))}${stat(s.review_count, t('mk.statReviews'))}${stat(done, t('mk.statDone'))}</div>
  <div class="grid g2">
    <div class="grid">
      <div class="card ${req.length ? 'tone-red' : ''}"><h2>${t('mk.reqNew')} ${req.length ? `<span class="badge">${req.length}</span>` : ''}</h2><div class="list">${req.map(b => bookingRow(b, true)).join('') || `<p class="muted" style="margin:0">${t('mk.noRequests')}</p>`}</div></div>
      <div class="card"><h2>${t('mk.reqUpcoming')}</h2><div class="list">${up.map(b => bookingRow(b, true)).join('') || `<p class="muted" style="margin:0">${t('mk.noRequests')}</p>`}</div>
        ${hist.length ? `<details class="past"><summary>${t('mk.history')} (${hist.length})</summary><div class="list">${hist.map(b => bookingRow(b, true)).join('')}</div></details>` : ''}</div>
    </div>
    <div class="grid">
      <div class="card"><div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">${t('mk.services')}</h2><button class="btn sm primary" onclick="editService()">${t('mk.addService')}</button></div>
        <div class="list">${s.services.map(x => `<div class="li click" onclick="editService('${x.id}')"><div class="ic">${ic(SPEC_CATS[x.category])}</div><div class="grow"><div class="t">${esc(x.name)}</div><div class="muted sm">${t('cat.'+x.category)}${x.duration ? ' · ' + fmtDuration(x.duration) : ''}</div></div><b class="price">${x.price != null ? mkPrice(x.price) : '—'}</b></div>`).join('')
          || `<p class="muted" style="margin:0">${t('mk.noServicesYet')}</p>`}</div></div>
      <div class="card"><h2>${t('mk.myReviews')}</h2><div class="list">${s.reviews.map(r => reviewRow(r, true)).join('') || `<p class="muted" style="margin:0">${t('mk.noReviewsYet')}</p>`}</div></div>
    </div>
  </div>`;
}
async function toggleListed(cb){
  const s = M.spec[M.me.id];
  if(cb.checked && !(s?.services?.length)){ cb.checked = false; return toast(t('mk.needService')); }
  try { M.me = await API.updateMe({is_listed: cb.checked}); mkReset(); toast(t(cb.checked ? 'mk.nowListed' : 'mk.nowHidden')); render(); } catch(e){ toast(errText(e)); render(); }
}
function editMasterProfile(){
  const me = M.me;
  openForm({ title: t('mk.profileTitle'), submitLabel: t('common.save'), data: {photo: isImg(me.avatar) ? me.avatar : '', name: me.name, about: me.about, phone: me.phone, districts: me.districts || []},
    fields: [{k:'photo', l:t('form.photo'), type:'photo', icon:ic('person')}, {k:'name', l:t('mk.yourName'), req:1}, {k:'about', l:t('mk.about'), type:'textarea', ph:t('mk.aboutPh')},
      {k:'phone', l:t('mk.phoneHidden'), type:'tel', ph:'+374 …'}, {k:'districts', l:t('mk.districtsPick'), type:'checks', opts:DISTRICTS, labels:distLabels()}],
    after: f => wirePhoto(f, ic('person'), 320),
    onSubmit: async d => { try { M.me = await API.updateMe({avatar: d.photo || null, name: d.name, about: d.about, phone: d.phone, districts: d.districts}); mkReset(); toast(t('common.saved')); return true; } catch(e){ toast(errText(e)); return false; } } });
}
function editService(id){
  const company = M.me.role === 'company', s = company ? M.myShop : M.spec[M.me.id], x = id ? s.services.find(y => y.id === id) : null;
  openForm({ title: t(x ? 'mk.serviceEdit' : 'mk.serviceNew'), submitLabel: t('common.save'), data: x ? {...x, price: x.price ?? '', duration: String(x.duration || 60)} : {category:'walking', duration:'60'},
    fields: [{k:'category', l:t('mk.category'), type:'select', opts:Object.fromEntries(Object.keys(SPEC_CATS).map(k => [k, catLabel(k)]))},
      {k:'name', l:t('mk.serviceName'), req:1, ph:t('mk.serviceNamePh')},
      [{k:'price', l:t('mk.price'), type:'number'}, {k:'duration', l:t('mk.duration'), type:'select', opts:Object.fromEntries(DURATIONS.map(m => [String(m), fmtDuration(m)]))}]],
    onDelete: x ? () => mkRun(() => API.deleteService(x.id), t('common.saved')).then(() => { if(company) shReset(); render(); }) : null,
    onSubmit: async d => {
      const first = !s.services.length && !(s.products || []).length;
      const ok = await mkRun(() => API.saveService({id: x?.id, category: d.category, name: d.name, price: d.price == null ? null : Math.round(d.price), duration: +d.duration}), t('common.saved'));
      if(ok && company){ shReset(); if(first && !s.is_listed){ try { await API.saveShop({is_listed:true}); shReset(); toast(t('co.nowListed')); } catch(e){} } render(); }
      else if(ok && first && !M.me.is_listed){ try { M.me = await API.updateMe({is_listed:true}); mkReset(); toast(t('mk.nowListed')); render(); } catch(e){} }
      return ok;
    }});
}
