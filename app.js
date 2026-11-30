/* ---------- constants ---------- */
const KEY = 'pawly-v1';
const SPECIES = {dog:'🐕',cat:'🐈',bird:'🦜',rabbit:'🐇',fish:'🐠',reptile:'🦎',rodent:'🐹',other:'🐾'};
const TASK = {feed:['🍽️','Feeding'],walk:['🦮','Walk / exercise'],meds:['💊','Medication'],groom:['🧼','Grooming / hygiene'],play:['🎾','Play / training'],other:['✅','Other']};
const HEALTH = {vaccine:['💉','Vaccination'],vet:['🩺','Vet visit'],medication:['💊','Medication / treatment'],weight:['⚖️','Weight'],symptom:['📝','Symptom / note']};
const EXP = {food:'Food & treats',vet:'Vet & meds',grooming:'Grooming',supplies:'Supplies & toys',insurance:'Insurance',other:'Other'};
const REPEAT = {none:'Does not repeat',weekly:'Every week',monthly:'Every month',yearly:'Every year'};

/* ---------- date helpers ---------- */
const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset()*60000); return z.toISOString().slice(0,10); };
const todayISO = () => iso(new Date());
const addDays = (s,n) => { const d = new Date(s+'T00:00'); d.setDate(d.getDate()+n); return iso(d); };
const addMonths = (s,n) => { const d = new Date(s+'T00:00'); d.setMonth(d.getMonth()+n); return iso(d); };
const diffDays = (a,b) => Math.round((new Date(b+'T00:00') - new Date(a+'T00:00'))/864e5);
const fmt = (s,opt={month:'short',day:'numeric'}) => s ? new Date(s+'T00:00').toLocaleDateString(undefined,opt) : '';
const fmtLong = s => fmt(s,{month:'short',day:'numeric',year:'numeric'});
const fmtTime = t => { if(!t) return ''; const [h,m] = t.split(':'); const d = new Date(); d.setHours(+h,+m); return d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}); };
const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
function rel(s){ const n = diffDays(todayISO(), s); if(n===0) return 'Today'; if(n===1) return 'Tomorrow'; if(n===-1) return 'Yesterday'; if(n<0) return `${-n} days overdue`; if(n<7) return `In ${n} days`; return fmt(s); }
function age(b){ if(!b) return ''; const d = new Date(b+'T00:00'), n = new Date(); let m = (n.getFullYear()-d.getFullYear())*12 + n.getMonth()-d.getMonth(); if(n.getDate()<d.getDate()) m--; if(m<1) return 'under 1 month'; if(m<12) return `${m} mo`; const y = Math.floor(m/12); return `${y} yr${y>1?'s':''}${m%12?` ${m%12} mo`:''}`; }

/* ---------- misc helpers ---------- */
const uid = () => Math.random().toString(36).slice(2,10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pet = id => S.pets.find(p => p.id === id);
const petName = id => pet(id)?.name || 'All pets';
const petIcon = id => SPECIES[pet(id)?.species] || '🐾';
const money = n => S.settings.currency + (Math.round(n*100)/100).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
const byTime = (a,b) => (a.time||'99').localeCompare(b.time||'99');
const byDateDesc = (a,b) => b.date.localeCompare(a.date);
function toast(msg){ const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('show'), 1800); }

/* ---------- state ---------- */
let S, view = 'today', petSel = null, hf = {pet:'all', kind:'all'}, expMonth = todayISO().slice(0,7);
function load(){ try { const r = localStorage.getItem(KEY); if(r){ S = JSON.parse(r); S.settings ||= {unit:'kg',currency:'$'}; return; } } catch(e){} S = seed(); save(); }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }

function seed(){
  const t = todayISO(), d = n => addDays(t,n), L = 'luna', M = 'milo';
  const s = {
    settings:{unit:'kg',currency:'$'},
    pets:[
      {id:L,name:'Luna',species:'dog',breed:'Golden Retriever',sex:'Female',birthday:d(-1500),food:'Salmon & rice kibble — 2 cups/day',vetName:'Greenfield Animal Clinic',vetPhone:'(555) 201-3344',microchip:'985 112 004 553 210',insurance:'PetShield — Policy #PS-48211',notes:'Loves fetch. Mild hip stiffness, on a joint supplement.'},
      {id:M,name:'Milo',species:'cat',breed:'Tabby',sex:'Male',birthday:d(-850),food:'Wet food AM, dry food PM',vetName:'Greenfield Animal Clinic',vetPhone:'(555) 201-3344',microchip:'',insurance:'',notes:'Indoor only. Shy with strangers.'}
    ],
    tasks:[
      {id:'t1',petId:L,title:'Breakfast',type:'feed',time:'07:30'},
      {id:'t2',petId:L,title:'Joint supplement',type:'meds',time:'07:30'},
      {id:'t3',petId:L,title:'Morning walk (30 min)',type:'walk',time:'08:00'},
      {id:'t4',petId:L,title:'Dinner',type:'feed',time:'18:00'},
      {id:'t5',petId:L,title:'Evening walk',type:'walk',time:'19:30'},
      {id:'t6',petId:M,title:'Wet food breakfast',type:'feed',time:'07:00'},
      {id:'t7',petId:M,title:'Fresh water',type:'other',time:'07:00'},
      {id:'t8',petId:M,title:'Play session',type:'play',time:'17:00'},
      {id:'t9',petId:M,title:'Dinner',type:'feed',time:'18:30'},
      {id:'t10',petId:M,title:'Clean litter box',type:'groom',time:'20:00'}
    ],
    done:{},
    health:[
      {id:uid(),petId:L,kind:'vaccine',title:'Rabies',date:d(-300),nextDue:d(65),notes:'3-year vaccine'},
      {id:uid(),petId:L,kind:'vaccine',title:'DHPP',date:d(-20),nextDue:d(345),notes:''},
      {id:uid(),petId:L,kind:'vet',title:'Annual check-up',date:d(-20),notes:'All good. Watch the hips; keep weight stable.'},
      {id:uid(),petId:L,kind:'medication',title:'Heartworm prevention',date:d(-27),nextDue:d(3),notes:'Monthly chewable'},
      {id:uid(),petId:L,kind:'weight',title:'Weigh-in',date:d(-180),value:28.1},
      {id:uid(),petId:L,kind:'weight',title:'Weigh-in',date:d(-120),value:28.6},
      {id:uid(),petId:L,kind:'weight',title:'Weigh-in',date:d(-60),value:29.2},
      {id:uid(),petId:L,kind:'weight',title:'Weigh-in',date:d(-20),value:29.0},
      {id:uid(),petId:M,kind:'vaccine',title:'FVRCP',date:d(-370),nextDue:d(-5),notes:'Booster overdue'},
      {id:uid(),petId:M,kind:'medication',title:'Flea & tick treatment',date:d(-25),nextDue:d(5),notes:'Topical'},
      {id:uid(),petId:M,kind:'symptom',title:'Sneezing',date:d(-9),notes:'Mild, cleared up after 2 days.'},
      {id:uid(),petId:M,kind:'weight',title:'Weigh-in',date:d(-150),value:4.6},
      {id:uid(),petId:M,kind:'weight',title:'Weigh-in',date:d(-75),value:4.9},
      {id:uid(),petId:M,kind:'weight',title:'Weigh-in',date:d(-9),value:5.1}
    ],
    reminders:[
      {id:uid(),petId:L,title:'Grooming appointment',date:d(3),time:'10:00',repeat:'none',notes:'Happy Paws Salon',done:false},
      {id:uid(),petId:M,title:'Vet visit — FVRCP booster',date:d(6),time:'15:30',repeat:'none',notes:'',done:false},
      {id:uid(),petId:'',title:'Order pet food',date:d(1),time:'',repeat:'monthly',notes:'',done:false},
      {id:uid(),petId:L,title:'Trim nails',date:d(-1),time:'',repeat:'monthly',notes:'',done:false}
    ],
    expenses:[]
  };
  const ex = [[L,'food',64.99,-26,'Kibble 30 lb bag'],[M,'food',38.5,-22,'Wet food case'],[L,'vet',145,-20,'Annual check-up + DHPP'],[M,'supplies',24.99,-15,'Scratching post'],[L,'supplies',18,-11,'Chew toys'],[M,'vet',32,-25,'Flea treatment'],[L,'insurance',42,-3,'Monthly premium'],[L,'food',12.49,-2,'Training treats'],[M,'grooming',0,-1,'']];
  ex.filter(e=>e[2]>0).forEach(([p,c,a,o,n]) => s.expenses.push({id:uid(),petId:p,category:c,amount:a,date:d(o),note:n}));
  const hm = nowHM();
  s.tasks.forEach(x => { if(x.time < hm && x.time < '12:00') s.done[t+'|'+x.id] = true; });
  return s;
}

/* ---------- derived ---------- */
function superseded(h){ return S.health.some(o => o !== h && o.petId===h.petId && o.kind===h.kind && o.title.trim().toLowerCase()===h.title.trim().toLowerCase() && o.date > h.date); }
function dueItems(days){
  const end = addDays(todayISO(), days), out = [];
  S.reminders.filter(r => !r.done && r.date <= end).forEach(r => out.push({type:'rem',id:r.id,date:r.date,time:r.time,title:r.title,petId:r.petId,icon:'📅',sub:r.notes}));
  S.health.filter(h => h.nextDue && h.nextDue <= end && !superseded(h)).forEach(h => out.push({type:'health',id:h.id,date:h.nextDue,title:`${h.title} due`,petId:h.petId,icon:HEALTH[h.kind][0],sub:HEALTH[h.kind][1]}));
  return out.sort((a,b) => (a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
}
const overdueCount = () => dueItems(0).filter(i => i.date < todayISO()).length;
const monthSpend = (m, pid) => S.expenses.filter(e => e.date.startsWith(m) && (!pid || e.petId===pid)).reduce((a,e) => a + (+e.amount||0), 0);

/* ---------- navigation ---------- */
const NAV = [['today','🏠','Today'],['pets','🐾','Pets'],['health','🩺','Health'],['schedule','📅','Schedule'],['services','📍','Services'],['expenses','💳','Expenses'],['data','⚙️','Settings']];
function go(v, p=null){ view = v; petSel = v==='pets' ? p : null; placeSel = v==='services' ? p : null; render(); window.scrollTo(0,0); }
function renderNav(){
  const od = overdueCount();
  document.getElementById('nav').innerHTML = `<div class="brand">🐾 Paw<span>ly</span></div>` + NAV.map(([k,ic,l]) =>
    `<button class="nav-btn ${view===k?'active':''}" onclick="go('${k}')"><span class="ic">${ic}</span>${l}${k==='schedule'&&od?`<span class="badge">${od}</span>`:''}</button>`).join('');
}
function render(){
  renderNav();
  const V = {today:vToday, pets:vPets, health:vHealth, schedule:vSchedule, services:vServices, expenses:vExpenses, data:vData};
  document.getElementById('main').innerHTML = V[view]();
  renderPlaceList();
}

/* ---------- views: today ---------- */
function vToday(){
  const t = todayISO(), hm = nowHM();
  if(!S.pets.length) return `<h1>Welcome to Pawly 🐾</h1><p class="sub">Your pets' care, health and needs in one place.</p><div class="card empty"><div class="e">🐶🐱</div><p>Add your first pet to get started.</p><button class="btn primary" onclick="editPet()">+ Add a pet</button></div>`;
  const doneN = S.tasks.filter(x => S.done[t+'|'+x.id]).length;
  const items = dueItems(14), over = items.filter(i => i.date < t), soon = items.filter(i => i.date >= t);
  const h = new Date().getHours(), greet = h<12 ? 'Good morning' : h<18 ? 'Good afternoon' : 'Good evening';
  const next = S.tasks.filter(x => !S.done[t+'|'+x.id]).sort(byTime)[0];
  return `
  <h1>${greet} 👋</h1>
  <p class="sub">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}${next?` · Next up: <b>${esc(next.title)}</b> for ${esc(petName(next.petId))}${next.time?` at ${fmtTime(next.time)}`:''}`:' · Every task is done for today 🎉'}</p>
  <div class="grid g4">
    ${stat(`${doneN}/${S.tasks.length}`,'Care tasks done today')}
    ${stat(soon.filter(i=>diffDays(t,i.date)<=7).length,'Due in the next 7 days')}
    ${stat(over.length,'Overdue', over.length?'var(--danger)':'')}
    ${stat(money(monthSpend(t.slice(0,7))),'Spent this month')}
  </div>
  ${over.length ? `<div class="alert"><b>⚠️ Needs attention</b>${over.map(i => `<div class="item"><span>${i.icon}</span><span class="grow"><b style="color:inherit">${esc(i.title)}</b> · ${esc(petName(i.petId))}</span><span class="pill bad">${rel(i.date)}</span>${resolveBtn(i)}</div>`).join('')}</div>` : ''}
  <div class="grid g2" style="margin-top:18px">
    <div class="grid">${S.pets.map(p => routineCard(p, hm)).join('')}</div>
    <div class="card"><div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">Coming up · next 14 days</h2><button class="btn sm" onclick="editReminder()">+ Reminder</button></div>
      <div class="list">${soon.length ? soon.map(dueRow).join('') : `<p class="muted sm">Nothing scheduled. Enjoy the quiet! 🌿</p>`}</div>
    </div>
  </div>`;
}
const stat = (n,l,c='') => `<div class="card stat"><div class="n" style="${c?`color:${c}`:''}">${n}</div><div class="l">${l}</div></div>`;
function resolveBtn(i){ return i.type==='rem' ? `<button class="btn sm" onclick="completeReminder('${i.id}')">Mark done</button>` : `<button class="btn sm" onclick="logAgain('${i.id}')">Log it</button>`; }
function dueRow(i){
  const n = diffDays(todayISO(), i.date), cls = n<0 ? 'bad' : n<=2 ? 'warn' : '';
  return `<div class="li"><div class="ic">${i.icon}</div><div class="grow"><div class="t">${esc(i.title)}</div><div class="muted sm">${petIcon(i.petId)} ${esc(petName(i.petId))}${i.time?` · ${fmtTime(i.time)}`:''}${i.sub?` · ${esc(i.sub)}`:''}</div></div><div style="text-align:right"><span class="pill ${cls}">${rel(i.date)}</span><div style="margin-top:6px">${resolveBtn(i)}</div></div></div>`;
}
function routineCard(p, hm){
  const t = todayISO(), ts = S.tasks.filter(x => x.petId===p.id).sort(byTime);
  const d = ts.filter(x => S.done[t+'|'+x.id]).length, pct = ts.length ? Math.round(d/ts.length*100) : 0;
  return `<div class="card">
    <div class="row"><div class="avatar">${SPECIES[p.species]||'🐾'}</div><div class="grow"><b>${esc(p.name)}'s day</b><div class="muted sm">${ts.length?`${d} of ${ts.length} done`:'No routine yet'}</div></div><button class="btn ghost sm" onclick="editTask(null,'${p.id}')">+ Task</button></div>
    ${ts.length ? `<div class="bar"><span style="width:${pct}%"></span></div>` : ''}
    ${ts.map(x => { const on = !!S.done[t+'|'+x.id], late = !on && x.time && x.time < hm;
      return `<label class="check ${on?'on':''}"><input type="checkbox" ${on?'checked':''} onchange="toggleTask('${x.id}')"><span class="tick"></span><span>${TASK[x.type]?.[0]||'✅'}</span><span class="grow tt">${esc(x.title)}</span><span class="sm ${late?'late':'muted'}">${fmtTime(x.time)}${late?' · late':''}</span></label>`; }).join('')
      || `<p class="muted sm" style="margin:10px 0 0">Add feeding, walks, meds and more — they reset every day.</p>`}
  </div>`;
}

/* ---------- views: pets ---------- */
function vPets(){
  if(petSel && pet(petSel)) return vPet(pet(petSel));
  return `<div class="head"><div><h1>Your pets</h1><p class="sub">${S.pets.length} ${S.pets.length===1?'pet':'pets'} in your care</p></div><button class="btn primary" onclick="editPet()">+ Add pet</button></div>
  ${S.pets.length ? `<div class="grid g3">${S.pets.map(p => {
    const w = latestWeight(p.id), od = dueItems(0).filter(i => i.petId===p.id && i.date < todayISO()).length;
    return `<div class="card petcard" onclick="go('pets','${p.id}')"><div class="row"><div class="avatar lg">${SPECIES[p.species]||'🐾'}</div><div class="grow"><div style="font-size:18px;font-weight:700">${esc(p.name)}</div><div class="muted sm">${esc(p.breed||cap(p.species))}${p.birthday?` · ${age(p.birthday)}`:''}</div></div></div>
      <div class="row wrap" style="margin-top:14px;gap:6px">${w?`<span class="pill">⚖️ ${w.value} ${S.settings.unit}</span>`:''}<span class="pill">${S.tasks.filter(x=>x.petId===p.id).length} daily tasks</span>${od?`<span class="pill bad">${od} overdue</span>`:`<span class="pill ok">Up to date</span>`}</div></div>`; }).join('')}</div>`
  : `<div class="card empty"><div class="e">🐾</div><p>No pets yet.</p><button class="btn primary" onclick="editPet()">+ Add your first pet</button></div>`}`;
}
const cap = s => s ? s[0].toUpperCase()+s.slice(1) : '';
const latestWeight = pid => S.health.filter(h => h.petId===pid && h.kind==='weight' && h.value!=null).sort(byDateDesc)[0];
function vPet(p){
  const ts = S.tasks.filter(x => x.petId===p.id).sort(byTime), hs = S.health.filter(h => h.petId===p.id).sort(byDateDesc);
  const m = todayISO().slice(0,7), yr = todayISO().slice(0,4);
  const yearSpend = S.expenses.filter(e => e.petId===p.id && e.date.startsWith(yr)).reduce((a,e)=>a+(+e.amount||0),0);
  const kv = [['Species',cap(p.species)],['Breed',p.breed],['Sex',p.sex],['Birthday',p.birthday?`${fmtLong(p.birthday)} (${age(p.birthday)})`:''],['Diet',p.food],['Vet',p.vetName],['Vet phone',p.vetPhone?`<a href="tel:${esc(p.vetPhone)}" style="color:var(--accent)">${esc(p.vetPhone)}</a>`:''],['Microchip',p.microchip],['Insurance',p.insurance],['Notes',p.notes]].filter(x => x[1]);
  return `<button class="btn ghost sm back" onclick="go('pets')">← All pets</button>
  <div class="head"><div class="row"><div class="avatar lg">${SPECIES[p.species]||'🐾'}</div><div><h1>${esc(p.name)}</h1><p class="sub">${esc(p.breed||cap(p.species))}${p.birthday?` · ${age(p.birthday)} old`:''}</p></div></div>
    <div class="row wrap"><button class="btn" onclick="editHealth(null,{petId:'${p.id}'})">+ Health record</button><button class="btn" onclick="editPet('${p.id}')">Edit profile</button></div></div>
  <div class="grid g2">
    <div class="card"><h2>Profile</h2><dl class="kv">${kv.map(([k,v]) => `<dt>${k}</dt><dd>${k==='Vet phone'?v:esc(v)}</dd>`).join('')}</dl></div>
    <div class="card"><div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">Daily routine</h2><button class="btn sm" onclick="editTask(null,'${p.id}')">+ Task</button></div>
      <div class="list">${ts.map(x => `<div class="li click" onclick="editTask('${x.id}')"><div class="ic">${TASK[x.type]?.[0]||'✅'}</div><div class="grow"><div class="t">${esc(x.title)}</div><div class="muted sm">${TASK[x.type]?.[1]||''}</div></div><span class="muted sm">${fmtTime(x.time)||'Any time'}</span></div>`).join('') || '<p class="muted sm">No routine tasks yet.</p>'}</div></div>
    <div class="card"><div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">Weight trend</h2><button class="btn sm" onclick="editHealth(null,{petId:'${p.id}',kind:'weight',title:'Weigh-in'})">+ Weigh-in</button></div>${weightChart(p.id)}</div>
    <div class="card"><h2>Spending</h2><div class="grid g4" style="grid-template-columns:1fr 1fr"><div><div style="font-size:22px;font-weight:700">${money(monthSpend(m,p.id))}</div><div class="muted sm">This month</div></div><div><div style="font-size:22px;font-weight:700">${money(yearSpend)}</div><div class="muted sm">This year</div></div></div>
      <button class="btn sm" style="margin-top:14px" onclick="editExpense(null,{petId:'${p.id}'})">+ Add expense</button></div>
  </div>
  <div class="card" style="margin-top:16px"><h2>Health history</h2><div class="list">${hs.map(healthRow).join('') || '<p class="muted sm">No health records yet.</p>'}</div></div>
  <p style="margin-top:22px"><button class="btn danger sm" onclick="deletePet('${p.id}')">Remove ${esc(p.name)}</button></p>`;
}
function weightChart(pid){
  const u = S.settings.unit, w = S.health.filter(h => h.petId===pid && h.kind==='weight' && h.value!=null).sort((a,b)=>a.date.localeCompare(b.date));
  if(w.length < 2) return `<p class="muted sm">${w.length?`Latest: <b>${w[0].value} ${u}</b> on ${fmtLong(w[0].date)}. `:'No weigh-ins yet. '}Log at least two to see a trend.</p>`;
  const W = 340, H = 140, PX = 26, PT = 22, PB = 22, vs = w.map(x => +x.value);
  let mn = Math.min(...vs), mx = Math.max(...vs); if(mx-mn < .5){ mn -= .3; mx += .3; }
  const t0 = new Date(w[0].date).getTime(), span = (new Date(w.at(-1).date).getTime() - t0) || 1;
  const X = d => PX + (new Date(d).getTime()-t0)/span*(W-2*PX), Y = v => PT + (1-(v-mn)/(mx-mn))*(H-PT-PB);
  const pts = w.map(x => [X(x.date), Y(x.value)]), last = w.at(-1), first = w[0], ch = (last.value - first.value);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight over time">
    <line x1="${PX}" x2="${W-PX}" y1="${H-PB}" y2="${H-PB}" stroke="var(--line)"/>
    <polyline points="${pts.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(([x,y],i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"><title>${fmtLong(w[i].date)}: ${w[i].value} ${u}</title></circle><text x="${x.toFixed(1)}" y="${(y-9).toFixed(1)}" text-anchor="middle">${w[i].value}</text>`).join('')}
    <text x="${PX}" y="${H-6}" text-anchor="start">${fmt(first.date)}</text><text x="${W-PX}" y="${H-6}" text-anchor="end">${fmt(last.date)}</text>
  </svg><p class="muted sm" style="margin:6px 0 0">Latest <b style="color:var(--text)">${last.value} ${u}</b> · ${ch>=0?'+':''}${ch.toFixed(1)} ${u} since ${fmt(first.date)}</p>`;
}

/* ---------- views: health ---------- */
function healthRow(h){
  const live = h.nextDue && !superseded(h), n = live ? diffDays(todayISO(), h.nextDue) : null;
  const pill = live ? `<span class="pill ${n<0?'bad':n<=14?'warn':'ok'}">${n<0?'Overdue':'Next'} · ${n<0?rel(h.nextDue):fmtLong(h.nextDue)}</span>` : '';
  return `<div class="li click" onclick="editHealth('${h.id}')"><div class="ic">${HEALTH[h.kind]?.[0]||'📝'}</div><div class="grow"><div class="t">${esc(h.title)}${h.kind==='weight'&&h.value!=null?` · ${h.value} ${S.settings.unit}`:''}</div><div class="muted sm">${petIcon(h.petId)} ${esc(petName(h.petId))} · ${HEALTH[h.kind]?.[1]||''} · ${fmtLong(h.date)}</div>${h.notes?`<div class="sm" style="margin-top:3px">${esc(h.notes)}</div>`:''}</div>${pill}</div>`;
}
function vHealth(){
  const list = S.health.filter(h => (hf.pet==='all'||h.petId===hf.pet) && (hf.kind==='all'||h.kind===hf.kind)).sort(byDateDesc);
  const due = dueItems(60).filter(i => i.type==='health' && (hf.pet==='all'||i.petId===hf.pet));
  return `<div class="head"><div><h1>Health records</h1><p class="sub">Vaccinations, vet visits, medications, weight and symptoms</p></div><button class="btn primary" onclick="editHealth(null,{petId:hf.pet!=='all'?hf.pet:''})">+ Add record</button></div>
  <div class="chips">${chip('Everyone', hf.pet==='all', "hf.pet='all'")}${S.pets.map(p => chip(`${SPECIES[p.species]} ${esc(p.name)}`, hf.pet===p.id, `hf.pet='${p.id}'`)).join('')}</div>
  ${due.length ? `<div class="card" style="margin-bottom:16px"><h2>Due within 60 days</h2><div class="list">${due.map(dueRow).join('')}</div></div>` : ''}
  <div class="chips">${chip('All types', hf.kind==='all', "hf.kind='all'")}${Object.entries(HEALTH).map(([k,[ic,l]]) => chip(`${ic} ${l}`, hf.kind===k, `hf.kind='${k}'`)).join('')}</div>
  <div class="card"><div class="list">${list.map(healthRow).join('') || '<div class="empty">No records match.</div>'}</div></div>`;
}
const chip = (label, on, act) => `<button class="chip ${on?'on':''}" onclick="${act};render()">${label}</button>`;

/* ---------- views: schedule ---------- */
function vSchedule(){
  const t = todayISO(), open = S.reminders.filter(r => !r.done).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
  const groups = [['Overdue', open.filter(r => r.date < t)], ['Today', open.filter(r => r.date === t)], ['Next 7 days', open.filter(r => r.date > t && diffDays(t,r.date) <= 7)], ['Later', open.filter(r => diffDays(t,r.date) > 7)]];
  const done = S.reminders.filter(r => r.done).sort(byDateDesc).slice(0,10);
  const row = r => `<div class="li"><label class="check ${r.done?'on':''}" style="border:0;padding:4px" onclick="event.stopPropagation()"><input type="checkbox" ${r.done?'checked':''} onchange="${r.done?`reopenReminder('${r.id}')`:`completeReminder('${r.id}')`}"><span class="tick"></span></label><div class="grow click" style="cursor:pointer" onclick="editReminder('${r.id}')"><div class="t ${r.done?'muted':''}" style="${r.done?'text-decoration:line-through':''}">${esc(r.title)}</div><div class="muted sm">${petIcon(r.petId)} ${esc(petName(r.petId))}${r.time?` · ${fmtTime(r.time)}`:''}${r.repeat&&r.repeat!=='none'?` · 🔁 ${REPEAT[r.repeat]}`:''}${r.notes?` · ${esc(r.notes)}`:''}</div></div><span class="pill ${!r.done&&r.date<t?'bad':''}">${r.done?fmt(r.date):rel(r.date)}</span></div>`;
  return `<div class="head"><div><h1>Schedule</h1><p class="sub">Appointments, errands and recurring reminders. Health due-dates show on Today and Health.</p></div><button class="btn primary" onclick="editReminder()">+ Reminder</button></div>
  <div class="grid">${groups.filter(g => g[1].length).map(([n,rs]) => `<div class="card"><h2 style="${n==='Overdue'?'color:var(--danger)':''}">${n}</h2><div class="list">${rs.map(row).join('')}</div></div>`).join('') || `<div class="card empty"><div class="e">📅</div><p>No upcoming reminders.</p></div>`}
  ${done.length ? `<div class="card"><h2 class="muted">Recently completed</h2><div class="list">${done.map(row).join('')}</div></div>` : ''}</div>`;
}

/* ---------- views: services (places from data/places.json) ---------- */
let PL = null, plErr = false, placeSel = null, pf = {q:'', type:'all', district:'all', openNow:false, mode:'list', me:null, locating:false, recenter:false, mapView:null};
const DAYS = ['sun','mon','tue','wed','thu','fri','sat'];
const DAY_LABEL = {mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
const PLACE_ICON = {vet:'🩺',grooming:'✂️',shop:'🛍️',hotel:'🏨',training:'🎓'};
const CUR = {AMD:'֏',USD:'$',EUR:'€',RUB:'₽'};
const PLACE_TYPES = {vet:'Vet clinic', grooming:'Grooming', shop:'Pet shop', hotel:'Pet hotel', training:'Training'};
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
    v == null || v === '' ? [] : Array.isArray(v) ? v : String(v).split(',').map(r => r.trim().split('-').map(t => t.trim())).filter(r => r.length === 2)]));
  const places = (Array.isArray(d) ? d : d.places || []).map(p => ({...p,
    hours: hoursOf(p.hours),
    services: (p.services || []).map(s => 'priceFrom' in s && !('price' in s) ? {...s, price: s.priceFrom, from: true} : s)}));
  const types = {...PLACE_TYPES, ...(d.types || {})};
  return {...(Array.isArray(d) ? {} : d), types: Object.fromEntries(Object.entries(types).filter(([k]) => places.some(p => p.type === k))), currency: d.currency || 'AMD', places};
}
const districtOf = p => p.district || 'District not specified';
function fmtDuration(m){ if(!m) return ''; if(m % 1440 === 0) return `${m/1440} day${m > 1440 ? 's' : ''}`; const h = Math.floor(m/60), r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; }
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
  if(s.always) return `<span class="pill ok">● Open 24/7</span>`;
  if(s.open) return `<span class="pill ${s.soon?'warn':'ok'}">● ${s.soon?'Closes soon':'Open now'} · until ${fmtTime(s.until)}</span>`;
  if(s.time == null) return `<span class="pill">Closed</span>`;
  const when = s.day===0 ? '' : s.day===1 ? 'tomorrow ' : DAY_LABEL[DAYS[(new Date().getDay()+s.day)%7]].slice(0,3)+' ';
  return `<span class="pill">Closed · opens ${when}${fmtTime(s.time)}</span>`;
}
const priceFmt = n => { const c = PL?.currency || 'AMD', sym = CUR[c] || c; const v = Math.round(n).toLocaleString(); return c==='AMD' || !CUR[c] ? `${v} ${sym}` : `${sym}${v}`; };
function priceText(s){ if(s.price == null) return '<span class="muted">цена уточняется</span>'; if(s.price === 0 && !s.priceMax) return 'Free'; return s.priceMax ? `${priceFmt(s.price)} – ${priceFmt(s.priceMax)}` : `${s.from ? 'from ' : ''}${priceFmt(s.price)}`; }
const minPrice = p => { const v = (p.services||[]).map(s => s.price).filter(n => n > 0); return v.length ? Math.min(...v) : null; };
// distance in km between two {lat,lng} points (haversine)
function distKm(a, b){ const R = 6371, r = x => x*Math.PI/180, dLat = r(b.lat-a.lat), dLng = r(b.lng-a.lng);
  const h = Math.sin(dLat/2)**2 + Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLng/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
const hasGeo = p => p.lat != null && p.lng != null;
const placeDist = p => pf.me && hasGeo(p) ? distKm(pf.me, p) : null;
const fmtDist = km => km < 1 ? `${Math.round(km*1000/10)*10} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
const distPill = p => { const d = placeDist(p); return d == null ? '' : `<span class="pill">📍 ${fmtDist(d)}</span>`; };
function filteredPlaces(){
  const q = pf.q.trim().toLowerCase();
  return (PL?.places||[]).filter(p => (pf.type==='all' || p.type===pf.type) && (pf.district==='all' || p.district===pf.district) && (!pf.openNow || openState(p).open)
    && (!q || [p.name, p.address, p.district, p.description, PL.types?.[p.type], ...(p.features||[]), ...(p.services||[]).map(s => s.name)].join(' ').toLowerCase().includes(q)))
    .sort((a,b) => pf.me ? (placeDist(a) ?? 1e9) - (placeDist(b) ?? 1e9) : (openState(b).open - openState(a).open) || a.name.localeCompare(b.name));
}
function setPlaceMode(m){ pf.mode = m; render(); }
function nearMe(){
  if(pf.me){ pf.me = null; render(); return; }                       // second tap turns it off
  if(!navigator.geolocation){ toast('Location is not available on this device'); return; }
  pf.locating = true; render();
  navigator.geolocation.getCurrentPosition(
    pos => { pf.locating = false; pf.me = {lat:pos.coords.latitude, lng:pos.coords.longitude}; pf.recenter = true; render(); toast('Sorted by distance from you'); },
    err => { pf.locating = false; render(); toast(err.code === 1 ? 'Location access was denied — allow it in your browser settings' : "Couldn't get your location"); },
    {enableHighAccuracy:true, timeout:10000, maximumAge:60000});
}
function vServices(){
  if(placeSel){ const p = PL?.places.find(x => x.id===placeSel); if(p) return vPlace(p); }
  const head = `<div class="head"><div><h1>Services</h1><p class="sub">Vets, groomers, pet shops, hotels and trainers near you</p></div>
    <div class="seg" role="tablist" aria-label="View">${[['list','☰ List'],['map','🗺 Map']].map(([k,l]) => `<button role="tab" aria-selected="${pf.mode===k}" class="${pf.mode===k?'on':''}" onclick="setPlaceMode('${k}')">${l}</button>`).join('')}</div></div>`;
  if(plErr) return head + `<div class="card empty"><div class="e">📍</div><p>Couldn't load the list of places.<br><span class="sm">Check your connection — or if you opened index.html as a file, open the app from its web address instead.</span></p><button class="btn" onclick="plErr=false;loadPlaces();render()">Try again</button></div>`;
  if(!PL){ loadPlaces(); return head + `<div class="card empty">Loading places…</div>`; }
  const types = PL.types || {}, districts = [...new Set(PL.places.map(p => p.district).filter(Boolean))].sort();
  return head + `
  <div class="search"><span>🔍</span><input id="placeSearch" type="search" placeholder="Search by name, service or address" value="${esc(pf.q)}" oninput="pf.q=this.value;renderPlaceList()" autocomplete="off"></div>
  <div class="chips">${chip('All types', pf.type==='all', "pf.type='all'")}${Object.entries(types).map(([k,l]) => chip(`${PLACE_ICON[k]||'📍'} ${esc(l)}`, pf.type===k, `pf.type='${k}'`)).join('')}</div>
  <div class="row wrap" style="margin-bottom:16px">
    <select class="select" aria-label="District" onchange="pf.district=this.value;render()"><option value="all">All districts</option>${districts.map(d => `<option ${pf.district===d?'selected':''}>${esc(d)}</option>`).join('')}</select>
    <button class="chip ${pf.openNow?'on':''}" onclick="pf.openNow=!pf.openNow;render()">● Open now</button>
    <button class="chip ${pf.me?'on':''}" onclick="nearMe()" ${pf.locating?'disabled':''}>${pf.locating ? '⏳ Locating…' : pf.me ? '📍 Near me ✕' : '📍 Near me'}</button>
    <span class="grow"></span><span class="muted sm" id="placeCount"></span>
  </div>
  ${pf.mode==='map' ? `<div class="mapwrap card"><div id="placeMap"></div><div class="legend">${Object.entries(types).map(([k,l]) => `<span><i class="dot t-${k}"></i>${esc(l)}</span>`).join('')}</div></div>` : `<div class="grid g2" id="placeList"></div>`}`;
}
function renderPlaceList(){
  const count = document.getElementById('placeCount'); if(!count) return;
  const list = filteredPlaces();
  count.textContent = `${list.length} ${list.length===1?'place':'places'}`;
  if(pf.mode==='map') return renderPlaceMap(list);
  document.getElementById('placeList').innerHTML = list.map(p => { const mp = minPrice(p);
    return `<div class="card placecard" role="button" tabindex="0" onclick="go('services','${p.id}')" onkeydown="if(event.key==='Enter')go('services','${p.id}')">
      <div class="row" style="align-items:flex-start"><div class="avatar">${PLACE_ICON[p.type]||'📍'}</div><div class="grow"><div class="t">${esc(p.name)}</div><div class="muted sm">${esc(PL.types?.[p.type]||p.type)} · ${esc(districtOf(p))}</div></div></div>
      <div class="muted sm" style="margin:10px 0">${esc(p.address)}</div>
      <div class="row wrap" style="gap:6px">${openPill(p)}${distPill(p)}${mp!=null?`<span class="pill">from ${priceFmt(mp)}</span>`:''}</div></div>`; }).join('')
    || `<div class="card empty" style="grid-column:1/-1"><div class="e">🔎</div><p>No places match.</p><button class="btn sm" onclick="Object.assign(pf,{q:'',type:'all',district:'all',openNow:false});render()">Clear filters</button></div>`;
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
    el.innerHTML = `<div class="empty">Loading map…</div>`;
    loadLeaflet().then(() => renderPlaceList()).catch(() => { el.innerHTML = `<div class="empty"><div class="e">🗺</div><p>The map needs an internet connection.</p><button class="btn sm" onclick="renderPlaceList()">Try again</button></div>`; });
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
      .bindTooltip(`<b>${esc(p.name)}</b><br>${esc(PL.types?.[p.type]||p.type)} · ${open ? 'Open now' : 'Closed'}${d!=null?` · ${fmtDist(d)}`:''}`, {direction:'top', offset:[0,-30]})
      .on('click', () => go('services', p.id));
  });
  if(pf.me){
    L.circleMarker([pf.me.lat, pf.me.lng], {radius:8, color:'#fff', weight:3, fillColor:'#2b7cff', fillOpacity:1}).addTo(LMARKERS).bindTooltip('You are here');
    if(pf.recenter){ pf.recenter = false; const near = list.filter(hasGeo).slice(0,3).map(p => [p.lat, p.lng]);
      LMAP.fitBounds(L.latLngBounds([[pf.me.lat, pf.me.lng], ...near]).pad(0.2), {maxZoom:15}); }
  }
}
function vPlace(p){
  const today = DAYS[new Date().getDay()], order = ['mon','tue','wed','thu','fri','sat','sun'];
  const route = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat!=null && p.lng!=null ? `${p.lat},${p.lng}` : `${p.name}, ${p.address}`)}`;
  const hours = is247(p) ? `<p style="margin:0">Open 24 hours, every day</p>` : `<dl class="kv hours">${order.map(d => `<dt class="${d===today?'today':''}">${DAY_LABEL[d]}</dt><dd class="${d===today?'today':''}">${(p.hours?.[d]||[]).length ? p.hours[d].map(([a,b]) => `${fmtTime(a)} – ${fmtTime(b)}`).join(', ') : '<span class="muted">Closed</span>'}</dd>`).join('')}</dl>`;
  return `<button class="btn ghost sm back" onclick="go('services')">← All services</button>
  <div class="head"><div class="row" style="align-items:flex-start"><div class="avatar lg">${PLACE_ICON[p.type]||'📍'}</div><div><h1>${esc(p.name)}</h1><p class="sub" style="margin:2px 0 8px">${esc(PL.types?.[p.type]||p.type)} · ${esc(districtOf(p))}</p><div class="row wrap" style="gap:6px">${openPill(p)}${distPill(p)}</div></div></div></div>
  <div class="actions">
    ${p.phone ? `<a class="btn" href="tel:${esc(p.phone.replace(/[^\d+]/g,''))}">📞 Call</a>` : ''}
    <a class="btn" href="${route}" target="_blank" rel="noopener">🧭 Directions</a>
    <button class="btn primary" onclick="toast('Онлайн-запись — скоро')">📅 Book</button>
  </div>
  <div class="grid g2">
    <div class="grid">
      <div class="card"><h2>About</h2>${p.description?`<p style="margin:0 0 12px">${esc(p.description)}</p>`:''}
        <dl class="kv"><dt>Address</dt><dd>${esc(p.address)}</dd>${p.phone?`<dt>Phone</dt><dd><a href="tel:${esc(p.phone.replace(/[^\d+]/g,''))}" style="color:var(--accent)">${esc(p.phone)}</a></dd>`:''}</dl>
        ${(p.features||[]).length ? `<div class="row wrap" style="gap:6px;margin-top:12px">${p.features.map(f => `<span class="pill">${esc(f)}</span>`).join('')}</div>` : ''}</div>
      <div class="card"><h2>Opening hours</h2>${hours}</div>
    </div>
    <div class="card"><h2>Services & prices</h2><div class="list">${(p.services||[]).map(s => `<div class="li"><div class="grow"><div>${esc(s.name)}</div>${s.duration||s.note?`<div class="muted sm">${[s.duration?`⏱ ${fmtDuration(s.duration)}`:'', s.note?esc(s.note):''].filter(Boolean).join(' · ')}</div>`:''}</div><b class="price">${priceText(s)}</b></div>`).join('') || '<p class="muted sm">No services listed.</p>'}</div>
      ${PL.updated||PL.source?`<p class="muted sm" style="margin:12px 0 0">${PL.source?`Source: ${esc(PL.source)}`:`Prices updated ${fmtLong(PL.updated)}`} · prices and durations are approximate, check with the place.</p>`:''}</div>
  </div>`;
}

/* ---------- views: expenses ---------- */
function vExpenses(){
  const list = S.expenses.filter(e => e.date.startsWith(expMonth)).sort(byDateDesc), total = list.reduce((a,e)=>a+(+e.amount||0),0);
  const byCat = Object.keys(EXP).map(k => [EXP[k], list.filter(e=>e.category===k).reduce((a,e)=>a+(+e.amount||0),0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const byPet = [...S.pets.map(p => [`${SPECIES[p.species]} ${p.name}`, monthSpend(expMonth,p.id)]), ['🏠 Shared', list.filter(e=>!e.petId).reduce((a,e)=>a+(+e.amount||0),0)]].filter(x=>x[1]>0);
  const mx = Math.max(1, ...byCat.map(x=>x[1])), mxp = Math.max(1, ...byPet.map(x=>x[1]));
  const prev = monthSpend(addMonths(expMonth+'-01',-1).slice(0,7));
  const label = new Date(expMonth+'-01T00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const bars = (arr,m) => arr.map(([l,v]) => `<div class="hbar"><span>${esc(l)}</span><div class="track"><span style="width:${v/m*100}%"></span></div><span style="text-align:right">${money(v)}</span></div>`).join('');
  return `<div class="head"><div><h1>Expenses</h1><p class="sub">Know what your pets really cost</p></div><button class="btn primary" onclick="editExpense()">+ Add expense</button></div>
  <div class="row" style="margin-bottom:16px"><button class="btn sm" onclick="shiftMonth(-1)">‹</button><b style="min-width:150px;text-align:center">${label}</b><button class="btn sm" onclick="shiftMonth(1)">›</button></div>
  <div class="grid g4" style="margin-bottom:16px">${stat(money(total),'Total this month')}${stat(list.length,'Purchases')}${stat(prev?`${total>=prev?'+':''}${Math.round((total-prev)/prev*100)}%`:'—','vs. previous month')}</div>
  <div class="grid g2" style="margin-bottom:16px"><div class="card"><h2>By category</h2>${bars(byCat,mx)||'<p class="muted sm">No spending this month.</p>'}</div><div class="card"><h2>By pet</h2>${bars(byPet,mxp)||'<p class="muted sm">No spending this month.</p>'}</div></div>
  <div class="card"><h2>Transactions</h2><div class="list">${list.map(e => `<div class="li click" onclick="editExpense('${e.id}')"><div class="ic">${petIcon(e.petId)}</div><div class="grow"><div class="t">${esc(e.note||EXP[e.category])}</div><div class="muted sm">${EXP[e.category]} · ${esc(e.petId?petName(e.petId):'Shared')} · ${fmt(e.date)}</div></div><b>${money(e.amount)}</b></div>`).join('') || '<div class="empty">No expenses logged for this month.</div>'}</div></div>`;
}
function shiftMonth(n){ expMonth = addMonths(expMonth+'-01', n).slice(0,7); render(); }

/* ---------- views: settings ---------- */
function vData(){
  return `<h1>Settings</h1><p class="sub">Your data is stored privately on this device.</p>
  <div class="grid g2">
    <div class="card"><h2>Preferences</h2>
      <label class="fld"><span>Weight unit</span><select onchange="S.settings.unit=this.value;save();toast('Saved')">${['kg','lb'].map(u=>`<option ${S.settings.unit===u?'selected':''}>${u}</option>`).join('')}</select></label>
      <label class="fld"><span>Currency symbol</span><input value="${esc(S.settings.currency)}" maxlength="4" onchange="S.settings.currency=this.value||'$';save();toast('Saved')"></label></div>
    <div class="card"><h2>Backup & restore</h2><p class="muted sm" style="margin-top:0">Export everything as a file — handy for backups or sharing with a pet sitter or vet.</p>
      <div class="row wrap"><button class="btn" onclick="exportData()">⬇ Export backup</button><button class="btn" onclick="document.getElementById('importFile').click()">⬆ Import backup</button></div>
      <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
      <div class="row wrap"><button class="btn sm" onclick="if(confirm('Replace all data with the demo pets?')){S=seed();save();go('today');toast('Demo data loaded')}">Load demo data</button><button class="btn danger sm" onclick="if(confirm('Delete ALL pets and records? This cannot be undone.')){S={settings:S.settings,pets:[],tasks:[],done:{},health:[],reminders:[],expenses:[]};save();go('today');toast('All data cleared')}">Clear all data</button></div></div>
  </div>`;
}
function exportData(){ const b = new Blob([JSON.stringify(S,null,2)],{type:'application/json'}), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `pawly-backup-${todayISO()}.json`; a.click(); URL.revokeObjectURL(a.href); }
document.getElementById('importFile').onchange = e => { const f = e.target.files[0]; if(!f) return; f.text().then(txt => { try { const d = JSON.parse(txt); if(!Array.isArray(d.pets)) throw 0; S = Object.assign({settings:{unit:'kg',currency:'$'},pets:[],tasks:[],done:{},health:[],reminders:[],expenses:[]}, d); save(); go('today'); toast('Backup restored'); } catch(_){ alert('That file is not a valid Pawly backup.'); } }); e.target.value = ''; };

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
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h3>${title}</h3><form id="frm">${rows}<div class="row" style="margin-top:18px">${onDelete?'<button type="button" class="btn danger" id="frmDel">Delete</button>':''}<span class="grow"></span><button type="button" class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn primary">Save</button></div></form></div>`;
  m.classList.add('open');
  const form = document.getElementById('frm'), flat = fields.flat();
  form.onsubmit = e => { e.preventDefault(); const fd = new FormData(form), out = {};
    flat.forEach(f => { let v = (fd.get(f.k) ?? '').toString().trim(); if(f.type==='number') v = v==='' ? null : Number(v); out[f.k] = v; });
    onSave(out); save(); closeModal(); render(); };
  if(onDelete) document.getElementById('frmDel').onclick = () => { if(confirm('Delete this item?')){ onDelete(); save(); closeModal(); render(); } };
  after && after(form);
  setTimeout(() => form.querySelector('input,select,textarea')?.focus(), 30);
}
function closeModal(){ document.getElementById('modal').classList.remove('open'); }
document.addEventListener('keydown', e => { if(e.key==='Escape') closeModal(); });
const petOpts = (shared) => Object.assign(shared ? {'':'🏠 Shared / all pets'} : {}, Object.fromEntries(S.pets.map(p => [p.id, `${SPECIES[p.species]} ${p.name}`])));
function needPet(){ if(!S.pets.length){ toast('Add a pet first'); editPet(); return true; } return false; }

function editPet(id){
  const p = id ? pet(id) : null;
  openForm({ title: p ? `Edit ${esc(p.name)}` : 'Add a pet', data: p || {species:'dog'},
    fields:[{k:'name',l:'Name',req:1,ph:'e.g. Bella'}, [{k:'species',l:'Species',type:'select',opts:Object.fromEntries(Object.keys(SPECIES).map(k=>[k,`${SPECIES[k]} ${cap(k)}`]))},{k:'breed',l:'Breed',ph:'e.g. Labrador'}],
      [{k:'sex',l:'Sex',type:'select',opts:{'':'—',Female:'Female',Male:'Male'}},{k:'birthday',l:'Birthday',type:'date'}], {k:'food',l:'Diet / feeding notes',ph:'Brand, amount, allergies…'},
      [{k:'vetName',l:'Vet clinic'},{k:'vetPhone',l:'Vet phone',type:'tel'}], [{k:'microchip',l:'Microchip #'},{k:'insurance',l:'Insurance'}], {k:'notes',l:'Notes',type:'textarea',ph:'Personality, allergies, behaviour…'}],
    onSave: d => { if(p) Object.assign(p,d); else { const n = {id:uid(),...d}; S.pets.push(n); petSel = n.id; view = 'pets'; toast(`${d.name} added 🎉`); } } });
}
function deletePet(id){
  const p = pet(id); if(!confirm(`Remove ${p.name}? This also deletes their routine, health records, reminders and expenses.`)) return;
  S.pets = S.pets.filter(x => x.id!==id); ['tasks','health','reminders','expenses'].forEach(k => S[k] = S[k].filter(x => x.petId!==id));
  save(); go('pets'); toast(`${p.name} removed`);
}
function editTask(id, petId){
  if(needPet()) return;
  const t = id ? S.tasks.find(x => x.id===id) : null;
  openForm({ title: t ? 'Edit routine task' : 'New daily task', data: t || {petId, type:'feed'},
    fields:[{k:'title',l:'Task',req:1,ph:'e.g. Breakfast, Evening walk, Insulin shot'}, {k:'petId',l:'Pet',type:'select',opts:petOpts(false)}, [{k:'type',l:'Type',type:'select',opts:Object.fromEntries(Object.entries(TASK).map(([k,[i,l]])=>[k,`${i} ${l}`]))},{k:'time',l:'Time (optional)',type:'time'}]],
    onSave: d => { if(t) Object.assign(t,d); else S.tasks.push({id:uid(),...d}); },
    onDelete: t ? () => { S.tasks = S.tasks.filter(x => x.id!==id); } : null });
}
function toggleTask(id){ const k = todayISO()+'|'+id; if(S.done[k]) delete S.done[k]; else S.done[k] = true; pruneDone(); save(); render(); }
function pruneDone(){ const cut = addDays(todayISO(), -60); Object.keys(S.done).forEach(k => { if(k.slice(0,10) < cut) delete S.done[k]; }); }

function editHealth(id, preset={}){
  if(needPet()) return;
  const h = id ? S.health.find(x => x.id===id) : null;
  openForm({ title: h ? 'Edit health record' : 'New health record', data: h || {kind:'vet', date:todayISO(), petId:S.pets[0].id, ...preset, petId: preset.petId || S.pets[0].id},
    fields:[[{k:'petId',l:'Pet',type:'select',opts:petOpts(false)},{k:'kind',l:'Type',type:'select',opts:Object.fromEntries(Object.entries(HEALTH).map(([k,[i,l]])=>[k,`${i} ${l}`]))}],
      {k:'title',l:'Title',ph:'e.g. Rabies, Dental cleaning, Limping'}, [{k:'date',l:'Date',type:'date',req:1},{k:'nextDue',l:'Next due (optional)',type:'date',id:'fDue'}],
      {k:'value',l:`Weight (${S.settings.unit})`,type:'number',id:'fVal'}, {k:'notes',l:'Notes',type:'textarea'}],
    after: form => { const sync = () => { const k = form.kind.value; document.getElementById('fVal').style.display = k==='weight' ? '' : 'none'; form.value.required = k==='weight'; }; form.kind.onchange = sync; sync(); },
    onSave: d => { if(d.kind!=='weight') d.value = null; d.title = d.title || (d.kind==='weight' ? 'Weigh-in' : HEALTH[d.kind][1]); if(h) Object.assign(h,d); else S.health.push({id:uid(),...d}); },
    onDelete: h ? () => { S.health = S.health.filter(x => x.id!==id); } : null });
}
function logAgain(id){
  const h = S.health.find(x => x.id===id); if(!h) return;
  const gap = h.nextDue && h.date ? diffDays(h.date, h.nextDue) : 0;
  editHealth(null, {petId:h.petId, kind:h.kind, title:h.title, date:todayISO(), nextDue: gap>0 ? addDays(todayISO(), gap) : '', notes:''});
}
function editReminder(id){
  const r = id ? S.reminders.find(x => x.id===id) : null;
  openForm({ title: r ? 'Edit reminder' : 'New reminder', data: r || {date:todayISO(), repeat:'none', petId: petSel||''},
    fields:[{k:'title',l:'What',req:1,ph:'e.g. Vet appointment, Buy litter'}, {k:'petId',l:'For',type:'select',opts:petOpts(true)}, [{k:'date',l:'Date',type:'date',req:1},{k:'time',l:'Time (optional)',type:'time'}], {k:'repeat',l:'Repeat',type:'select',opts:REPEAT}, {k:'notes',l:'Notes',ph:'Location, what to bring…'}],
    onSave: d => { if(r) Object.assign(r,d); else S.reminders.push({id:uid(),done:false,...d}); },
    onDelete: r ? () => { S.reminders = S.reminders.filter(x => x.id!==id); } : null });
}
function completeReminder(id){
  const r = S.reminders.find(x => x.id===id); if(!r) return; r.done = true;
  if(r.repeat && r.repeat!=='none'){ let nd = r.date; const step = d => r.repeat==='weekly' ? addDays(d,7) : addMonths(d, r.repeat==='monthly' ? 1 : 12);
    do { nd = step(nd); } while(nd <= todayISO()); S.reminders.push({...r, id:uid(), date:nd, done:false}); toast(`Done ✓ — next one ${fmt(nd)}`); }
  else toast('Done ✓');
  save(); render();
}
function reopenReminder(id){ const r = S.reminders.find(x => x.id===id); if(r){ r.done = false; save(); render(); } }
function editExpense(id, preset={}){
  const e = id ? S.expenses.find(x => x.id===id) : null;
  openForm({ title: e ? 'Edit expense' : 'New expense', data: e || {date:todayISO(), category:'food', petId:'', ...preset},
    fields:[[{k:'amount',l:`Amount (${S.settings.currency})`,type:'number',req:1},{k:'date',l:'Date',type:'date',req:1}], [{k:'category',l:'Category',type:'select',opts:EXP},{k:'petId',l:'For',type:'select',opts:petOpts(true)}], {k:'note',l:'Description',ph:'e.g. 30 lb kibble bag'}],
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
