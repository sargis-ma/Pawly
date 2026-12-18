/* Pawly: the welcome screen on Home, shown while there are no pets yet (vToday → vWelcome).
 * Everything here stays on the phone. The chosen species and name live only in WEL until the
 * pet form is saved; the only stored flag is S.settings.seenPlace (this device only, see sync.js). */
const WEL = {sp:'dog', name:'', tab:'services', filt:'all', sel:null, shown:false, confetti:false};
const WEL_SPECIES = ['dog', 'cat', 'rabbit', 'other'];
const welReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let WMAP = null, WMARKERS = null;

/* ---------- mascots (viewBox 0 0 120 112) ---------- */
function welMascot(sp){
  const ink = '#3A2E28';
  const eyes = `<circle cx="47" cy="60" r="5.5" fill="#1F1D1A"/><circle cx="73" cy="60" r="5.5" fill="#1F1D1A"/><circle cx="49" cy="58" r="2" fill="#fff"/><circle cx="75" cy="58" r="2" fill="#fff"/>`;
  const cheeks = `<circle cx="40" cy="74" r="5" fill="#F7B9AE" opacity=".7"/><circle cx="80" cy="74" r="5" fill="#F7B9AE" opacity=".7"/>`;
  const face = `<ellipse cx="60" cy="70" rx="5.5" ry="4" fill="${ink}"/><path d="M53 76q3.5 4 7 0q3.5 4 7 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;
  const shadow = `<ellipse cx="60" cy="104" rx="38" ry="6" fill="rgba(0,0,0,.18)"/>`;
  const ears = (d, c) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  const head = c => `<circle cx="60" cy="64" r="34" fill="${c}"/>`;
  let body;
  if(sp === 'dog'){
    const ear = '#C98F4E';
    body = head('#F5DFAE')
      + `<path d="M66 38C76 36 86 44 86 54C80 56 70 52 66 38Z" fill="${ear}"/>`
      + ears('M36 40C22 34 12 52 16 70C18 82 30 84 36 74C40 64 42 50 36 40Z M84 40C98 34 108 52 104 70C102 82 90 84 84 74C80 64 78 50 84 40Z', ear)
      + eyes + cheeks + `<ellipse cx="60" cy="76" rx="17" ry="13" fill="#FFF6E2"/>`
      + face + `<path d="M57 79q3 9 6 0z" fill="#F28B82"/>`;
  } else if(sp === 'cat'){
    const c = '#D9D4CA';
    body = ears('M30 50L34 20L52 36Z M90 50L86 20L68 36Z', c) + `<path d="M36 44L37 28L47 37Z M84 44L83 28L73 37Z" fill="#FCD9D0"/>` + head(c)
      + eyes + cheeks + face
      + `<path d="M30 68L44 70M30 76L44 74M90 68L76 70M90 76L76 74" stroke="#6F6A60" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if(sp === 'rabbit'){
    const c = '#FFFFFF';
    body = ears('M44 40Q38 4 48 6Q56 8 54 36Z M76 40Q82 4 72 6Q64 8 66 36Z', c) + `<path d="M47 36Q44 14 49 12Q52 14 51 34Z M73 36Q76 14 71 12Q68 14 69 34Z" fill="#FCD9D0"/>`
      + head(c) + eyes + cheeks + face;
  } else {
    body = `<circle cx="34" cy="40" r="10" fill="#E8C98A" stroke="#E8C98A" stroke-width="3"/><circle cx="86" cy="40" r="10" fill="#E8C98A" stroke="#E8C98A" stroke-width="3"/>`
      + `<circle cx="34" cy="40" r="5" fill="#FCD9D0"/><circle cx="86" cy="40" r="5" fill="#FCD9D0"/>` + head('#F4EAC9') + eyes + cheeks + face;
  }
  return `<svg class="wel-pet" viewBox="0 0 120 112" width="120" height="112" aria-hidden="true">${shadow}${body}</svg>`;
}

/* ---------- tiles: «Всё для …» ---------- */
const welCount = type => PL ? PL.places.filter(p => p.type === type).length : null;
function welTiles(){
  const sp = WEL.sp, n = k => welCount(k);
  const place = (type, ic, key, tone) => ({ic, title:t('welcome.t.'+key), sub: n(type) != null ? t('welcome.s.'+key+'N', {n:n(type)}) : t('welcome.s.'+key), tone, act:`welNav();findPlaces('${type}')`});
  const master = (cat, ic, key, tone) => ({ic, title:t('welcome.t.'+key), sub:t('welcome.s.'+key), tone, act:`welNav();welMasters('${cat}')`});
  if(WEL.tab === 'services'){
    const vet = place('vet', '🩺', 'vet', 'lav'), groom = place('grooming', '✂️', 'grooming', 'cream');
    const visits = master('visits', '🏠', 'visits', 'green'), sitting = master('sitting', '🧳', 'sitting', 'mustard');
    return {
      dog: [vet, groom, master('walking', '🦮', 'walking', 'green'), master('training', '🎓', 'training', 'mustard')],
      cat: [vet, groom, visits, sitting],
      rabbit: [vet, {...place('grooming', '💅', 'nails', 'cream')}, visits, sitting],
      other: [vet, groom, visits, sitting]
    }[sp];
  }
  if(WEL.tab === 'shop'){
    const cats = {dog:['food','treats','ammo','toys'], cat:['food','litter','toys','beds'], rabbit:['food','carriers','treats','care'], other:['food','carriers','care','toys']}[sp];
    const tones = ['cream','lav','green','mustard'];
    return cats.map((c, i) => ({ic: sp==='rabbit' && c==='food' ? '🌾' : SHOP_CATS[c], title: sp==='rabbit' && c==='food' ? t('welcome.hay') : t('sc.'+c),
      sub: t(`welcome.sh.${sp}.${c}`), tone: tones[i], act:`welNav();welShop('${c}')`}));
  }
  const cats = sp === 'dog' ? ['walking','sitting','training','grooming'] : ['visits','sitting','grooming','vet'];
  const tones = ['green','mustard','lav','cream'];
  return cats.map((c, i) => ({ic: SPEC_CATS[c], title: t('cat.'+c), sub: t('welcome.m.'+c), tone: tones[i], act:`welNav();welMasters('${c}')`}));
}
const welForTitle = () => WEL.name.trim() ? t('welcome.forName', {name: esc(WEL.name.trim())}) : t('welcome.for.'+WEL.sp);
function welForGrid(pop){
  return welTiles().map((x, i) => `<button class="gl wel-tile wel-t-${x.tone}${pop ? ' wel-pop' : ''}" style="--i:${i}" onclick="${x.act}"><span class="gl-ic">${x.ic}</span><span class="gl-val">${x.title}</span><span class="gl-sub">${x.sub}</span></button>`).join('');
}
function welForSec(pop){
  return `<h2 id="welForTitle">${welForTitle()}</h2>
    <div class="wel-seg">${seg([['services',t('welcome.tabServices')],['shop',t('welcome.tabShop')],['masters',t('welcome.tabMasters')]], WEL.tab, 'welTab')}</div>
    <div class="htiles wel-tiles" id="welTiles">${welForGrid(pop)}</div>`;
}
const welNav = () => { navPushNext = true; };   // app.js navSync: keep Home behind the tab this opens
function welMasters(cat){ MK.mode = 'masters'; MK.cat = cat; go('services'); }
function welShop(cat){ SF.cat = cat; go('shop'); }
function welTab(k){
  WEL.tab = k;
  const sec = document.getElementById('welFor'); if(sec) sec.innerHTML = welForSec(true);
}

/* ---------- hero: species + name ---------- */
const welBubble = () => WEL.name.trim() ? t('welcome.hi', {name: esc(WEL.name.trim())}) : t('welcome.askName');
const welCta = () => WEL.name.trim() ? t('welcome.ctaName', {name: esc(WEL.name.trim())}) : t('welcome.cta');
function welSpecies(sp){
  WEL.sp = sp;
  const pet = document.getElementById('welPet'); if(pet) pet.innerHTML = welMascot(sp);
  document.querySelectorAll('.wel-sp button').forEach(b => { const on = b.dataset.sp === sp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const ft = document.getElementById('welForTitle'); if(ft) ft.innerHTML = welForTitle();
  const tiles = document.getElementById('welTiles'); if(tiles) tiles.innerHTML = welForGrid(true);
}
function welName(v){
  WEL.name = v.slice(0, 20);
  const b = document.getElementById('welBubble'); if(b) b.innerHTML = welBubble();
  const c = document.getElementById('welCta'); if(c) c.innerHTML = welCta();
  const ft = document.getElementById('welForTitle'); if(ft) ft.innerHTML = welForTitle();
}
function welCreate(){
  const name = WEL.name.trim();
  editPet(null, name ? {species: WEL.sp, name} : {species: WEL.sp});
}

/* ---------- «Рядом с вами»: a small map of its own (the Services map LMAP is left alone) ---------- */
const WEL_FILTERS = [['all', 'welcome.fAll'], ['vet', 'welcome.fVet'], ['grooming', 'welcome.fGroom']];
const welPlaces = () => (PL?.places || []).filter(p => WEL.filt === 'all' || p.type === WEL.filt);
function welNearBody(){
  if(!PL){ if(plErr) return `<div class="card wel-offline"><p class="muted sm">${t('services.loadError')}</p></div>`; return `<div class="wel-map wel-map-wait">${t('services.loading')}</div>`; }
  const all = PL.places, cnt = k => k === 'all' ? all.length : all.filter(p => p.type === k).length;
  const chips = WEL_FILTERS.filter(([k]) => cnt(k)).map(([k, l]) => `<button class="chip ${WEL.filt===k?'on':''}" aria-pressed="${WEL.filt===k}" onclick="welFilter('${k}')">${t(l)} · ${cnt(k)}</button>`).join('');
  return `<div class="chips wel-chips">${chips}</div><div class="wel-map" id="welMap"></div><div id="welPlace">${welPlaceCard()}</div>`;
}
function welPlaceCard(){
  const p = WEL.sel && PL?.places.find(x => x.id === WEL.sel); if(!p) return '';
  return `<div class="card wel-place"><div class="avatar">${PLACE_ICON[p.type] || '📍'}</div><div class="grow"><div class="t">${esc(p.name)}</div><div class="muted sm">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</div><div class="wel-pill">${openPill(p)}</div></div>
    <button class="btn sm primary" onclick="go('services','${p.id}')">${t('welcome.open')}</button></div>`;
}
function welOfflineList(){
  const list = welPlaces().slice(0, 3);
  return `<div class="list wel-list">${list.map(p => `<button class="li click" onclick="go('services','${p.id}')"><div class="ic">${PLACE_ICON[p.type] || '📍'}</div><div class="grow"><div class="t">${esc(p.name)}</div><div class="muted sm">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</div></div>${openPill(p)}</button>`).join('')}</div>`;
}
function welFilter(k){
  WEL.filt = k; if(WEL.sel && !welPlaces().some(p => p.id === WEL.sel)) WEL.sel = null;
  const body = document.getElementById('welNearBody'); if(body){ body.innerHTML = welNearBody(); welMap(); }
}
function welPick(id){
  WEL.sel = id;
  const c = document.getElementById('welPlace'); if(c) c.innerHTML = welPlaceCard();
  WMARKERS?.eachLayer(m => m.getElement()?.querySelector('.pin')?.classList.toggle('wel-sel', m.options.pid === id));
}
function welMap(){
  const el = document.getElementById('welMap'); if(!el || !PL) return;
  const fallback = () => { el.className = 'wel-fallback'; el.innerHTML = welOfflineList(); };
  if(navigator.onLine === false) return fallback();
  if(!window.L){ el.innerHTML = `<div class="wel-map-wait">${t('map.loading')}</div>`; loadLeaflet().then(welMap).catch(fallback); return; }
  if(!WMAP || WMAP.getContainer() !== el){
    if(WMAP) WMAP.remove();
    el.innerHTML = '';
    WMAP = L.map(el, {zoomControl:false, scrollWheelZoom:false, dragging: !L.Browser.mobile}).setView(YEREVAN, 12);
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(WMAP);
    let loaded = false, errs = 0;   // no tile at all (offline, OSM unreachable) → the list instead of a blank map
    tiles.on('tileload', () => { loaded = true; });
    tiles.on('tileerror', () => { if(!loaded && ++errs >= 4 && WMAP?.getContainer() === el){ WMAP.remove(); WMAP = null; fallback(); } });
    WMARKERS = L.layerGroup().addTo(WMAP);
  }
  WMARKERS.clearLayers();
  const list = welPlaces().filter(hasGeo);
  list.forEach(p => {
    const html = `<div class="pin t-${p.type}${p.id === WEL.sel ? ' wel-sel' : ''}"><span>${PLACE_ICON[p.type] || '📍'}</span></div>`;
    const m = L.marker([p.lat, p.lng], {icon: L.divIcon({className:'', html, iconSize:[34,34], iconAnchor:[17,34]}), keyboard:true, pid:p.id}).addTo(WMARKERS).on('click', () => welPick(p.id));
    const e = m.getElement(); if(e){ e.setAttribute('aria-label', `${p.name}, ${typeLabel(p.type)}`); e.setAttribute('role', 'button'); }
  });
  if(list.length) WMAP.fitBounds(L.latLngBounds(list.map(p => [p.lat, p.lng])), {paddingTopLeft:[24,44], paddingBottomRight:[24,16], maxZoom:14});
}
// called by loadPlaces() when data/places.json arrives while the welcome screen is open
function welPlacesLoaded(){
  if(view !== 'today' || S.pets.length) return;
  const body = document.getElementById('welNearBody'); if(body){ body.innerHTML = welNearBody(); welMap(); }
  const tiles = document.getElementById('welTiles'); if(tiles && WEL.tab === 'services') tiles.innerHTML = welForGrid(false);
}

/* ---------- «С чего начать» ---------- */
function welSteps(){
  const steps = [{k:'pet', done: S.pets.length > 0, act:'welCreate()'}];
  if('Notification' in window) steps.push({k:'notify', done: Notification.permission === 'granted', act:'welNotify()'});
  steps.push({k:'place', done: !!S.settings.seenPlace, act:`welNav();findPlaces('vet')`});
  return steps;
}
// blocked in the browser settings: the Notifications screen explains how to turn them on
function welNotify(){ if(Notification.permission === 'denied') go('notify'); else askNotifyPermission(); }
function welStartSec(){
  const steps = welSteps(), d = steps.filter(s => s.done).length, n = steps.length, all = d === n;
  const C = 2 * Math.PI * 24, ring = `<svg class="wel-ring" viewBox="0 0 60 60" width="60" height="60" role="img" aria-label="${d}/${n}"><circle cx="30" cy="30" r="24" fill="none" stroke="var(--line)" stroke-width="6"/>
    <circle cx="30" cy="30" r="24" fill="none" stroke="var(--accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - d / n)}" transform="rotate(-90 30 30)"/>
    <text x="30" y="35" text-anchor="middle" font-size="14" font-weight="800" fill="var(--text)">${d}/${n}</text></svg>`;
  const head = all ? `<div class="grow"><h2>${t('welcome.allSet')}</h2><p class="muted sm">${t('welcome.allSetSub')}</p></div>` : `<div class="grow"><h2>${t('welcome.start')}</h2><p class="muted sm">${t('welcome.startSub')}</p></div>`;
  return `<div class="card wel-start" id="welStart"><div class="row wel-start-h">${ring}${head}</div>
    <div class="wel-steps">${steps.map(s => `<button class="wel-step${s.done ? ' done' : ''}" onclick="${s.act}"><span class="wel-check" aria-hidden="true">${s.done ? '✓' : ''}</span><span class="grow">${t('welcome.step.'+s.k)}</span>${s.done ? `<span class="wel-sr">${t('welcome.done')}</span>` : icon('chevR', 18)}</button>`).join('')}</div></div>`;
}
function welConfetti(){
  if(WEL.confetti || welReduced()) return; WEL.confetti = true;
  const box = document.getElementById('welStart'); if(!box) return;
  const colors = ['var(--red)','var(--mustard)','var(--green)','var(--blue)','var(--lav)','var(--olive)'];
  const wrap = document.createElement('div'); wrap.className = 'wel-confetti'; wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = Array.from({length:12}, (_, i) => `<i style="left:${8 + i * 7.5}%;background:${colors[i % 6]};--dx:${(i % 2 ? 1 : -1) * (10 + i * 3)}px;--r:${i * 47}deg;animation-delay:${i * 30}ms"></i>`).join('');
  box.appendChild(wrap); setTimeout(() => wrap.remove(), 1800);
}

/* ---------- the screen ---------- */
function vWelcome(){
  if(!PL && !plErr) loadPlaces();
  const name = S.settings.ownerName, anim = !WEL.shown && !welReduced();
  const blk = (i, html, cls = '', id = '') => `<section ${id ? `id="${id}"` : ''} class="wel-blk ${cls}${anim ? ' wel-in' : ''}" style="--i:${i}">${html}</section>`;
  const date = cap(new Date().toLocaleDateString(locale(), {weekday:'long', month:'long', day:'numeric'}));
  const head = `<div class="topbar"><div class="grow"><p class="muted sm">${date}</p><h1>${name ? t('welcome.hello', {name: esc(name)}) : t('today.welcome')}</h1></div>
    ${themeBtn()}
    <button class="iconbtn me ${isImg(S.settings.ownerPhoto) ? 'photo' : ''}" onclick="go('profile')" aria-label="${t('nav.profile')}">${isImg(S.settings.ownerPhoto) ? `<img src="${S.settings.ownerPhoto}" alt="">` : name ? esc(name[0].toUpperCase()) : icon('user')}</button></div>`;
  const hero = `<div class="wel-hero">
    <div class="wel-meet"><div class="wel-pet-wrap" id="welPet">${welMascot(WEL.sp)}</div><div class="wel-bubble" id="welBubble" aria-live="polite">${welBubble()}</div></div>
    <p class="wel-q" id="welSpQ">${t('welcome.who')}</p>
    <div class="wel-sp" role="group" aria-labelledby="welSpQ">${WEL_SPECIES.map(k => `<button type="button" data-sp="${k}" class="${WEL.sp===k?'on':''}" aria-pressed="${WEL.sp===k}" onclick="welSpecies('${k}')"><span aria-hidden="true">${SPECIES[k]}</span>${t('welcome.sp.'+k)}</button>`).join('')}</div>
    <label class="wel-label" for="welNameIn">${t('welcome.nameQ')}</label>
    <input id="welNameIn" class="wel-input" type="text" maxlength="20" autocomplete="off" placeholder="${esc(t('welcome.namePh'))}" value="${esc(WEL.name)}" oninput="welName(this.value)" onkeydown="if(event.key==='Enter')welCreate()">
    <button class="wel-cta" id="welCta" onclick="welCreate()">${welCta()}</button></div>`;
  const near = `<h2>${t('welcome.near')}</h2><div id="welNearBody">${welNearBody()}</div>`;
  const out = `<div class="wel">${blk(0, head)}${blk(1, hero)}${blk(2, welForSec(false), '', 'welFor')}${blk(3, near)}${blk(4, welStartSec())}</div>`;
  WEL.shown = true;
  return out;
}
function welAfter(){
  welMap();
  if(welSteps().every(s => s.done)) setTimeout(welConfetti, 300);
}
