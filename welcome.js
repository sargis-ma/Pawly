/* Pawly — interactive welcome on Home (shown until the first pet exists) + the «С чего начать» checklist.
 * The mascot reacts: it changes with the chosen species, asks its name, says hello once you type one,
 * and makes its sound when tapped. Name + species are enough to create the pet in one tap;
 * «Заполнить подробную анкету» opens the full form instead.
 * Loaded before app.js; everything here runs only at render time. */

const WEL = {sp:'dog', name:'', tab:'services', near:'all', boing:0};
const WEL_SPECIES = ['dog', 'cat', 'rabbit', 'other'];
const WEL_SHOP_PET = {dog:'dog', cat:'cat', rabbit:'rodent', other:'all'};

/* ---------- mascot: one small SVG per species, animated by CSS (blink, ears, bob) ---------- */
function welMascot(sp, happy){
  const eyes = (lx, rx, y) => `<g class="m-eyes m-open"><circle cx="${lx}" cy="${y}" r="5.2" fill="#2A2118"/><circle cx="${rx}" cy="${y}" r="5.2" fill="#2A2118"/>
      <circle cx="${lx+1.8}" cy="${y-1.8}" r="1.6" fill="#fff"/><circle cx="${rx+1.8}" cy="${y-1.8}" r="1.6" fill="#fff"/></g>
    <g class="m-happy" fill="none" stroke="#2A2118" stroke-width="3.2" stroke-linecap="round"><path d="M${lx-5} ${y+1}q5 -7 10 0"/><path d="M${rx-5} ${y+1}q5 -7 10 0"/></g>`;
  const blush = (lx, rx, y) => `<ellipse cx="${lx}" cy="${y}" rx="6" ry="3.6" fill="#F59A8E" opacity=".55"/><ellipse cx="${rx}" cy="${y}" rx="6" ry="3.6" fill="#F59A8E" opacity=".55"/>`;
  const parts = {
    dog: `<g class="m-ear m-ear-l"><ellipse cx="30" cy="66" rx="14" ry="25" transform="rotate(22 30 66)" fill="#C98648"/></g>
      <g class="m-ear m-ear-r"><ellipse cx="90" cy="66" rx="14" ry="25" transform="rotate(-22 90 66)" fill="#C98648"/></g>
      <circle cx="60" cy="72" r="33" fill="#F5D9A6"/><ellipse cx="74" cy="56" rx="11" ry="9" fill="#E9B97A" opacity=".7"/>
      <ellipse cx="60" cy="85" rx="17" ry="12.5" fill="#FFF4DF"/>
      ${eyes(47, 73, 68)}${blush(40, 80, 80)}
      <ellipse cx="60" cy="79" rx="5.8" ry="4.3" fill="#2A2118"/>
      <path d="M60 83v4M53 88q7 6 14 0" fill="none" stroke="#2A2118" stroke-width="2.2" stroke-linecap="round"/>
      <path class="m-tongue" d="M56 90q4 9 8 0z" fill="#F07A8A"/>`,
    cat: `<g class="m-ear m-ear-l"><path d="M30 56 34 22 56 44z" fill="#E59A4C"/><path d="M35 48 37 31 49 43z" fill="#F7B9B0"/></g>
      <g class="m-ear m-ear-r"><path d="M90 56 86 22 64 44z" fill="#E59A4C"/><path d="M85 48 83 31 71 43z" fill="#F7B9B0"/></g>
      <circle cx="60" cy="72" r="33" fill="#F2AE62"/>
      <path d="M52 42q8 6 16 0M50 50q10 6 20 0" fill="none" stroke="#D98A3D" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="60" cy="86" rx="15" ry="10.5" fill="#FFF1DE"/>
      ${eyes(47, 73, 70)}${blush(40, 80, 81)}
      <path d="M56 80h8l-4 4.5z" fill="#E7727F"/>
      <path d="M60 84.5q-3 5 -7 3M60 84.5q3 5 7 3" fill="none" stroke="#2A2118" stroke-width="2" stroke-linecap="round"/>
      <path d="M36 82h-14M37 87l-13 3M84 82h14M83 87l13 3" stroke="#8A6A4A" stroke-width="1.6" stroke-linecap="round"/>`,
    rabbit: `<g class="m-ear m-ear-l"><ellipse cx="45" cy="28" rx="9.5" ry="25" transform="rotate(-8 45 28)" fill="#F1ECE4"/><ellipse cx="45" cy="30" rx="4.6" ry="17" transform="rotate(-8 45 30)" fill="#F7B9B0"/></g>
      <g class="m-ear m-ear-r"><ellipse cx="75" cy="28" rx="9.5" ry="25" transform="rotate(8 75 28)" fill="#F1ECE4"/><ellipse cx="75" cy="30" rx="4.6" ry="17" transform="rotate(8 75 30)" fill="#F7B9B0"/></g>
      <circle cx="60" cy="74" r="31" fill="#F1ECE4"/>
      ${eyes(48, 72, 70)}${blush(41, 79, 82)}
      <ellipse cx="60" cy="81" rx="4.5" ry="3.3" fill="#E7727F"/>
      <path d="M60 84q-3 4 -6 2M60 84q3 4 6 2" fill="none" stroke="#2A2118" stroke-width="1.9" stroke-linecap="round"/>
      <rect x="56.6" y="87" width="6.8" height="6" rx="1.5" fill="#fff" stroke="#D9D2C6"/><path d="M60 87v6" stroke="#D9D2C6"/>`,
    other: `<g class="m-ear m-ear-l"><circle cx="36" cy="46" r="11" fill="#D9A066"/><circle cx="36" cy="46" r="5.5" fill="#F7B9B0"/></g>
      <g class="m-ear m-ear-r"><circle cx="84" cy="46" r="11" fill="#D9A066"/><circle cx="84" cy="46" r="5.5" fill="#F7B9B0"/></g>
      <circle cx="60" cy="74" r="32" fill="#E8B477"/>
      <ellipse cx="42" cy="86" rx="12" ry="10" fill="#FFF1DE"/><ellipse cx="78" cy="86" rx="12" ry="10" fill="#FFF1DE"/>
      <path d="M60 48v10" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".55"/>
      ${eyes(48, 72, 70)}${blush(38, 82, 80)}
      <ellipse cx="60" cy="80" rx="4" ry="3" fill="#B5636B"/>
      <path d="M60 83q-3 4 -6 2M60 83q3 4 6 2" fill="none" stroke="#2A2118" stroke-width="1.9" stroke-linecap="round"/>`
  };
  return `<svg class="m-svg ${happy ? 'happy' : ''}" viewBox="0 0 120 122" width="120" height="122" aria-hidden="true">
    <ellipse class="m-shadow" cx="60" cy="114" rx="30" ry="5" fill="#000" opacity=".18"/>
    <g class="m-body">${parts[sp] || parts.dog}</g></svg>`;
}
const welBubble = () => WEL.name.trim() ? t('wel.hello', {name: esc(WEL.name.trim())}) : t('wel.ask');

/* ---------- "Всё для вашей собаки": tiles depend on species and the tab ---------- */
const WEL_SERVICE_TILES = {dog:['p:vet','p:grooming','m:walking','m:training'], cat:['p:vet','p:grooming','m:sitting','m:visits'],
  rabbit:['p:vet','m:sitting','m:visits','p:grooming'], other:['p:vet','m:sitting','m:visits','p:grooming']};
const WEL_MASTER_TILES = {dog:['walking','sitting','training','visits'], cat:['sitting','visits','grooming','vet'], rabbit:['sitting','visits','vet','grooming'], other:['sitting','visits','vet','grooming']};
const WEL_SHOP_TILES = {dog:['food','treats','toys','ammo'], cat:['food','treats','toys','litter'], rabbit:['food','treats','beds','care'], other:['food','treats','care','health']};
const WEL_TONES = ['lav','cream','green','mustard'];
const welCount = type => (PL?.places || []).filter(p => p.type === type).length;
function welTiles(){
  const tile = (i, ic, title, sub, act) => `<button class="gl wel-tile tone-${WEL_TONES[i % 4]}" onclick="${act}"><span class="gl-ic">${ic}</span><span class="gl-val">${title}</span><span class="gl-sub">${sub}</span></button>`;
  const master = (k, i) => tile(i, SPEC_CATS[k] || '🐾', esc(t('cat.' + k)), t('wel.m.' + k), `welMasters('${k}')`);
  if(WEL.tab === 'shop') return WEL_SHOP_TILES[WEL.sp].map((k, i) => tile(i, SHOP_CATS[k] || '🐾', esc(t('sc.' + k)), t('wel.shopSub'), `welShop('${k}')`)).join('');
  if(WEL.tab === 'masters') return WEL_MASTER_TILES[WEL.sp].map(master).join('');
  return WEL_SERVICE_TILES[WEL.sp].map((x, i) => { const [kind, k] = x.split(':');
    if(kind === 'm') return master(k, i);
    const n = welCount(k), sub = !PL ? '…' : k === 'vet' ? t('wel.vetsIn', {n}) : t('wel.salons', {n});
    return tile(i, PLACE_ICON[k] || '📍', k === 'vet' ? t('wel.clinics') : esc(typeLabel(k)), sub, `welPlaces('${k}')`); }).join('');
}
function welForBlock(){
  const tab = (k, label) => `<button role="tab" aria-selected="${WEL.tab===k}" class="${WEL.tab===k?'on':''}" onclick="welTab('${k}')">${label}</button>`;
  return `<h2>${t('wel.for.' + WEL.sp)}</h2>
    <div class="seg wel-seg" role="tablist">${tab('services', t('nav.services'))}${tab('shop', t('nav.shop'))}${tab('masters', t('mk.masters'))}</div>
    <div class="htiles wel-tiles">${welTiles()}</div>`;
}

/* ---------- "Рядом с вами": chips, a small map, the three closest/open places ---------- */
let WMAP = null, WMARKERS = null;
const welNearList = () => (PL?.places || []).filter(p => WEL.near === 'all' || p.type === WEL.near)
  .sort((a,b) => pf.me ? (placeDist(a) ?? 1e9) - (placeDist(b) ?? 1e9) : (openState(b).open - openState(a).open) || a.name.localeCompare(b.name));
function welNearBlock(){
  if(plErr) return '';
  const all = PL?.places || [], chip = (k, label, n) => `<button class="chip ${WEL.near===k?'on':''}" onclick="welNear('${k}')" aria-pressed="${WEL.near===k}">${label} · ${n}</button>`;
  const list = welNearList().slice(0, 3).map(p => `<div class="wel-place" role="button" tabindex="0" onclick="go('services','${p.id}')" onkeydown="if(event.key==='Enter')go('services','${p.id}')">
      <span class="wel-pin pin t-${p.type}"><span>${PLACE_ICON[p.type] || '📍'}</span></span>
      <div class="grow"><div class="t">${esc(p.name)}</div><div class="muted sm">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</div><div class="wel-open">${openPill(p)}${distPill(p)}</div></div>${icon('chevR', 18)}</div>`).join('');
  return `<h2>${t('wel.near')}</h2>
    <div class="chips wel-chips">${chip('all', t('wel.all'), all.length)}${chip('vet', t('wel.clinicsShort'), welCount('vet'))}${chip('grooming', esc(typeLabel('grooming')), welCount('grooming'))}</div>
    <div class="card wel-mapcard"><div id="welMap" class="wel-map"></div>
      <div class="wel-places">${PL ? list : `<p class="muted sm" style="margin:6px 4px">${t('services.loading')}</p>`}</div>
      <button class="btn ghost sm full" onclick="pf.mode='map';pf.type=WEL.near;go('services')">${t('wel.allMap')} ›</button></div>`;
}
function welMap(){
  const el = document.getElementById('welMap'); if(!el || !PL) return;
  if(!window.L){ loadLeaflet().then(welMap).catch(() => { el.innerHTML = `<div class="empty sm">🗺 ${t('map.offline')}</div>`; }); return; }
  if(!WMAP || WMAP.getContainer() !== el){
    if(WMAP) WMAP.remove();
    const touch = matchMedia('(hover:none)').matches;   // on phones the page scrolls over the map; the list and pins still open places
    WMAP = L.map(el, {zoomControl:false, scrollWheelZoom:false, dragging:!touch, touchZoom:false, doubleClickZoom:false, keyboard:false}).setView(YEREVAN, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(WMAP);
    WMARKERS = L.layerGroup().addTo(WMAP);
  }
  WMARKERS.clearLayers();
  const ps = welNearList().filter(hasGeo);
  ps.forEach(p => L.marker([p.lat, p.lng], {title:p.name, icon:L.divIcon({className:'', html:`<div class="pin t-${p.type}"><span>${PLACE_ICON[p.type]||'📍'}</span></div>`, iconSize:[34,34], iconAnchor:[17,34]})})
    .addTo(WMARKERS).on('click', () => go('services', p.id)));
  if(ps.length) WMAP.fitBounds(L.latLngBounds(ps.map(p => [p.lat, p.lng])).pad(0.15), {maxZoom:14, animate:false});
}

/* ---------- «С чего начать»: three steps, also shown on Home after the first pet until done or hidden ---------- */
function startSteps(){
  const vetIds = new Set((PL?.places || []).filter(p => p.type === 'vet').map(p => p.id));
  const favPlaces = favs().place;
  return [
    {k:'pet', done: S.pets.length > 0, act: S.pets.length ? `go('pets')` : `welFocusName()`},
    {k:'notify', done: !!S.settings.pushOn || ('Notification' in window && Notification.permission === 'granted'), act: `go('notify')`},
    {k:'vet', done: S.pets.some(p => p.vetName) || favPlaces.some(id => !PL || vetIds.has(id)), act: `welPlaces('vet')`}];
}
const showStart = () => !S.settings.startHidden && startSteps().some(s => !s.done);
function startBlock(){
  const steps = startSteps(), n = steps.filter(s => s.done).length, C = 2 * Math.PI * 26;
  return `<section class="card wel-start" aria-label="${esc(t('wel.start'))}">
    ${S.pets.length ? `<button class="iconbtn sm wel-start-x" onclick="S.settings.startHidden=1;save();render()" aria-label="${t('wel.hide')}">✕</button>` : ''}
    <div class="row wel-start-h"><div class="wel-ring" role="img" aria-label="${n}/3"><svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" stroke-width="6"/>
      <circle cx="32" cy="32" r="26" fill="none" stroke="var(--ok)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - n/3)}" transform="rotate(-90 32 32)"/></svg><b>${n}/3</b></div>
      <div class="grow"><h2>${t('wel.start')}</h2><p class="muted sm">${t('wel.startSub')}</p></div></div>
    ${steps.map(s => `<button class="wel-step ${s.done ? 'done' : ''}" onclick="${s.act}"><span class="wel-check">${s.done ? '✓' : ''}</span><span class="grow">${t('wel.s.' + s.k)}</span>${icon('chevR', 18)}</button>`).join('')}
  </section>`;
}

/* ---------- the whole welcome screen ---------- */
function vWelcome(){
  if(!PL && !plErr) loadPlaces();
  const sp = (k) => `<button class="wel-sp ${WEL.sp===k?'on':''}" onclick="welSpecies('${k}')" aria-pressed="${WEL.sp===k}"><span class="wel-sp-ic">${SPECIES[k]}</span>${k === 'other' ? t('wel.other') : t('species.' + k)}</button>`;
  return `<div class="today welcome">
  <div class="topbar"><div class="grow"><p class="muted sm">${cap(new Date().toLocaleDateString(locale(),{weekday:'long',month:'long',day:'numeric'}))}</p><h1>${t('today.welcome')}</h1></div>
    ${themeBtn()}<button class="iconbtn me" onclick="go('profile')" aria-label="${t('nav.profile')}">${icon('user')}</button></div>
  <section class="wel-hero">
    <div class="wel-meet"><button class="mascot" id="welMascot" onclick="welPoke()" aria-label="${esc(t('wel.poke'))}">${welMascot(WEL.sp, !!WEL.name.trim())}</button>
      <div class="wel-bubble" id="welBubble" aria-live="polite">${welBubble()}</div></div>
    <label class="wel-q">${t('wel.who')}</label>
    <div class="wel-sps">${WEL_SPECIES.map(sp).join('')}</div>
    <label class="wel-q" for="welName">${t('wel.nameQ')}</label>
    <input id="welName" class="wel-input" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('wel.namePh'))}" value="${esc(WEL.name)}" oninput="welName(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();welCreate()}">
    <button class="wel-create" onclick="welCreate()">${t('wel.create')}</button>
    <button class="wel-more" onclick="editPet(null,{species:WEL.sp,name:WEL.name.trim()})">${t('wel.more')}</button>
  </section>
  <section class="block" id="welFor">${welForBlock()}</section>
  <section class="block" id="welNear">${welNearBlock()}</section>
  <div class="block">${startBlock()}</div>
  </div>`;
}
function afterWelcomeRender(){ welMap(); }
// places.json arrived: refresh only the parts that use it (keeps the name field focused)
function welPlacesReady(){
  const f = document.getElementById('welFor'), n = document.getElementById('welNear');
  if(f) f.innerHTML = welForBlock();
  if(n){ n.innerHTML = welNearBlock(); welMap(); }
}

/* ---------- interactions ---------- */
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function welSetMascot(pop){
  const m = document.getElementById('welMascot'), b = document.getElementById('welBubble'); if(!m) return;
  m.innerHTML = welMascot(WEL.sp, !!WEL.name.trim());
  if(pop && !reduceMotion()){ m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); }
  if(b) b.innerHTML = welBubble();
}
function welSpecies(k){
  WEL.sp = k;
  document.querySelectorAll('.wel-sp').forEach(b => { const on = b.getAttribute('onclick').includes(`'${k}'`); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  welSetMascot(true);
  const f = document.getElementById('welFor'); if(f) f.innerHTML = welForBlock();
}
function welName(v){
  const had = !!WEL.name.trim(); WEL.name = v;
  const b = document.getElementById('welBubble'); if(b) b.innerHTML = welBubble();
  if(had !== !!v.trim()) welSetMascot(!had);
  document.getElementById('welName')?.classList.remove('shake');
}
const WEL_SOUND = {dog:'wel.woof', cat:'wel.meow', rabbit:'wel.crunch', other:'wel.squeak'};
function welPoke(){
  const m = document.getElementById('welMascot'), b = document.getElementById('welBubble'); if(!m) return;
  navigator.vibrate?.(8);
  if(!reduceMotion()){ m.classList.remove('boing'); void m.offsetWidth; m.classList.add('boing'); }
  if(b){ b.textContent = t(WEL_SOUND[WEL.sp]); clearTimeout(WEL.boing); WEL.boing = setTimeout(() => { if(document.getElementById('welBubble')) document.getElementById('welBubble').innerHTML = welBubble(); }, 1400); }
}
function welFocusName(){
  const i = document.getElementById('welName'); if(!i) return;
  i.scrollIntoView({block:'center', behavior: reduceMotion() ? 'auto' : 'smooth'}); i.focus({preventScroll:true});
}
function welCreate(){
  const name = WEL.name.trim(), i = document.getElementById('welName');
  if(!name){
    const b = document.getElementById('welBubble'); if(b) b.textContent = t('wel.needName');
    if(i){ i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); i.focus(); }
    return;
  }
  const p = {id:uid(), name, species:WEL.sp};
  const done = () => { S.pets.push(p); save(); WEL.name = ''; todayIdx = S.pets.length - 1; render(); window.scrollTo(0, 0); toast(t('wel.created', {name})); };
  const m = document.getElementById('welMascot');
  if(m && !reduceMotion()){ m.classList.remove('boing'); void m.offsetWidth; m.classList.add('boing'); setTimeout(done, 420); } else done();
}
function welTab(k){ WEL.tab = k; const f = document.getElementById('welFor'); if(f) f.innerHTML = welForBlock(); }
function welNear(k){ WEL.near = k; const n = document.getElementById('welNear'); if(n){ n.innerHTML = welNearBlock(); welMap(); } }
function welPlaces(type){ MK.mode = 'places'; Object.assign(pf, {type, q:'', district:'all', openNow:false, mode:'list'}); go('services'); }
function welMasters(cat){ MK.mode = 'masters'; MK.cat = cat; go('services'); }
function welShop(cat){ Object.assign(SF, {pet: WEL_SHOP_PET[S.pets[0]?.species] || WEL_SHOP_PET[WEL.sp] || 'all', cat, q:'', sale:false}); go('shop'); }
