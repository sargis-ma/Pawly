/* ---------- constants (labels live in i18n.js) ---------- */
const KEY = 'pawly-v1';
const SPECIES = {dog:'🐕',cat:'🐈',bird:'🦜',rabbit:'🐇',fish:'🐠',reptile:'🦎',rodent:'🐹',other:'🐾'};
const TASK = {feed:'🍽️',walk:'🦮',meds:'💊',groom:'🧼',play:'🎾',other:'✅'};
const HEALTH = {vaccine:'💉',vet:'🩺',medication:'💊',weight:'⚖️',symptom:'📝'};
const EXP = ['food','vet','grooming','supplies','insurance','other'];
const REPEAT = ['none','weekly','monthly','yearly'];
const optsOf = (keys, prefix, icons) => Object.fromEntries(keys.map(k => [k, `${icons?.[k] ? icons[k]+' ' : ''}${t(prefix+k)}`]));

/* ---------- date & number helpers (formatted for the current language) ---------- */
const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset()*60000); return z.toISOString().slice(0,10); };
const todayISO = () => iso(new Date());
const addDays = (s,n) => { const d = new Date(s+'T00:00'); d.setDate(d.getDate()+n); return iso(d); };
const addMonths = (s,n) => { const d = new Date(s+'T00:00'); d.setMonth(d.getMonth()+n); return iso(d); };
const diffDays = (a,b) => Math.round((new Date(b+'T00:00') - new Date(a+'T00:00'))/864e5);
const cap = s => s ? s[0].toUpperCase()+s.slice(1) : '';
const num = (n, o) => Number(n).toLocaleString(locale(), o);
const fmt = (s,opt={month:'short',day:'numeric'}) => s ? new Date(s+'T00:00').toLocaleDateString(locale(),opt) : '';
const fmtLong = s => fmt(s,{month:'short',day:'numeric',year:'numeric'});
const fmtTime = tm => { if(!tm) return ''; const [h,m] = tm.split(':'); const d = new Date(); d.setHours(+h,+m); return d.toLocaleTimeString(locale(),{hour:'numeric',minute:'2-digit'}); };
const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
const DAY_INDEX = {sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};
const dayName = (key, style='long') => { const s = new Date(2024,0,7+DAY_INDEX[key]).toLocaleDateString(locale(),{weekday:style}); return style==='long' ? cap(s) : s; };
function rel(s){ const n = diffDays(todayISO(), s); if(n===0) return t('rel.today'); if(n===1) return t('rel.tomorrow'); if(n===-1) return t('rel.yesterday'); if(n<0) return t('rel.overdue',{n:-n}); if(n<7) return t('rel.inDays',{n}); return fmt(s); }
function age(b){ if(!b) return ''; const d = new Date(b+'T00:00'), n = new Date(); let m = (n.getFullYear()-d.getFullYear())*12 + n.getMonth()-d.getMonth(); if(n.getDate()<d.getDate()) m--;
  if(m<1) return t('age.underMonth'); if(m<12) return t('age.months',{n:m}); const y = Math.floor(m/12); return [t('age.years',{n:y}), m%12 ? t('age.months',{n:m%12}) : ''].filter(Boolean).join(' '); }

/* ---------- misc helpers ---------- */
const uid = () => Math.random().toString(36).slice(2,10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pet = id => S.pets.find(p => p.id === id);
const petName = id => pet(id)?.name || t('common.allPets');
const petIcon = id => SPECIES[pet(id)?.species] || '🐾';
const unit = () => t('unit.'+S.settings.unit);
const withCur = (v, sym) => LANG==='en' ? `${sym}${v}` : `${v} ${sym}`;
const money = n => withCur(num(Math.round(n*100)/100,{minimumFractionDigits: n%1 ? 2 : 0, maximumFractionDigits:2}), S.settings.currency);
const byTime = (a,b) => (a.time||'99').localeCompare(b.time||'99');
const byDateDesc = (a,b) => b.date.localeCompare(a.date);
function toast(msg){ const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._h); el._h = setTimeout(()=>el.classList.remove('show'), 1800); }

/* ---------- state ---------- */
let S, view = 'today', petSel = null, petTab = 'overview', hf = {kind:'all'}, expMonth = todayISO().slice(0,7);
function load(){
  try { const r = localStorage.getItem(KEY); if(r){ S = JSON.parse(r); S.settings ||= {unit:'kg',currency:'֏'}; setLang(S.settings.lang || DEFAULT_LANG); return; } } catch(e){}
  setLang(DEFAULT_LANG); S = seed(); save();
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
function setLanguage(l){ S.settings.lang = l; setLang(l); save(); render(); }

function seed(){
  const td = todayISO(), d = n => addDays(td,n), L = 'luna', M = 'milo';
  const s = {
    settings:{unit:'kg',currency:'֏',lang:LANG},
    pets:[
      {id:L,name:t('seed.luna'),species:'dog',breed:t('seed.golden'),sex:'Female',birthday:d(-1500),food:t('seed.lunaFood'),vetName:t('seed.vet'),vetPhone:'+374 10 000 100',microchip:'985 112 004 553 210',insurance:t('seed.insurance'),notes:t('seed.lunaNotes')},
      {id:M,name:t('seed.milo'),species:'cat',breed:t('seed.tabby'),sex:'Male',birthday:d(-850),food:t('seed.miloFood'),vetName:t('seed.vet'),vetPhone:'+374 10 000 100',microchip:'',insurance:'',notes:t('seed.miloNotes')}
    ],
    tasks:[
      {id:'t1',petId:L,title:t('seed.breakfast'),type:'feed',time:'07:30'},
      {id:'t2',petId:L,title:t('seed.joint'),type:'meds',time:'07:30'},
      {id:'t3',petId:L,title:t('seed.morningWalk'),type:'walk',time:'08:00'},
      {id:'t4',petId:L,title:t('seed.dinner'),type:'feed',time:'18:00'},
      {id:'t5',petId:L,title:t('seed.eveningWalk'),type:'walk',time:'19:30'},
      {id:'t6',petId:M,title:t('seed.wetBreakfast'),type:'feed',time:'07:00'},
      {id:'t7',petId:M,title:t('seed.water'),type:'other',time:'07:00'},
      {id:'t8',petId:M,title:t('seed.play'),type:'play',time:'17:00'},
      {id:'t9',petId:M,title:t('seed.dinner'),type:'feed',time:'18:30'},
      {id:'t10',petId:M,title:t('seed.litter'),type:'groom',time:'20:00'}
    ],
    done:{},
    health:[
      {id:uid(),petId:L,kind:'vaccine',title:t('seed.rabies'),date:d(-300),nextDue:d(65),notes:t('seed.rabiesNote')},
      {id:uid(),petId:L,kind:'vaccine',title:'DHPP',date:d(-20),nextDue:d(345),notes:''},
      {id:uid(),petId:L,kind:'vet',title:t('seed.checkup'),date:d(-20),notes:t('seed.checkupNote')},
      {id:uid(),petId:L,kind:'medication',title:t('seed.heartworm'),date:d(-27),nextDue:d(3),notes:t('seed.heartwormNote')},
      ...[[-180,28.1],[-120,28.6],[-60,29.2],[-20,29.0]].map(([o,v]) => ({id:uid(),petId:L,kind:'weight',title:t('health.weighIn'),date:d(o),value:v})),
      {id:uid(),petId:M,kind:'vaccine',title:'FVRCP',date:d(-370),nextDue:d(-5),notes:t('seed.fvrcpNote')},
      {id:uid(),petId:M,kind:'medication',title:t('seed.flea'),date:d(-25),nextDue:d(5),notes:t('seed.fleaNote')},
      {id:uid(),petId:M,kind:'symptom',title:t('seed.sneezing'),date:d(-9),notes:t('seed.sneezingNote')},
      ...[[-150,4.6],[-75,4.9],[-9,5.1]].map(([o,v]) => ({id:uid(),petId:M,kind:'weight',title:t('health.weighIn'),date:d(o),value:v}))
    ],
    reminders:[
      {id:uid(),petId:L,title:t('seed.groomingAppt'),date:d(3),time:'10:00',repeat:'none',notes:t('seed.salon'),done:false},
      {id:uid(),petId:M,title:t('seed.vetVisit'),date:d(6),time:'15:30',repeat:'none',notes:'',done:false},
      {id:uid(),petId:'',title:t('seed.orderFood'),date:d(1),time:'',repeat:'monthly',notes:'',done:false},
      {id:uid(),petId:L,title:t('seed.nails'),date:d(-1),time:'',repeat:'monthly',notes:'',done:false}
    ],
    expenses:[]
  };
  const ex = [[L,'food',18000,-26,'seed.kibble'],[M,'food',9500,-22,'seed.wetCase'],[L,'vet',35000,-20,'seed.checkupExp'],[M,'supplies',12000,-15,'seed.scratcher'],[L,'supplies',5000,-11,'seed.chews'],[M,'vet',8000,-25,'seed.fleaExp'],[L,'insurance',10000,-3,'seed.premium'],[L,'food',3500,-2,'seed.treats']];
  ex.forEach(([p,c,a,o,n]) => s.expenses.push({id:uid(),petId:p,category:c,amount:a,date:d(o),note:t(n)}));
  const hm = nowHM();
  s.tasks.forEach(x => { if(x.time < hm && x.time < '12:00') s.done[td+'|'+x.id] = true; });
  return s;
}

/* ---------- derived ---------- */
function superseded(h){ return S.health.some(o => o !== h && o.petId===h.petId && o.kind===h.kind && o.title.trim().toLowerCase()===h.title.trim().toLowerCase() && o.date > h.date); }
function dueItems(days){
  const end = addDays(todayISO(), days), out = [];
  S.reminders.filter(r => !r.done && r.date <= end).forEach(r => out.push({type:'rem',id:r.id,date:r.date,time:r.time,title:r.title,petId:r.petId,icon:'📅',sub:r.notes}));
  S.health.filter(h => h.nextDue && h.nextDue <= end && !superseded(h)).forEach(h => out.push({type:'health',id:h.id,date:h.nextDue,title:t('today.due',{title:h.title}),petId:h.petId,icon:HEALTH[h.kind],sub:t('health.'+h.kind)}));
  return out.sort((a,b) => (a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
}
const overdueCount = () => dueItems(0).filter(i => i.date < todayISO()).length;
const monthSpend = (m, pid) => S.expenses.filter(e => e.date.startsWith(m) && (!pid || e.petId===pid)).reduce((a,e) => a + (+e.amount||0), 0);

/* ---------- navigation: 5 tabs; Expenses & Settings live under "More" ---------- */
const NAV = [['today','🏠'],['pets','🐾'],['services','📍'],['schedule','📅'],['more','☰']];
const NAV_GROUP = {expenses:'more', data:'more'};
function go(v, p=null, tab='overview'){
  view = v; petSel = v==='pets' ? p : null; placeSel = v==='services' ? p : null;
  if(v==='pets'){ petTab = tab; hf.kind = 'all'; }
  render(); window.scrollTo(0,0);
}
function renderNav(){
  const od = overdueCount(), cur = NAV_GROUP[view] || view;
  document.getElementById('nav').innerHTML = `<div class="brand">🐾 Paw<span>ly</span></div>` + NAV.map(([k,ic]) =>
    `<button class="nav-btn ${cur===k?'active':''}" onclick="go('${k}')" ${cur===k?'aria-current="page"':''}><span class="ic">${ic}</span>${t('nav.'+k)}${k==='schedule'&&od?`<span class="badge">${od}</span>`:''}</button>`).join('');
}
function render(){
  renderNav();
  const V = {today:vToday, pets:vPets, schedule:vSchedule, services:vServices, more:vMore, expenses:vExpenses, data:vData};
  document.getElementById('main').innerHTML = (V[view] || vToday)();
  renderPlaceList();
}
const backBtn = (label, to) => `<button class="btn ghost sm back" onclick="go('${to}')">${label}</button>`;
const seg = (items, cur, fn) => `<div class="seg" role="tablist">${items.map(([k,l]) => `<button role="tab" aria-selected="${cur===k}" class="${cur===k?'on':''}" onclick="${fn}('${k}')">${l}</button>`).join('')}</div>`;

/* ---------- views: home ---------- */
function vToday(){
  const td = todayISO(), hm = nowHM();
  if(!S.pets.length) return `<h1>${t('today.welcome')}</h1><p class="sub">${t('today.welcomeSub')}</p><div class="card empty"><div class="e">🐶🐱</div><p>${t('today.welcomeCta')}</p><button class="btn primary" onclick="editPet()">${t('today.addPet')}</button></div>`;
  const doneN = S.tasks.filter(x => S.done[td+'|'+x.id]).length;
  const items = dueItems(14), over = items.filter(i => i.date < td), soon = items.filter(i => i.date >= td);
  const h = new Date().getHours(), greet = t(h<12 ? 'today.morning' : h<18 ? 'today.afternoon' : 'today.evening');
  const next = S.tasks.filter(x => !S.done[td+'|'+x.id]).sort(byTime)[0];
  const nextTxt = next ? t(next.time ? 'today.nextAt' : 'today.next', {task:`<b>${esc(next.title)}</b>`, pet:esc(petName(next.petId)), time:fmtTime(next.time)}) : t('today.allDone');
  return `
  <h1>${greet} 👋</h1>
  <p class="sub">${cap(new Date().toLocaleDateString(locale(),{weekday:'long',month:'long',day:'numeric'}))} · ${nextTxt}</p>
  <div class="grid g4">
    ${stat(`${doneN}/${S.tasks.length}`, t('today.statTasks'))}
    ${stat(soon.filter(i=>diffDays(td,i.date)<=7).length, t('today.statWeek'))}
    ${stat(over.length, t('today.statOverdue'), over.length?'var(--danger)':'')}
    ${stat(money(monthSpend(td.slice(0,7))), t('today.statSpent'))}
  </div>
  ${over.length ? `<div class="alert"><b>${t('today.attention')}</b>${over.map(i => `<div class="item"><span>${i.icon}</span><span class="grow"><b style="color:inherit">${esc(i.title)}</b> · ${esc(petName(i.petId))}</span><span class="pill bad">${rel(i.date)}</span>${resolveBtn(i)}</div>`).join('')}</div>` : ''}
  <div class="grid g2" style="margin-top:18px">
    <div class="grid">${S.pets.map(p => routineCard(p, hm)).join('')}</div>
    <div class="card"><div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">${t('today.upcoming')}</h2><button class="btn sm" onclick="editReminder()">${t('today.addReminder')}</button></div>
      <div class="list">${soon.length ? soon.map(dueRow).join('') : `<p class="muted sm">${t('today.nothing')}</p>`}</div>
    </div>
  </div>`;
}
const stat = (n,l,c='') => `<div class="card stat"><div class="n" style="${c?`color:${c}`:''}">${n}</div><div class="l">${l}</div></div>`;
function resolveBtn(i){ return i.type==='rem' ? `<button class="btn sm" onclick="completeReminder('${i.id}')">${t('today.markDone')}</button>` : `<button class="btn sm" onclick="logAgain('${i.id}')">${t('today.logIt')}</button>`; }
function dueRow(i){
  const n = diffDays(todayISO(), i.date), cls = n<0 ? 'bad' : n<=2 ? 'warn' : '';
  return `<div class="li"><div class="ic">${i.icon}</div><div class="grow"><div class="t">${esc(i.title)}</div><div class="muted sm">${petIcon(i.petId)} ${esc(petName(i.petId))}${i.time?` · ${fmtTime(i.time)}`:''}${i.sub?` · ${esc(i.sub)}`:''}</div></div><div style="text-align:right"><span class="pill ${cls}">${rel(i.date)}</span><div style="margin-top:6px">${resolveBtn(i)}</div></div></div>`;
}
function routineCard(p, hm){
  const td = todayISO(), ts = S.tasks.filter(x => x.petId===p.id).sort(byTime);
  const d = ts.filter(x => S.done[td+'|'+x.id]).length, pct = ts.length ? Math.round(d/ts.length*100) : 0;
  return `<div class="card">
    <div class="row"><div class="avatar">${SPECIES[p.species]||'🐾'}</div><div class="grow"><b>${t('routine.title',{name:esc(p.name)})}</b><div class="muted sm">${ts.length ? t('routine.progress',{d, n:ts.length}) : t('routine.empty')}</div></div><button class="btn ghost sm" onclick="editTask(null,'${p.id}')">${t('routine.addTask')}</button></div>
    ${ts.length ? `<div class="bar"><span style="width:${pct}%"></span></div>` : ''}
    ${ts.map(x => { const on = !!S.done[td+'|'+x.id], late = !on && x.time && x.time < hm;
      return `<label class="check ${on?'on':''}"><input type="checkbox" ${on?'checked':''} onchange="toggleTask('${x.id}')"><span class="tick"></span><span>${TASK[x.type]||'✅'}</span><span class="grow tt">${esc(x.title)}</span><span class="sm ${late?'late':'muted'}">${fmtTime(x.time)}${late?` · ${t('routine.late')}`:''}</span></label>`; }).join('')
      || `<p class="muted sm" style="margin:10px 0 0">${t('routine.hint')}</p>`}
  </div>`;
}

/* ---------- views: pets ---------- */
const speciesLabel = p => p.breed || t('species.'+p.species);
function vPets(){
  if(petSel && pet(petSel)) return vPet(pet(petSel));
  return `<div class="head"><div><h1>${t('pets.title')}</h1><p class="sub">${t('pets.count',{n:S.pets.length})}</p></div><button class="btn primary" onclick="editPet()">${t('pets.add')}</button></div>
  ${S.pets.length ? `<div class="grid g3">${S.pets.map(p => {
    const w = latestWeight(p.id), od = dueItems(0).filter(i => i.petId===p.id && i.date < todayISO()).length, n = S.tasks.filter(x=>x.petId===p.id).length;
    return `<div class="card petcard" onclick="go('pets','${p.id}')"><div class="row"><div class="avatar lg">${SPECIES[p.species]||'🐾'}</div><div class="grow"><div style="font-size:18px;font-weight:700">${esc(p.name)}</div><div class="muted sm">${esc(speciesLabel(p))}${p.birthday?` · ${age(p.birthday)}`:''}</div></div></div>
      <div class="row wrap" style="margin-top:14px;gap:6px">${w?`<span class="pill">⚖️ ${num(w.value)} ${unit()}</span>`:''}<span class="pill">${t('pets.dailyTasks',{n})}</span>${od?`<span class="pill bad">${t('pets.overdue',{n:od})}</span>`:`<span class="pill ok">${t('pets.upToDate')}</span>`}</div></div>`; }).join('')}</div>`
  : `<div class="card empty"><div class="e">🐾</div><p>${t('pets.empty')}</p><button class="btn primary" onclick="editPet()">${t('pets.addFirst')}</button></div>`}`;
}
const latestWeight = pid => S.health.filter(h => h.petId===pid && h.kind==='weight' && h.value!=null).sort(byDateDesc)[0];
function setPetTab(tb){ petTab = tb; render(); }
function vPet(p){
  const od = dueItems(0).filter(i => i.type==='health' && i.petId===p.id && i.date < todayISO()).length;
  return `${backBtn(t('pet.back'),'pets')}
  <div class="head"><div class="row"><div class="avatar lg">${SPECIES[p.species]||'🐾'}</div><div><h1>${esc(p.name)}</h1><p class="sub">${esc(speciesLabel(p))}${p.birthday?` · ${age(p.birthday)}`:''}</p></div></div>
    <div class="row wrap"><button class="btn" onclick="editHealth(null,{petId:'${p.id}'})">${t('pet.addHealth')}</button><button class="btn" onclick="editPet('${p.id}')">${t('pet.editProfile')}</button></div></div>
  <div style="margin-bottom:16px">${seg([['overview',t('pet.tabOverview')],['health',`${t('pet.tabHealth')}${od?` <span class="badge">${od}</span>`:''}`]], petTab, 'setPetTab')}</div>
  ${petTab==='health' ? vPetHealth(p) : vPetOverview(p)}`;
}
function vPetOverview(p){
  const ts = S.tasks.filter(x => x.petId===p.id).sort(byTime), m = todayISO().slice(0,7), yr = todayISO().slice(0,4);
  const yearSpend = S.expenses.filter(e => e.petId===p.id && e.date.startsWith(yr)).reduce((a,e)=>a+(+e.amount||0),0);
  const phone = p.vetPhone ? `<a href="tel:${esc(p.vetPhone.replace(/[^\d+]/g,''))}" style="color:var(--accent)">${esc(p.vetPhone)}</a>` : '';
  const kv = [['pet.species',esc(t('species.'+p.species))],['pet.breed',esc(p.breed)],['pet.sex',p.sex?esc(t('sex.'+p.sex)):''],['pet.birthday',p.birthday?`${fmtLong(p.birthday)} (${age(p.birthday)})`:''],['pet.diet',esc(p.food)],['pet.vet',esc(p.vetName)],['pet.vetPhone',phone],['pet.microchip',esc(p.microchip)],['pet.insurance',esc(p.insurance)],['pet.notes',esc(p.notes)]].filter(x => x[1]);
  return `<div class="grid g2">
    <div class="card"><h2>${t('pet.profile')}</h2><dl class="kv">${kv.map(([k,v]) => `<dt>${t(k)}</dt><dd>${v}</dd>`).join('')}</dl></div>
    <div class="card"><div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">${t('pet.routine')}</h2><button class="btn sm" onclick="editTask(null,'${p.id}')">${t('routine.addTask')}</button></div>
      <div class="list">${ts.map(x => `<div class="li click" onclick="editTask('${x.id}')"><div class="ic">${TASK[x.type]||'✅'}</div><div class="grow"><div class="t">${esc(x.title)}</div><div class="muted sm">${t('task.'+x.type)}</div></div><span class="muted sm">${fmtTime(x.time)||t('common.anyTime')}</span></div>`).join('') || `<p class="muted sm">${t('pet.noTasks')}</p>`}</div></div>
    <div class="card"><h2>${t('pet.spending')}</h2><div class="grid" style="grid-template-columns:1fr 1fr"><div><div style="font-size:22px;font-weight:700">${money(monthSpend(m,p.id))}</div><div class="muted sm">${t('pet.thisMonth')}</div></div><div><div style="font-size:22px;font-weight:700">${money(yearSpend)}</div><div class="muted sm">${t('pet.thisYear')}</div></div></div>
      <button class="btn sm" style="margin-top:14px" onclick="editExpense(null,{petId:'${p.id}'})">${t('pet.addExpense')}</button></div>
  </div>
  <p style="margin-top:22px"><button class="btn danger sm" onclick="deletePet('${p.id}')">${t('pet.remove',{name:esc(p.name)})}</button></p>`;
}
function vPetHealth(p){
  const due = dueItems(60).filter(i => i.type==='health' && i.petId===p.id);
  const list = S.health.filter(h => h.petId===p.id && (hf.kind==='all' || h.kind===hf.kind)).sort(byDateDesc), any = S.health.some(h => h.petId===p.id);
  return `<div class="grid g2" style="margin-bottom:16px">
    ${due.length ? `<div class="card"><h2>${t('health.dueSoon')}</h2><div class="list">${due.map(dueRow).join('')}</div></div>` : ''}
    <div class="card"><div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">${t('weight.title')}</h2><button class="btn sm" onclick="editHealth(null,{petId:'${p.id}',kind:'weight',title:t('health.weighIn')})">${t('weight.add')}</button></div>${weightChart(p.id)}</div>
  </div>
  <div class="card"><h2>${t('health.history')}</h2>
    ${any ? `<div class="chips">${chip(t('health.allTypes'), hf.kind==='all', "hf.kind='all'")}${Object.keys(HEALTH).map(k => chip(`${HEALTH[k]} ${t('health.'+k)}`, hf.kind===k, `hf.kind='${k}'`)).join('')}</div>` : ''}
    <div class="list">${list.map(healthRow).join('') || `<p class="muted sm">${any ? t('health.noMatch') : t('health.noRecords')}</p>`}</div></div>`;
}
function weightChart(pid){
  const u = unit(), w = S.health.filter(h => h.petId===pid && h.kind==='weight' && h.value!=null).sort((a,b)=>a.date.localeCompare(b.date));
  if(w.length < 2) return `<p class="muted sm">${w.length ? t('weight.latestOn',{v:`<b>${num(w[0].value)} ${u}</b>`, date:fmtLong(w[0].date)}) : t('weight.none')}${t('weight.needTwo')}</p>`;
  const W = 340, H = 140, PX = 26, PT = 22, PB = 22, vs = w.map(x => +x.value);
  let mn = Math.min(...vs), mx = Math.max(...vs); if(mx-mn < .5){ mn -= .3; mx += .3; }
  const t0 = new Date(w[0].date).getTime(), span = (new Date(w.at(-1).date).getTime() - t0) || 1;
  const X = d => PX + (new Date(d).getTime()-t0)/span*(W-2*PX), Y = v => PT + (1-(v-mn)/(mx-mn))*(H-PT-PB);
  const pts = w.map(x => [X(x.date), Y(x.value)]), last = w.at(-1), first = w[0], ch = (last.value - first.value);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('weight.chartLabel')}">
    <line x1="${PX}" x2="${W-PX}" y1="${H-PB}" y2="${H-PB}" stroke="var(--line)"/>
    <polyline points="${pts.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(([x,y],i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"><title>${fmtLong(w[i].date)}: ${num(w[i].value)} ${u}</title></circle><text x="${x.toFixed(1)}" y="${(y-9).toFixed(1)}" text-anchor="middle">${num(w[i].value)}</text>`).join('')}
    <text x="${PX}" y="${H-6}" text-anchor="start">${fmt(first.date)}</text><text x="${W-PX}" y="${H-6}" text-anchor="end">${fmt(last.date)}</text>
  </svg><p class="muted sm" style="margin:6px 0 0">${t('weight.summary',{v:`<b style="color:var(--text)">${num(last.value)} ${u}</b>`, ch:`${ch>=0?'+':''}${num(ch,{minimumFractionDigits:1,maximumFractionDigits:1})} ${u}`, date:fmt(first.date)})}</p>`;
}
function healthRow(h){
  const live = h.nextDue && !superseded(h), n = live ? diffDays(todayISO(), h.nextDue) : null;
  const pill = live ? `<span class="pill ${n<0?'bad':n<=14?'warn':'ok'}">${n<0 ? t('health.pillOverdue',{when:rel(h.nextDue)}) : t('health.pillNext',{date:fmtLong(h.nextDue)})}</span>` : '';
  return `<div class="li click" onclick="editHealth('${h.id}')"><div class="ic">${HEALTH[h.kind]||'📝'}</div><div class="grow"><div class="t">${esc(h.title)}${h.kind==='weight'&&h.value!=null?` · ${num(h.value)} ${unit()}`:''}</div><div class="muted sm">${t('health.'+h.kind)} · ${fmtLong(h.date)}</div>${h.notes?`<div class="sm" style="margin-top:3px">${esc(h.notes)}</div>`:''}</div>${pill}</div>`;
}
const chip = (label, on, act) => `<button class="chip ${on?'on':''}" onclick="${act};render()">${label}</button>`;

/* ---------- views: appointments (reminders) ---------- */
function vSchedule(){
  const td = todayISO(), open = S.reminders.filter(r => !r.done).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
  const groups = [['overdue', open.filter(r => r.date < td)], ['today', open.filter(r => r.date === td)], ['week', open.filter(r => r.date > td && diffDays(td,r.date) <= 7)], ['later', open.filter(r => diffDays(td,r.date) > 7)]];
  const done = S.reminders.filter(r => r.done).sort(byDateDesc).slice(0,10);
  const row = r => `<div class="li"><label class="check ${r.done?'on':''}" style="border:0;padding:4px" onclick="event.stopPropagation()"><input type="checkbox" ${r.done?'checked':''} onchange="${r.done?`reopenReminder('${r.id}')`:`completeReminder('${r.id}')`}"><span class="tick"></span></label><div class="grow click" style="cursor:pointer" onclick="editReminder('${r.id}')"><div class="t ${r.done?'muted':''}" style="${r.done?'text-decoration:line-through':''}">${esc(r.title)}</div><div class="muted sm">${petIcon(r.petId)} ${esc(petName(r.petId))}${r.time?` · ${fmtTime(r.time)}`:''}${r.repeat&&r.repeat!=='none'?` · 🔁 ${t('repeat.'+r.repeat)}`:''}${r.notes?` · ${esc(r.notes)}`:''}</div></div><span class="pill ${!r.done&&r.date<td?'bad':''}">${r.done?fmt(r.date):rel(r.date)}</span></div>`;
  return `<div class="head"><div><h1>${t('schedule.title')}</h1><p class="sub">${t('schedule.sub')}</p></div><button class="btn primary" onclick="editReminder()">${t('schedule.add')}</button></div>
  <div class="grid">${groups.filter(g => g[1].length).map(([k,rs]) => `<div class="card"><h2 style="${k==='overdue'?'color:var(--danger)':''}">${t('schedule.'+k)}</h2><div class="list">${rs.map(row).join('')}</div></div>`).join('') || `<div class="card empty"><div class="e">📅</div><p>${t('schedule.empty')}</p></div>`}
  ${done.length ? `<div class="card"><h2 class="muted">${t('schedule.done')}</h2><div class="list">${done.map(row).join('')}</div></div>` : ''}</div>`;
}

/* ---------- views: services (places from data/places.json) ---------- */
let PL = null, plErr = false, placeSel = null, pf = {q:'', type:'all', district:'all', openNow:false, mode:'list', me:null, locating:false, recenter:false, mapView:null};
const DAYS = ['sun','mon','tue','wed','thu','fri','sat'];
const PLACE_ICON = {vet:'🩺',grooming:'✂️',shop:'🛍️',hotel:'🏨',training:'🎓'};
const CUR = {AMD:'֏',USD:'$',EUR:'€',RUB:'₽'};
const typeLabel = k => hasT('placeType.'+k) ? t('placeType.'+k) : (PL?.types?.[k] || k);
let plLoading = false;
function loadPlaces(){
  if(plLoading) return; plLoading = true;
  fetch('data/places.json').then(r => { if(!r.ok) throw 0; return r.json(); })
    .then(d => { PL = normalizePlaces(d); plErr = false; })
    .catch(() => { plErr = true; })
    .finally(() => { plLoading = false; if(view==='services') render(); });
}
// Accepts both file formats: hours as "10:00-20:00" strings or [[open,close]] lists,
// prices as priceFrom (null = price on request) or price/priceMax.
function normalizePlaces(d){
  const hoursOf = h => Object.fromEntries(Object.entries(h || {}).map(([day, v]) => [day,
    v == null || v === '' ? [] : Array.isArray(v) ? v : String(v).split(',').map(r => r.trim().split('-').map(x => x.trim())).filter(r => r.length === 2)]));
  const places = (Array.isArray(d) ? d : d.places || []).map(p => ({...p,
    hours: hoursOf(p.hours),
    services: (p.services || []).map(s => 'priceFrom' in s && !('price' in s) ? {...s, price: s.priceFrom, from: true} : s)}));
  const types = [...new Set(places.map(p => p.type))];
  return {...(Array.isArray(d) ? {} : d), types: Object.fromEntries(types.map(k => [k, d.types?.[k] || k])), currency: d.currency || 'AMD', places};
}
const districtOf = p => p.district || t('services.noDistrict');
function fmtDuration(m){ if(!m) return ''; if(m % 1440 === 0) return t('dur.days',{n:m/1440}); const h = Math.floor(m/60), r = m % 60; return [h ? t('dur.h',{n:h}) : '', r ? t('dur.min',{n:r}) : ''].filter(Boolean).join(' '); }
const toMin = s => { const [h,m] = s.split(':'); return +h*60 + +m; };
const is247 = p => DAYS.every(d => (p.hours?.[d]||[]).some(([a,b]) => a==='00:00' && b==='24:00'));
// → {open, until, soon} when open, or {open:false, day, time} with the next opening (day = days from today)
function openState(p, now = new Date()){
  if(is247(p)) return {open:true, always:true};
  const d = now.getDay(), mins = now.getHours()*60 + now.getMinutes(), H = p.hours || {};
  for(const [a,b] of H[DAYS[d]]||[]){ const A = toMin(a); let B = toMin(b); if(B <= A) B += 1440; if(mins >= A && mins < B) return {open:true, until:b, soon:B-mins <= 60}; }
  for(const [a,b] of H[DAYS[(d+6)%7]]||[]){ const A = toMin(a), B = toMin(b); if(B <= A && mins < B) return {open:true, until:b, soon:B-mins <= 60}; }
  for(let i = 0; i < 7; i++){ const slots = [...(H[DAYS[(d+i)%7]]||[])].sort((x,y) => toMin(x[0]) - toMin(y[0]));
    for(const [a] of slots) if(i > 0 || toMin(a) > mins) return {open:false, day:i, time:a}; }
  return {open:false};
}
function openPill(p){
  const s = openState(p);
  if(s.always) return `<span class="pill ok">${t('open.always')}</span>`;
  if(s.open) return `<span class="pill ${s.soon?'warn':'ok'}">${t(s.soon ? 'open.soon' : 'open.now', {time:fmtTime(s.until)})}</span>`;
  if(s.time == null) return `<span class="pill">${t('open.closed')}</span>`;
  const time = fmtTime(s.time);
  if(s.day===0) return `<span class="pill">${t('open.opensToday',{time})}</span>`;
  if(s.day===1) return `<span class="pill">${t('open.opensTomorrow',{time})}</span>`;
  return `<span class="pill">${t('open.opensDay',{day:dayName(DAYS[(new Date().getDay()+s.day)%7],'short'), time})}</span>`;
}
const priceFmt = n => { const c = PL?.currency || 'AMD'; return withCur(num(Math.round(n)), CUR[c] || c); };
function priceText(s){
  if(s.price == null) return `<span class="muted">${t('place.priceOnRequest')}</span>`;
  if(s.price === 0 && !s.priceMax) return t('place.free');
  return s.priceMax ? `${priceFmt(s.price)} – ${priceFmt(s.priceMax)}` : s.from ? t('services.from',{p:priceFmt(s.price)}) : priceFmt(s.price);
}
const minPrice = p => { const v = (p.services||[]).map(s => s.price).filter(n => n > 0); return v.length ? Math.min(...v) : null; };
// distance in km between two {lat,lng} points (haversine)
function distKm(a, b){ const R = 6371, r = x => x*Math.PI/180, dLat = r(b.lat-a.lat), dLng = r(b.lng-a.lng);
  const h = Math.sin(dLat/2)**2 + Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLng/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
const hasGeo = p => p.lat != null && p.lng != null;
const placeDist = p => pf.me && hasGeo(p) ? distKm(pf.me, p) : null;
const fmtDist = km => km < 1 ? `${num(Math.round(km*100)*10)} ${t('unit.m')}` : `${num(km,{maximumFractionDigits: km < 10 ? 1 : 0})} ${t('unit.km')}`;
const distPill = p => { const d = placeDist(p); return d == null ? '' : `<span class="pill">📍 ${fmtDist(d)}</span>`; };
function filteredPlaces(){
  const q = pf.q.trim().toLowerCase();
  return (PL?.places||[]).filter(p => (pf.type==='all' || p.type===pf.type) && (pf.district==='all' || p.district===pf.district) && (!pf.openNow || openState(p).open)
    && (!q || [p.name, p.address, p.district, p.description, typeLabel(p.type), ...(p.features||[]), ...(p.services||[]).map(s => s.name)].join(' ').toLowerCase().includes(q)))
    .sort((a,b) => pf.me ? (placeDist(a) ?? 1e9) - (placeDist(b) ?? 1e9) : (openState(b).open - openState(a).open) || a.name.localeCompare(b.name));
}
function setPlaceMode(m){ pf.mode = m; render(); }
function nearMe(){
  if(pf.me){ pf.me = null; render(); return; }                       // second tap turns it off
  if(!navigator.geolocation){ toast(t('services.geoUnavailable')); return; }
  pf.locating = true; render();
  navigator.geolocation.getCurrentPosition(
    pos => { pf.locating = false; pf.me = {lat:pos.coords.latitude, lng:pos.coords.longitude}; pf.recenter = true; render(); toast(t('services.sorted')); },
    err => { pf.locating = false; render(); toast(t(err.code === 1 ? 'services.geoDenied' : 'services.geoFailed')); },
    {enableHighAccuracy:true, timeout:10000, maximumAge:60000});
}
function vServices(){
  if(placeSel){ const p = PL?.places.find(x => x.id===placeSel); if(p) return vPlace(p); }
  const head = `<div class="head"><div><h1>${t('services.title')}</h1><p class="sub">${t('services.sub')}</p></div>
    ${seg([['list',t('services.list')],['map',t('services.map')]], pf.mode, 'setPlaceMode')}</div>`;
  if(plErr) return head + `<div class="card empty"><div class="e">📍</div><p>${t('services.loadError')}<br><span class="sm">${t('services.loadErrorHint')}</span></p><button class="btn" onclick="plErr=false;loadPlaces();render()">${t('common.tryAgain')}</button></div>`;
  if(!PL){ loadPlaces(); return head + `<div class="card empty">${t('services.loading')}</div>`; }
  const types = Object.keys(PL.types || {}), districts = [...new Set(PL.places.map(p => p.district).filter(Boolean))].sort((a,b) => a.localeCompare(b, locale()));
  return head + `
  <div class="search"><span>🔍</span><input id="placeSearch" type="search" placeholder="${esc(t('services.search'))}" value="${esc(pf.q)}" oninput="pf.q=this.value;renderPlaceList()" autocomplete="off"></div>
  <div class="chips">${chip(t('services.allTypes'), pf.type==='all', "pf.type='all'")}${types.map(k => chip(`${PLACE_ICON[k]||'📍'} ${esc(typeLabel(k))}`, pf.type===k, `pf.type='${k}'`)).join('')}</div>
  <div class="row wrap" style="margin-bottom:16px">
    <select class="select" aria-label="${esc(t('services.district'))}" onchange="pf.district=this.value;render()"><option value="all">${t('services.allDistricts')}</option>${districts.map(d => `<option ${pf.district===d?'selected':''}>${esc(d)}</option>`).join('')}</select>
    <button class="chip ${pf.openNow?'on':''}" onclick="pf.openNow=!pf.openNow;render()">${t('services.openNow')}</button>
    <button class="chip ${pf.me?'on':''}" onclick="nearMe()" ${pf.locating?'disabled':''}>${t(pf.locating ? 'services.locating' : pf.me ? 'services.nearMeOn' : 'services.nearMe')}</button>
    <span class="grow"></span><span class="muted sm" id="placeCount"></span>
  </div>
  ${pf.mode==='map' ? `<div class="mapwrap card"><div id="placeMap"></div><div class="legend">${types.map(k => `<span><i class="dot t-${k}"></i>${esc(typeLabel(k))}</span>`).join('')}</div></div>` : `<div class="grid g2" id="placeList"></div>`}`;
}
function renderPlaceList(){
  const count = document.getElementById('placeCount'); if(!count) return;
  const list = filteredPlaces();
  count.textContent = t('services.count',{n:list.length});
  if(pf.mode==='map') return renderPlaceMap(list);
  document.getElementById('placeList').innerHTML = list.map(p => { const mp = minPrice(p);
    return `<div class="card placecard" role="button" tabindex="0" onclick="go('services','${p.id}')" onkeydown="if(event.key==='Enter')go('services','${p.id}')">
      <div class="row" style="align-items:flex-start"><div class="avatar">${PLACE_ICON[p.type]||'📍'}</div><div class="grow"><div class="t">${esc(p.name)}</div><div class="muted sm">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</div></div></div>
      <div class="muted sm" style="margin:10px 0">${esc(p.address)}</div>
      <div class="row wrap" style="gap:6px">${openPill(p)}${distPill(p)}${mp!=null?`<span class="pill">${t('services.from',{p:priceFmt(mp)})}</span>`:''}</div></div>`; }).join('')
    || `<div class="card empty" style="grid-column:1/-1"><div class="e">🔎</div><p>${t('services.noMatch')}</p><button class="btn sm" onclick="Object.assign(pf,{q:'',type:'all',district:'all',openNow:false});render()">${t('services.clear')}</button></div>`;
}

/* ---------- map (Leaflet + OpenStreetMap, loaded on first use) ---------- */
const YEREVAN = [40.1792, 44.4991];
let LMAP = null, LMARKERS = null, leafletLoading = null;
function loadLeaflet(){
  if(window.L) return Promise.resolve();
  return leafletLoading ||= new Promise((ok, fail) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css);
    const js = document.createElement('script'); js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
    js.onload = ok; js.onerror = () => { leafletLoading = null; fail(); }; document.head.appendChild(js);
  });
}
function renderPlaceMap(list){
  const el = document.getElementById('placeMap'); if(!el) return;
  if(!window.L){
    el.innerHTML = `<div class="empty">${t('map.loading')}</div>`;
    loadLeaflet().then(() => renderPlaceList()).catch(() => { el.innerHTML = `<div class="empty"><div class="e">🗺</div><p>${t('map.offline')}</p><button class="btn sm" onclick="renderPlaceList()">${t('common.tryAgain')}</button></div>`; });
    return;
  }
  if(!LMAP || LMAP.getContainer() !== el){                            // the view was re-rendered: build a fresh map
    if(LMAP) LMAP.remove();
    LMAP = L.map(el, {zoomControl:true}).setView(pf.mapView?.c || YEREVAN, pf.mapView?.z || 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(LMAP);
    LMARKERS = L.layerGroup().addTo(LMAP);
    LMAP.on('moveend', () => { pf.mapView = {c:LMAP.getCenter(), z:LMAP.getZoom()}; });
  }
  LMARKERS.clearLayers();
  list.filter(hasGeo).forEach(p => {
    const open = openState(p).open, d = placeDist(p);
    const icon = L.divIcon({className:'', html:`<div class="pin t-${p.type} ${open?'':'closed'}"><span>${PLACE_ICON[p.type]||'📍'}</span></div>`, iconSize:[34,34], iconAnchor:[17,34]});
    L.marker([p.lat, p.lng], {icon, title:p.name, keyboard:true}).addTo(LMARKERS)
      .bindTooltip(`<b>${esc(p.name)}</b><br>${esc(typeLabel(p.type))} · ${t(open ? 'open.short' : 'open.shortClosed')}${d!=null?` · ${fmtDist(d)}`:''}`, {direction:'top', offset:[0,-30]})
      .on('click', () => go('services', p.id));
  });
  if(pf.me){
    L.circleMarker([pf.me.lat, pf.me.lng], {radius:8, color:'#fff', weight:3, fillColor:'#2b7cff', fillOpacity:1}).addTo(LMARKERS).bindTooltip(t('map.you'));
    if(pf.recenter){ pf.recenter = false; const near = list.filter(hasGeo).slice(0,3).map(p => [p.lat, p.lng]);
      LMAP.fitBounds(L.latLngBounds([[pf.me.lat, pf.me.lng], ...near]).pad(0.2), {maxZoom:15}); }
  }
}
function vPlace(p){
  const today = DAYS[new Date().getDay()], order = ['mon','tue','wed','thu','fri','sat','sun'];
  const route = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(hasGeo(p) ? `${p.lat},${p.lng}` : `${p.name}, ${p.address}`)}`;
  const tel = p.phone ? `tel:${esc(p.phone.replace(/[^\d+]/g,''))}` : '';
  const hours = is247(p) ? `<p style="margin:0">${t('place.allDay')}</p>` : `<dl class="kv hours">${order.map(d => `<dt class="${d===today?'today':''}">${dayName(d)}</dt><dd class="${d===today?'today':''}">${(p.hours?.[d]||[]).length ? p.hours[d].map(([a,b]) => `${fmtTime(a)} – ${fmtTime(b)}`).join(', ') : `<span class="muted">${t('place.dayOff')}</span>`}</dd>`).join('')}</dl>`;
  return `${backBtn(t('place.back'),'services')}
  <div class="head"><div class="row" style="align-items:flex-start"><div class="avatar lg">${PLACE_ICON[p.type]||'📍'}</div><div><h1>${esc(p.name)}</h1><p class="sub" style="margin:2px 0 8px">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</p><div class="row wrap" style="gap:6px">${openPill(p)}${distPill(p)}</div></div></div></div>
  <div class="actions">
    ${tel ? `<a class="btn" href="${tel}">${t('place.call')}</a>` : ''}
    <a class="btn" href="${route}" target="_blank" rel="noopener">${t('place.route')}</a>
    <button class="btn primary" onclick="toast(t('place.bookSoon'))">${t('place.book')}</button>
  </div>
  <div class="grid g2">
    <div class="grid">
      <div class="card"><h2>${t('place.about')}</h2>${p.description?`<p style="margin:0 0 12px">${esc(p.description)}</p>`:''}
        <dl class="kv"><dt>${t('place.address')}</dt><dd>${esc(p.address)}</dd>${tel?`<dt>${t('place.phone')}</dt><dd><a href="${tel}" style="color:var(--accent)">${esc(p.phone)}</a></dd>`:''}</dl>
        ${(p.features||[]).length ? `<div class="row wrap" style="gap:6px;margin-top:12px">${p.features.map(f => `<span class="pill">${esc(f)}</span>`).join('')}</div>` : ''}</div>
      <div class="card"><h2>${t('place.hours')}</h2>${hours}</div>
    </div>
    <div class="card"><h2>${t('place.services')}</h2><div class="list">${(p.services||[]).map(s => `<div class="li"><div class="grow"><div>${esc(s.name)}</div>${s.duration||s.note?`<div class="muted sm">${[s.duration?`⏱ ${fmtDuration(s.duration)}`:'', s.note?esc(s.note):''].filter(Boolean).join(' · ')}</div>`:''}</div><b class="price">${priceText(s)}</b></div>`).join('') || `<p class="muted sm">${t('place.noServices')}</p>`}</div>
      ${PL.source||PL.updated?`<p class="muted sm" style="margin:12px 0 0">${PL.source ? t('place.source',{src:esc(PL.source)}) : t('place.updated',{date:fmtLong(PL.updated)})}</p>`:''}</div>
  </div>`;
}

/* ---------- views: more ---------- */
function vMore(){
  const item = (to, ic, title, sub, extra='') => `<div class="li click" onclick="go('${to}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')go('${to}')"><div class="ic">${ic}</div><div class="grow"><div class="t">${title}</div><div class="muted sm">${sub}</div></div>${extra}<span class="muted">›</span></div>`;
  return `<h1 style="margin-bottom:18px">${t('more.title')}</h1>
  <div class="card more"><div class="list">
    ${item('expenses','💳',t('more.expenses'),t('more.expensesSub'),`<b class="sm" style="white-space:nowrap">${money(monthSpend(todayISO().slice(0,7)))}</b>`)}
    ${item('data','⚙️',t('more.settings'),t('more.settingsSub'))}
  </div></div>
  <p class="muted sm" style="text-align:center;margin-top:24px">${t('more.footer')}</p>`;
}

/* ---------- views: expenses ---------- */
function vExpenses(){
  const list = S.expenses.filter(e => e.date.startsWith(expMonth)).sort(byDateDesc), total = list.reduce((a,e)=>a+(+e.amount||0),0);
  const byCat = EXP.map(k => [t('exp.'+k), list.filter(e=>e.category===k).reduce((a,e)=>a+(+e.amount||0),0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const byPet = [...S.pets.map(p => [`${SPECIES[p.species]} ${p.name}`, monthSpend(expMonth,p.id)]), [t('exp.sharedRow'), list.filter(e=>!e.petId).reduce((a,e)=>a+(+e.amount||0),0)]].filter(x=>x[1]>0);
  const mx = Math.max(1, ...byCat.map(x=>x[1])), mxp = Math.max(1, ...byPet.map(x=>x[1]));
  const prev = monthSpend(addMonths(expMonth+'-01',-1).slice(0,7));
  const label = cap(new Date(expMonth+'-01T00:00').toLocaleDateString(locale(),{month:'long',year:'numeric'}));
  const bars = (arr,m) => arr.map(([l,v]) => `<div class="hbar"><span>${esc(l)}</span><div class="track"><span style="width:${v/m*100}%"></span></div><span style="text-align:right">${money(v)}</span></div>`).join('');
  return `${backBtn(t('more.back'),'more')}<div class="head"><div><h1>${t('exp.title')}</h1><p class="sub">${t('exp.sub')}</p></div><button class="btn primary" onclick="editExpense()">${t('exp.add')}</button></div>
  <div class="row" style="margin-bottom:16px"><button class="btn sm" onclick="shiftMonth(-1)" aria-label="‹">‹</button><b style="min-width:170px;text-align:center">${label}</b><button class="btn sm" onclick="shiftMonth(1)" aria-label="›">›</button></div>
  <div class="grid g4" style="margin-bottom:16px">${stat(money(total),t('exp.total'))}${stat(list.length,t('exp.purchases'))}${stat(prev?`${total>=prev?'+':''}${Math.round((total-prev)/prev*100)}%`:'—',t('exp.vsPrev'))}</div>
  <div class="grid g2" style="margin-bottom:16px"><div class="card"><h2>${t('exp.byCategory')}</h2>${bars(byCat,mx)||`<p class="muted sm">${t('exp.noneMonth')}</p>`}</div><div class="card"><h2>${t('exp.byPet')}</h2>${bars(byPet,mxp)||`<p class="muted sm">${t('exp.noneMonth')}</p>`}</div></div>
  <div class="card"><h2>${t('exp.transactions')}</h2><div class="list">${list.map(e => `<div class="li click" onclick="editExpense('${e.id}')"><div class="ic">${petIcon(e.petId)}</div><div class="grow"><div class="t">${esc(e.note||t('exp.'+e.category))}</div><div class="muted sm">${t('exp.'+e.category)} · ${esc(e.petId?petName(e.petId):t('common.shared'))} · ${fmt(e.date)}</div></div><b>${money(e.amount)}</b></div>`).join('') || `<div class="empty">${t('exp.noneLogged')}</div>`}</div></div>`;
}
function shiftMonth(n){ expMonth = addMonths(expMonth+'-01', n).slice(0,7); render(); }

/* ---------- views: settings ---------- */
function vData(){
  return `${backBtn(t('more.back'),'more')}<h1>${t('settings.title')}</h1><p class="sub">${t('settings.sub')}</p>
  <div class="grid g2">
    <div class="card"><h2>${t('settings.prefs')}</h2>
      <label class="fld"><span>${t('settings.language')}</span><select onchange="setLanguage(this.value)">${Object.entries(I18N).map(([k,v])=>`<option value="${k}" ${LANG===k?'selected':''}>${v._name}</option>`).join('')}</select></label>
      <label class="fld"><span>${t('settings.unit')}</span><select onchange="S.settings.unit=this.value;save();toast(t('common.saved'))">${['kg','lb'].map(u=>`<option value="${u}" ${S.settings.unit===u?'selected':''}>${t('unit.'+u)}</option>`).join('')}</select></label>
      <label class="fld"><span>${t('settings.currency')}</span><input value="${esc(S.settings.currency)}" maxlength="4" onchange="S.settings.currency=this.value||'֏';save();toast(t('common.saved'))"></label></div>
    <div class="card"><h2>${t('settings.backup')}</h2><p class="muted sm" style="margin-top:0">${t('settings.backupSub')}</p>
      <div class="row wrap"><button class="btn" onclick="exportData()">${t('settings.export')}</button><button class="btn" onclick="document.getElementById('importFile').click()">${t('settings.import')}</button></div>
      <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
      <div class="row wrap"><button class="btn sm" onclick="if(confirm(t('settings.demoConfirm'))){S=seed();save();go('today');toast(t('settings.demoDone'))}">${t('settings.demo')}</button><button class="btn danger sm" onclick="if(confirm(t('settings.clearConfirm'))){S={settings:S.settings,pets:[],tasks:[],done:{},health:[],reminders:[],expenses:[]};save();go('today');toast(t('settings.cleared'))}">${t('settings.clear')}</button></div></div>
  </div>`;
}
function exportData(){ const b = new Blob([JSON.stringify(S,null,2)],{type:'application/json'}), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `pawly-backup-${todayISO()}.json`; a.click(); URL.revokeObjectURL(a.href); }
document.getElementById('importFile').onchange = e => { const f = e.target.files[0]; if(!f) return; f.text().then(txt => { try { const d = JSON.parse(txt); if(!Array.isArray(d.pets)) throw 0; S = Object.assign({settings:{unit:'kg',currency:'֏'},pets:[],tasks:[],done:{},health:[],reminders:[],expenses:[]}, d); setLang(S.settings.lang || LANG); S.settings.lang = LANG; save(); go('today'); toast(t('settings.restored')); } catch(_){ alert(t('settings.badFile')); } }); e.target.value = ''; };

/* ---------- forms ---------- */
function field(f, v){
  const val = esc(v ?? f.def ?? ''), req = f.req ? 'required' : '';
  let inp;
  if(f.type==='select') inp = `<select name="${f.k}" ${req}>${Object.entries(f.opts).map(([k,l]) => `<option value="${esc(k)}" ${String(v??f.def??'')===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
  else if(f.type==='textarea') inp = `<textarea name="${f.k}" placeholder="${esc(f.ph||'')}">${val}</textarea>`;
  else inp = `<input name="${f.k}" type="${f.type||'text'}" value="${val}" placeholder="${esc(f.ph||'')}" ${f.type==='number'?'step="any" min="0"':''} ${req}>`;
  return `<label class="fld" ${f.id?`id="${f.id}"`:''}><span>${f.l}</span>${inp}</label>`;
}
function openForm({title, fields, data={}, onSave, onDelete, after}){
  const m = document.getElementById('modal');
  const rows = fields.map(f => Array.isArray(f) ? `<div class="two">${f.map(x=>field(x,data[x.k])).join('')}</div>` : field(f,data[f.k])).join('');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h3>${title}</h3><form id="frm">${rows}<div class="row" style="margin-top:18px">${onDelete?`<button type="button" class="btn danger" id="frmDel">${t('common.delete')}</button>`:''}<span class="grow"></span><button type="button" class="btn ghost" onclick="closeModal()">${t('common.cancel')}</button><button class="btn primary">${t('common.save')}</button></div></form></div>`;
  m.classList.add('open');
  const form = document.getElementById('frm'), flat = fields.flat();
  form.onsubmit = e => { e.preventDefault(); const fd = new FormData(form), out = {};
    flat.forEach(f => { let v = (fd.get(f.k) ?? '').toString().trim(); if(f.type==='number') v = v==='' ? null : Number(v); out[f.k] = v; });
    onSave(out); save(); closeModal(); render(); };
  if(onDelete) document.getElementById('frmDel').onclick = () => { if(confirm(t('common.deleteConfirm'))){ onDelete(); save(); closeModal(); render(); } };
  after && after(form);
  setTimeout(() => form.querySelector('input,select,textarea')?.focus(), 30);
}
function closeModal(){ document.getElementById('modal').classList.remove('open'); }
document.addEventListener('keydown', e => { if(e.key==='Escape') closeModal(); });
const petOpts = (shared) => Object.assign(shared ? {'':t('common.sharedAll')} : {}, Object.fromEntries(S.pets.map(p => [p.id, `${SPECIES[p.species]} ${p.name}`])));
function needPet(){ if(!S.pets.length){ toast(t('common.addPetFirst')); editPet(); return true; } return false; }

function editPet(id){
  const p = id ? pet(id) : null;
  openForm({ title: p ? t('form.petEdit',{name:esc(p.name)}) : t('form.petNew'), data: p || {species:'dog'},
    fields:[{k:'name',l:t('form.name'),req:1,ph:t('form.namePh')}, [{k:'species',l:t('pet.species'),type:'select',opts:optsOf(Object.keys(SPECIES),'species.',SPECIES)},{k:'breed',l:t('pet.breed'),ph:t('form.breedPh')}],
      [{k:'sex',l:t('pet.sex'),type:'select',opts:{'':'—',Female:t('sex.Female'),Male:t('sex.Male')}},{k:'birthday',l:t('pet.birthday'),type:'date'}], {k:'food',l:t('pet.diet'),ph:t('form.dietPh')},
      [{k:'vetName',l:t('pet.vet')},{k:'vetPhone',l:t('pet.vetPhone'),type:'tel'}], [{k:'microchip',l:t('pet.microchip')},{k:'insurance',l:t('pet.insurance')}], {k:'notes',l:t('pet.notes'),type:'textarea',ph:t('form.notesPh')}],
    onSave: d => { if(p) Object.assign(p,d); else { const n = {id:uid(),...d}; S.pets.push(n); petSel = n.id; petTab = 'overview'; view = 'pets'; toast(t('pet.added',{name:d.name})); } } });
}
function deletePet(id){
  const p = pet(id); if(!confirm(t('pet.removeConfirm',{name:p.name}))) return;
  S.pets = S.pets.filter(x => x.id!==id); ['tasks','health','reminders','expenses'].forEach(k => S[k] = S[k].filter(x => x.petId!==id));
  save(); go('pets'); toast(t('pet.removed',{name:p.name}));
}
function editTask(id, petId){
  if(needPet()) return;
  const tk = id ? S.tasks.find(x => x.id===id) : null;
  openForm({ title: t(tk ? 'form.taskEdit' : 'form.taskNew'), data: tk || {petId, type:'feed'},
    fields:[{k:'title',l:t('form.task'),req:1,ph:t('form.taskPh')}, {k:'petId',l:t('form.pet'),type:'select',opts:petOpts(false)}, [{k:'type',l:t('form.type'),type:'select',opts:optsOf(Object.keys(TASK),'task.',TASK)},{k:'time',l:t('form.time'),type:'time'}]],
    onSave: d => { if(tk) Object.assign(tk,d); else S.tasks.push({id:uid(),...d}); },
    onDelete: tk ? () => { S.tasks = S.tasks.filter(x => x.id!==id); } : null });
}
function toggleTask(id){ const k = todayISO()+'|'+id; if(S.done[k]) delete S.done[k]; else S.done[k] = true; pruneDone(); save(); render(); }
function pruneDone(){ const cut = addDays(todayISO(), -60); Object.keys(S.done).forEach(k => { if(k.slice(0,10) < cut) delete S.done[k]; }); }

function editHealth(id, preset={}){
  if(needPet()) return;
  const h = id ? S.health.find(x => x.id===id) : null;
  openForm({ title: t(h ? 'form.healthEdit' : 'form.healthNew'), data: h || {kind:'vet', date:todayISO(), ...preset, petId: preset.petId || petSel || S.pets[0].id},
    fields:[[{k:'petId',l:t('form.pet'),type:'select',opts:petOpts(false)},{k:'kind',l:t('form.type'),type:'select',opts:optsOf(Object.keys(HEALTH),'health.',HEALTH)}],
      {k:'title',l:t('form.title'),ph:t('form.titlePh')}, [{k:'date',l:t('form.date'),type:'date',req:1},{k:'nextDue',l:t('form.nextDue'),type:'date',id:'fDue'}],
      {k:'value',l:t('form.weight',{unit:unit()}),type:'number',id:'fVal'}, {k:'notes',l:t('pet.notes'),type:'textarea'}],
    after: form => { const sync = () => { const k = form.kind.value; document.getElementById('fVal').style.display = k==='weight' ? '' : 'none'; form.value.required = k==='weight'; }; form.kind.onchange = sync; sync(); },
    onSave: d => { if(d.kind!=='weight') d.value = null; d.title = d.title || (d.kind==='weight' ? t('health.weighIn') : t('health.'+d.kind)); if(h) Object.assign(h,d); else S.health.push({id:uid(),...d}); },
    onDelete: h ? () => { S.health = S.health.filter(x => x.id!==id); } : null });
}
function logAgain(id){
  const h = S.health.find(x => x.id===id); if(!h) return;
  const gap = h.nextDue && h.date ? diffDays(h.date, h.nextDue) : 0;
  editHealth(null, {petId:h.petId, kind:h.kind, title:h.title, date:todayISO(), nextDue: gap>0 ? addDays(todayISO(), gap) : '', notes:''});
}
function editReminder(id){
  const r = id ? S.reminders.find(x => x.id===id) : null;
  openForm({ title: t(r ? 'form.remEdit' : 'form.remNew'), data: r || {date:todayISO(), repeat:'none', petId: petSel||''},
    fields:[{k:'title',l:t('form.what'),req:1,ph:t('form.whatPh')}, {k:'petId',l:t('form.for'),type:'select',opts:petOpts(true)}, [{k:'date',l:t('form.date'),type:'date',req:1},{k:'time',l:t('form.time'),type:'time'}], {k:'repeat',l:t('form.repeat'),type:'select',opts:optsOf(REPEAT,'repeat.')}, {k:'notes',l:t('pet.notes'),ph:t('form.remNotesPh')}],
    onSave: d => { if(r) Object.assign(r,d); else S.reminders.push({id:uid(),done:false,...d}); },
    onDelete: r ? () => { S.reminders = S.reminders.filter(x => x.id!==id); } : null });
}
function completeReminder(id){
  const r = S.reminders.find(x => x.id===id); if(!r) return; r.done = true;
  if(r.repeat && r.repeat!=='none'){ let nd = r.date; const step = d => r.repeat==='weekly' ? addDays(d,7) : addMonths(d, r.repeat==='monthly' ? 1 : 12);
    do { nd = step(nd); } while(nd <= todayISO()); S.reminders.push({...r, id:uid(), date:nd, done:false}); toast(t('schedule.doneNext',{date:fmt(nd)})); }
  else toast(t('schedule.doneToast'));
  save(); render();
}
function reopenReminder(id){ const r = S.reminders.find(x => x.id===id); if(r){ r.done = false; save(); render(); } }
function editExpense(id, preset={}){
  const e = id ? S.expenses.find(x => x.id===id) : null;
  openForm({ title: t(e ? 'form.expEdit' : 'form.expNew'), data: e || {date:todayISO(), category:'food', petId:'', ...preset},
    fields:[[{k:'amount',l:t('form.amount',{cur:S.settings.currency}),type:'number',req:1},{k:'date',l:t('form.date'),type:'date',req:1}], [{k:'category',l:t('form.category'),type:'select',opts:optsOf(EXP,'exp.')},{k:'petId',l:t('form.for'),type:'select',opts:petOpts(true)}], {k:'note',l:t('form.description'),ph:t('form.descriptionPh')}],
    onSave: d => { if(e) Object.assign(e,d); else S.expenses.push({id:uid(),...d}); expMonth = d.date.slice(0,7); },
    onDelete: e ? () => { S.expenses = S.expenses.filter(x => x.id!==id); } : null });
}

/* ---------- boot ---------- */
load(); render(); loadPlaces();
// refresh "late" markers and the day rollover every minute
setInterval(() => {
  if(document.getElementById('modal').classList.contains('open')) return;
  if(view==='services' && !placeSel) renderPlaceList();   // refresh open/closed badges without rebuilding the map or losing search focus
  else render();
}, 60000);

// offline support + "Add to Home Screen" (only works when served over http/https)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
