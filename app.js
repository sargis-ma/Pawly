/* ---------- constants (labels live in i18n.js) ---------- */
const KEY = 'pawly-v1';
const TASK = {feed:'bowl',walk:'route',meds:'pill',groom:'drop',play:'ball',other:'check'};   // icon names (ICONS)
const HEALTH = {vaccine:'syringe',vet:'stetho',medication:'pill',grooming:'scissors',weight:'scale',symptom:'note'};
const EXP = ['food','vet','grooming','supplies','insurance','other'];
const REPEAT = ['none','weekly','monthly','yearly'];
const optsOf = (keys, prefix) => Object.fromEntries(keys.map(k => [k, t(prefix+k)]));

/* ---------- line icons (24px, stroke = currentColor) ---------- */
const ICONS = {
  home:'<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
  pin:'<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  paw:'<circle cx="6.8" cy="10.2" r="1.8"/><circle cx="10.1" cy="6.4" r="1.8"/><circle cx="13.9" cy="6.4" r="1.8"/><circle cx="17.2" cy="10.2" r="1.8"/><path d="M12 11.6c-2.6 0-5 3.2-5 5.4 0 1.5 1.2 2.4 2.6 2.1 1-.2 1.6-.6 2.4-.6s1.4.4 2.4.6c1.4.3 2.6-.6 2.6-2.1 0-2.2-2.4-5.4-5-5.4z"/>',
  calendar:'<rect x="4" y="5.5" width="16" height="14.5" rx="3.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  user:'<rect x="3.5" y="3.5" width="17" height="17" rx="5.5"/><circle cx="12" cy="10" r="3"/><path d="M7.5 18c1-2.3 2.6-3.4 4.5-3.4s3.5 1.1 4.5 3.4"/>',
  bell:'<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  sliders:'<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  chevL:'<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>', chevR:'<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  pencil:'<path d="M5 19l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L9 17.5z"/><path d="M13.5 7l3 3"/>',
  pulse:'<path d="M3.5 12h4l2-4.5 3.5 9 2-4.5h5.5"/>',
  scale:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M8.5 10a5 5 0 0 1 7 0M12 10l1.5-1.5"/>',
  check:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  dollar:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M14.5 9.3c-.5-.8-1.4-1.3-2.5-1.3-1.4 0-2.5.8-2.5 1.9 0 2.6 5 1.3 5 4 0 1.1-1.1 2-2.5 2-1.1 0-2.1-.5-2.6-1.3M12 6.5v11"/>',
  scissors:'<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 19 16.5M8.6 15.6 19 7.5"/>',
  list:'<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>', map:'<path d="M9 4.5 3.5 7v12.5L9 17l6 2.5 5.5-2.5V4.5L15 7z"/><path d="M9 4.5V17M15 7v12.5"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  dots:'<circle cx="5.5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor"/>',
  key:'<circle cx="8" cy="15.5" r="4"/><path d="m11 12.5 8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2"/>',
  heart:'<path d="M12 19.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z"/>',
  help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 17h.01"/>',
  logout:'<path d="M15 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.5 14.5 12 10 7.5M14.5 12H4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  bag:'<path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  box:'<path d="M4 8 12 4l8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
  store:'<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5V20h16V9.5"/><path d="M4 9.5c0 1.4 1.1 2.5 2.6 2.5s2.7-1.1 2.7-2.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.1 2.5 2.6 2.5S20 10.9 20 9.5M10 20v-5h4v5"/>',
  trash:'<path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon:'<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>',
  syringe:'<path d="m18 2.5 3.5 3.5M19.75 4.25 17 7M15.5 5.5l3 3L9 18H6v-3zM6 18l-2.5 2.5M10 11l1.5 1.5M12.5 8.5 14 10"/>',
  stetho:'<path d="M5 3.5h2M13 3.5h2M6 3.5V8a4 4 0 0 0 8 0V3.5"/><path d="M10 12v3a4.5 4.5 0 0 0 9 0v-2"/><circle cx="19" cy="11" r="2"/>',
  pill:'<rect x="2.8" y="8.5" width="18.4" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="m9.5 9.5 5 5"/>',
  bowl:'<path d="M3.5 11.5h17c0 4.4-3.8 7.5-8.5 7.5s-8.5-3.1-8.5-7.5z"/><path d="M8.5 8h.01M12 6.8h.01M15.5 8h.01" stroke-width="2.8"/>',
  note:'<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5V8h5M9 12.5h7M9 16.5h5"/>',
  route:'<circle cx="6" cy="18" r="2.3"/><circle cx="18" cy="6" r="2.3"/><path d="M8.3 18H16a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h7.7"/>',
  drop:'<path d="M12 3.5s-6 6.4-6 10.5a6 6 0 0 0 12 0c0-4.1-6-10.5-6-10.5z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  ball:'<circle cx="12" cy="12" r="8.5"/><path d="M5.5 6.5c2.8 2.8 2.8 8.2 0 11M18.5 6.5c-2.8 2.8-2.8 8.2 0 11"/>',
  door:'<path d="M6 20.5v-16a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16M3.5 20.5h17"/><path d="M14.5 12.5h.01" stroke-width="2.6"/>',
  cap:'<path d="m2.5 9.5 9.5-5 9.5 5-9.5 5z"/><path d="M6.5 11.8V16c1.5 1.4 3.4 2.2 5.5 2.2s4-.8 5.5-2.2v-4.2M21.5 9.5v5"/>',
  bed:'<path d="M3 5.5v14M3 15.5h18v4M21 15.5V12a2.5 2.5 0 0 0-2.5-2.5H11v6"/><circle cx="7" cy="12" r="2"/>',
  phone:'<path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
  chat:'<path d="M4.5 19.5V7A2.5 2.5 0 0 1 7 4.5h10A2.5 2.5 0 0 1 19.5 7v7a2.5 2.5 0 0 1-2.5 2.5H8z"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  truck:'<path d="M14 16.5V6.5H3v10h1.5M14 9.5h3.8l3.2 3.8v3.2h-1.5M9.2 16.5h6.1"/><circle cx="7" cy="17" r="2"/><circle cx="17.5" cy="17" r="2"/>',
  flask:'<path d="M9 3.5h6M10.5 3.5V9L5 18.6A1.3 1.3 0 0 0 6.1 20.5h11.8a1.3 1.3 0 0 0 1.1-1.9L13.5 9V3.5M7.3 14.5h9.4"/>',
  alert:'<path d="M10.3 4.7 2.9 17.5a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.7a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17h.01"/>',
  mobile:'<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  hourglass:'<path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 4.5 4.5 5.5 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 5.5-4.5 8.5s4.5 4 4.5 8.5"/>',
  repeat:'<path d="M4.5 11.5v-1A3.5 3.5 0 0 1 8 7h11.5M16.5 4l3 3-3 3M19.5 12.5v1A3.5 3.5 0 0 1 16 17H4.5M7.5 20l-3-3 3-3"/>',
  xcircle:'<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  foodbag:'<path d="M7 3.5h10l-1 3.5 2 3.5v9.5a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-9.5l2-3.5zM8 7h8"/><path d="M12 12.3a1.2 1.2 0 1 1 0 .01M9.5 16.5c.6-1.2 1.5-1.8 2.5-1.8s1.9.6 2.5 1.8"/>',
  bone:'<path transform="rotate(-45 12 12)" d="M8 10.8h8a2.4 2.4 0 1 1 2.6 1.2A2.4 2.4 0 1 1 16 13.2H8a2.4 2.4 0 1 1-2.6-1.2A2.4 2.4 0 1 1 8 10.8z"/>',
  shirt:'<path d="M9 3.5 4 6 2.5 10.5l3 1.2v8.8h13v-8.8l3-1.2L20 6l-5-2.5a3 3 0 0 1-6 0z"/>',
  collar:'<circle cx="12" cy="9.5" r="6"/><path d="M12 15.5v1.3"/><circle cx="12" cy="19" r="2.2"/>',
  bottle:'<path d="M10 3.5h4M10.8 3.5v3M13.2 3.5v3M9 6.5h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2zM7 11.5h10"/>',
  litter:'<path d="M3.5 10.5h17l-1.8 9.5H5.3z"/><path d="M7 10.5c.3-2.5 2.4-4 5-4s4.7 1.5 5 4"/>',
  fish:'<path d="M21 12c-2-3.4-5-5.3-8.5-5.3S6.4 9 4.8 12c1.6 3 4.2 5.3 7.7 5.3S19 15.4 21 12z"/><path d="M4.8 12 2.5 8.5M4.8 12l-2.3 3.5M16.5 11h.01" stroke-linejoin="round"/>',
  carrier:'<rect x="3.5" y="8" width="17" height="12" rx="2.5"/><path d="M9 8V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V8M9.5 11.5v5M12 11.5v5M14.5 11.5v5"/>',
  tag:'<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>',
  compass:'<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  building:'<path d="M5 20.5V4.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M15 9.5h3a1 1 0 0 1 1 1v10M3 20.5h18M8.5 7.5h3M8.5 11h3M8.5 14.5h3"/>',
  cloud:'<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.5 3.8 3.8 0 0 1-.3 7.5z"/>',
  cake:'<path d="M4 20.5h16M5 20.5v-7a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5v7M5 16c1.2 1 2.3 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0M12 12V8.5"/><path d="M12 4c1 1 1 2.5 0 3-1-.5-1-2 0-3z"/>',
  person:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  sparkle:'<path d="M12 3.5c.6 4.4 1.9 6.1 6.5 8.5-4.6 2.4-5.9 4.1-6.5 8.5-.6-4.4-1.9-6.1-6.5-8.5 4.6-2.4 5.9-4.1 6.5-8.5z"/>'
};
const icon = (n, s = 22) => `<svg class="icon" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
/* inline icon sized like text (1em), replaces emoji in tiles, chips and lists */
const ic = (n, cls='') => `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n] || ICONS.paw}</svg>`;
const pawSolid = s => `<svg class="icon paw" viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true">${ICONS.paw}</svg>`;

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
const petIcon = id => speciesIcon(pet(id)?.species);
const unit = () => t('unit.'+S.settings.unit);
const withCur = (v, sym) => LANG==='en' ? `${sym}${v}` : `${v} ${sym}`;
const money = n => withCur(num(Math.round(n*100)/100,{minimumFractionDigits: n%1 ? 2 : 0, maximumFractionDigits:2}), S.settings.currency);
const byTime = (a,b) => (a.time||'99').localeCompare(b.time||'99');
const byDateDesc = (a,b) => b.date.localeCompare(a.date);
function toast(msg){ const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._h); el._h = setTimeout(()=>el.classList.remove('show'), 2800); }

/* ---------- state ---------- */
let S, view = 'today', petSel = null, petTab = 'overview', hf = {kind:'all'}, expMonth = todayISO().slice(0,7);
function load(){
  try { const r = localStorage.getItem(KEY); if(r){ S = JSON.parse(r); S.settings ||= {unit:'kg',currency:'֏'}; setLang(S.settings.lang || DEFAULT_LANG); backfillClosed(); photosReady = photosLoad(); return; } } catch(e){}
  // first launch: an empty app (sample pets only on request: Profile → Data → «Демо-данные»)
  setLang((navigator.languages || [navigator.language || '']).some(l => /^hy\b/i.test(l)) ? 'hy' : DEFAULT_LANG); S = freshState(); save();
}
// an empty app; keep = settings carried over (e.g. this device's theme after signing out)
function freshState(keep = {}){ return {settings:{unit:'kg',currency:'֏',lang:LANG, ...keep}, pets:[], tasks:[], done:{}, health:[], reminders:[], expenses:[], closed:{}}; }
// First run after the rings update: rebuild past "all rings closed" days from the existing checkmarks.
function backfillClosed(){
  if(S.closed) return; S.closed = {};
  const dates = [...new Set(Object.keys(S.done || {}).map(k => k.slice(0,10)))];
  dates.forEach(d => S.pets.forEach(p => { if(allClosed(p.id, d)) S.closed[d+'|'+p.id] = true; }));
  save();
}
function save(){
  try { localStorage.setItem(KEY, JSON.stringify(photosOut(S))); } catch(e){ toast(t('common.storageFull')); return false; }
  if(pushSub) pushSyncSoon(); if(typeof syncDirty === 'function') syncDirty(); return true;
}
/* ---------- pet photos live in IndexedDB (room for hundreds), the rest in localStorage (~5 MB) ----------
 * In memory every pet keeps its photo inline (data:image/...), so the rest of the app doesn't change.
 * On disk the pet's photo field says 'idb' and the picture is in IndexedDB under the pet's id. */
const PHOTO_IDB = 'idb', isPhotoData = v => /^data:image\//.test(v || '');
let photoDB = null, photoSaved = {}, photosReady = Promise.resolve();
function photoStore(){
  if(photoDB) return photoDB;
  return photoDB = new Promise((ok, fail) => {
    if(!self.indexedDB) return fail(new Error('no indexedDB'));
    const r = indexedDB.open('pawly-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
}
async function photoTx(mode, fn){
  const db = await photoStore();
  return new Promise((ok, fail) => { const tx = db.transaction('photos', mode), st = tx.objectStore('photos'), res = fn(st);
    tx.oncomplete = () => ok(res && res.result); tx.onerror = tx.onabort = () => fail(tx.error); });
}
let photoIdbOk = !!self.indexedDB;
// copy of S for localStorage: photos already in IndexedDB become 'idb'; new or changed photos are written there first
function photosOut(state){
  if(!photoIdbOk) return state;
  const pets = (state.pets || []).map(p => {
    if(!isPhotoData(p.photo)) return p;
    const sig = p.photo.length + ':' + p.photo.slice(-32);
    if(photoSaved[p.id] !== sig) photoWrite(p.id, p.photo, sig);
    return photoSaved[p.id] === sig ? {...p, photo: PHOTO_IDB} : p;   // until IndexedDB confirms, keep it inline
  });
  const ids = new Set(pets.map(p => p.id));
  Object.keys(photoSaved).forEach(id => { if(!ids.has(id) || !isPhotoData((state.pets.find(p => p.id === id) || {}).photo)) photoForget(id); });
  return {...state, pets};
}
const photoPending = {};
function photoWrite(id, data, sig){
  if(photoPending[id] === sig) return; photoPending[id] = sig;
  photoTx('readwrite', st => st.put(data, id)).then(() => {
    if(photoPending[id] !== sig) return; delete photoPending[id];
    photoSaved[id] = sig;
    try { localStorage.setItem(KEY, JSON.stringify(photosOut(S))); } catch(e){}   // now the inline copy can leave localStorage
  }).catch(e => { delete photoPending[id]; photoIdbOk = false; console.warn('photo store failed, keeping photos inline', e); });
}
// signing out: the previous account's pet photos leave this phone
async function photosClear(){
  photoSaved = {}; Object.keys(photoPending).forEach(k => delete photoPending[k]);
  if(!self.indexedDB) return;
  try { await photoTx('readwrite', st => st.clear()); } catch(e){ console.warn('photos not cleared', e); }
}
function photoForget(id){ delete photoSaved[id]; photoTx('readwrite', st => st.delete(id)).catch(() => {}); }
// after load(): put the pictures back into the pets ('idb' → data:image/...)
async function photosLoad(){
  const need = (S.pets || []).filter(p => p.photo === PHOTO_IDB);
  if(!need.length && !(S.pets || []).some(p => isPhotoData(p.photo))) return;
  try {
    for(const p of need){
      const data = await photoTx('readonly', st => st.get(p.id));
      if(isPhotoData(data)){ p.photo = data; photoSaved[p.id] = data.length + ':' + data.slice(-32); } else delete p.photo;
    }
    if(need.length) render();
    if((S.pets || []).some(p => isPhotoData(p.photo) && !photoSaved[p.id])) save();   // first run: move inline photos out of localStorage
  } catch(e){ photoIdbOk = false; need.forEach(p => { delete p.photo; }); console.warn('photos not loaded', e); }
}
/* ---------- light / dark theme: 'system' follows the device, 'light'/'dark' are forced ---------- */
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => S.settings.theme === 'dark' || (S.settings.theme !== 'light' && darkMQ.matches);
function applyTheme(){
  const th = S.settings.theme, root = document.documentElement;
  if(th === 'light' || th === 'dark') root.dataset.theme = th; else delete root.dataset.theme;
  const bg = isDark() ? '#16151A' : '#F2F0EA';
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.removeAttribute('media'); m.content = bg; });
}
function setTheme(th){ S.settings.theme = th; save(); applyTheme(); render(); }
function toggleTheme(){ setTheme(isDark() ? 'light' : 'dark'); }
darkMQ.addEventListener?.('change', () => { if(!S.settings.theme || S.settings.theme === 'system'){ applyTheme(); render(); } });
const themeBtn = () => `<button class="iconbtn theme-btn" onclick="toggleTheme()" aria-label="${t(isDark() ? 'theme.toLight' : 'theme.toDark')}" title="${t(isDark() ? 'theme.toLight' : 'theme.toDark')}">${icon(isDark() ? 'sun' : 'moon')}</button>`;
function setLanguage(l){ S.settings.lang = l; setLang(l); save(); render(); if(pushSub) pushSetup(); }   // push texts from the server follow the language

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
  S.reminders.filter(r => !r.done && r.date <= end).forEach(r => out.push({type:'rem',id:r.id,date:r.date,time:r.time,title:r.title,petId:r.petId,icon:ic('calendar'),sub:r.notes}));
  S.health.filter(h => h.nextDue && h.nextDue <= end && !superseded(h)).forEach(h => out.push({type:'health',id:h.id,date:h.nextDue,title:t('today.due',{title:h.title}),petId:h.petId,icon:ic(HEALTH[h.kind]),sub:t('health.'+h.kind)}));
  return out.sort((a,b) => (a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
}
const overdueCount = () => dueItems(0).filter(i => i.date < todayISO()).length;
const monthSpend = (m, pid) => S.expenses.filter(e => e.date.startsWith(m) && (!pid || e.petId===pid)).reduce((a,e) => a + (+e.amount||0), 0);

/* ---------- navigation: 5 tabs; Expenses & Settings live under "More" ---------- */
const NAV = [['today','home'],['services','pin'],['shop','bag'],['pets','paw'],['profile','user']];
const NAV_GROUP = {favorites:'profile', addresses:'profile', notify:'profile', help:'profile', schedule:'profile', expenses:'profile', data:'profile', cabinet:'profile', seller:'profile', admin:'profile', master:'services', product:'shop', store:'shop', cart:'shop', orders:'shop'};
function go(v, p=null, tab='overview'){
  navLeaveY = scrollY;
  view = v; petSel = v==='pets' ? p : null; placeSel = v==='services' ? p : null; masterSel = v==='master' ? p : null; shopSel = (v==='product' || v==='store') ? p : null;
  if(v==='pets'){ petTab = tab; hf.kind = 'all'; }
  // marketplace data can change on other devices: refresh it when opening these screens
  if(v==='services' && !p) M.specs = null;
  if(v==='schedule' || v==='cabinet'){ M.my = null; M.inc = null; if(M.me) delete M.spec[M.me.id]; }
  if(v==='master' && p) delete M.spec[p];
  if(v==='shop'){ M.products = null; M.shops = null; }
  if(v==='store' && p) delete M.store[p];
  if(v==='product'){ pickQty = 1; pickSize = ''; }
  if(v==='orders' || v==='seller' || v==='schedule'){ M.orders = null; M.shopOrders = null; M.myShop = null; }
  if(v==='today' || v==='profile'){ M.my = null; M.orders = null; }
  render(); window.scrollTo(0,0);
}
function renderNav(){
  const cur = NAV_GROUP[view] || view, badges = {shop: cartCount(), profile: overdueCount() + mkBadge() + (Array.isArray(M.shopOrders) ? M.shopOrders.filter(o => o.status==='new').length : 0)};
  document.getElementById('nav').innerHTML = `<div class="brand">Pawly ${pawSolid(26)}</div>` + NAV.map(([k,ic]) =>
    `<button class="nav-btn ${cur===k?'active':''}" onclick="go('${k}')" aria-label="${t('nav.'+k)}" ${cur===k?'aria-current="page"':''}>${icon(ic)}<span class="lbl">${t('nav.'+k)}</span>${badges[k]?`<span class="badge">${badges[k]}</span>`:''}</button>`).join('');
}
function render(){
  S.closed ||= {};
  renderNav();
  const V = {today:vToday, pets:vPets, schedule:vSchedule, services:vServices, master:vMaster, cabinet:vCabinet, shop:vShop, product:vProduct, favorites:vFavorites, addresses:vAddresses, notify:vNotify, help:vHelp, store:vStore, cart:vCart, orders:vOrders, seller:vSeller, profile:vProfile, expenses:vExpenses, data:vData, admin:() => vAdmin()};
  document.getElementById('main').innerHTML = (V[view] || vToday)();
  if(view==='today') afterTodayRender();
  renderPlaceList(); renderMasterList(); renderShopList();
  navSync();
}

/* ---------- history: phone back button + swipe back/forward (swipe.js) ----------
   Every screen is a browser-history entry, so Android's back button, iPhone Safari's edge swipe
   and our own swipe all move between screens. An open sheet/modal closes first. */
let navIdx = 0, navMax = 0, navKeys = [], navLeaveY = null, navRestoring = false, navCollapse = null, navYs = [];
const navKey = () => view + '|' + ({pets:petSel, services:placeSel, master:masterSel, product:shopSel, store:shopSel}[view] || '');
const navEntry = () => { const k = navKey(); return {pawly:1, i:navIdx, k, v:view, p:k.slice(k.indexOf('|')+1) || null, tab:petTab}; };
const modalOpen = () => document.getElementById('modal').classList.contains('open');
function navSave(){ try { sessionStorage.setItem('pawly-nav', JSON.stringify(navKeys)); } catch(e){} }
function navInit(){   // before the first render. After a reload the app opens on Home, so this entry becomes Home.
  const st = history.state;
  try { navKeys = JSON.parse(sessionStorage.getItem('pawly-nav') || '[]'); } catch(e){ navKeys = []; }
  navIdx = st?.pawly ? st.i : 0;
  if(!st?.pawly) navKeys = [];
  navKeys[navIdx] = navKey(); navMax = navKeys.length - 1;
  history.replaceState(navEntry(), ''); navSave();
}
function navSync(){   // a new screen was shown: add a history entry for it
  if(navRestoring || navCollapse) return;   // while history is being reset, the popstate below syncs once it lands
  const st = history.state, k = navKey();
  if(st?.pawly && st.k === k) return;
  if(!navNested(k)){   // a main tab: no history behind it, so nothing (swipe, phone back) jumps between tabs
    const e = {pawly:1, i:0, k, v:view, p:null, tab:petTab};
    navKeys = [k]; navMax = 0; navIdx = 0; navLeaveY = null; navSave();
    if(st?.pawly && st.i > 0){
      navCollapse = e; history.go(-st.i);
      setTimeout(() => { if(navCollapse === e){ history.replaceState(e, ''); navCollapse = null; navSync(); } }, 600);   // the browser had no such entry: don't stay stuck
    } else history.replaceState(e, '');
    return;
  }
  if(st?.pawly){ navYs[st.i] = navLeaveY ?? scrollY; history.replaceState({...st, y: navYs[st.i]}, ''); }
  navIdx = st?.pawly ? st.i + 1 : navIdx + 1; navLeaveY = null;
  navKeys.length = navIdx; navKeys[navIdx] = k; navMax = navIdx;
  history.pushState(navEntry(), ''); navSave();
}
addEventListener('popstate', e => {
  if(navCollapse){ history.replaceState(navCollapse, ''); navCollapse = null; navSync(); return; }   // landed on the first entry after opening a main tab
  const st = e.state;
  if(navExpect){   // our swipe already showed the previous screen: keep it, whatever entry the browser landed on
    const x = navExpect; navExpect = null; clearTimeout(navExpectT);
    if(st?.pawly && st.k === x.k){ navIdx = st.i; if(st.y) requestAnimationFrame(() => scrollTo(0, st.y)); }
    else history.replaceState(x, '');
    return;
  }
  if(!st?.pawly) return;
  if(modalOpen()){   // back closes the sheet and stays on this screen
    closeModal();
    if(st.i !== navIdx){ history.go(navIdx - st.i); return; }
  }
  navIdx = st.i;
  if(st.k === navKey()) return;
  navRestoring = true;
  try { go(st.v, st.p, st.tab || 'overview'); } finally { navRestoring = false; navLeaveY = null; }
  if(st.y) requestAnimationFrame(() => scrollTo(0, st.y));
});
// "← Back" links: if that screen is right behind us in history, really go back (keeps forward + scroll position)
function navUp(to){ if(navIdx > 0 && navKeys[navIdx-1] === to + '|' && history.state?.pawly) history.back(); else go(to); }
// Swipe back: show the screen you came from right away (from our own list), then step the browser history back to match.
let navExpect = null, navExpectT = 0;
function navBack(){
  const k = navIdx > 0 ? navKeys[navIdx-1] : null;
  if(!k){ go(navParent()); return; }
  const [v, p] = k.split('|');
  navIdx--; navRestoring = true;
  try { go(v, p || null, v === 'pets' ? petTab : 'overview'); } finally { navRestoring = false; navLeaveY = null; }
  const y = navYs[navIdx] || 0; if(y) requestAnimationFrame(() => scrollTo(0, y));
  navExpect = {pawly:1, i:navIdx, k, v, p:p || null, tab:petTab, y};
  if(history.state?.pawly && history.state.i > 0) history.back();
  navExpectT = setTimeout(() => { if(navExpect){ history.replaceState(navExpect, ''); navExpect = null; } }, 600);   // the browser had nothing to go back to
}
function navParent(){ return NAV_GROUP[view] || (view==='pets' && petSel ? 'pets' : view==='services' && placeSel ? 'services' : null); }
// A sub-screen (e.g. Profile → «Мои записи», a pet, a product). Main tabs are not: there the swipe does nothing.
const navNested = k => { const [v, p] = (k || '').split('|'); return !!NAV_GROUP[v] || ((v==='pets' || v==='services') && !!p); };
const SWIPE_ON = (() => { try { return localStorage.getItem('pawly-swipe') === '1'; } catch(e){ return false; } })();   // swipe back is off for now (Sargis, 2026-12-17). To turn it on for everyone, make this true; tests turn it on with localStorage 'pawly-swipe' = '1'.
if(SWIPE_ON && window.SwipeNav) SwipeNav.init({
  canBack: () => modalOpen() || !!navParent(),
  canForward: () => false,   // no forward swipe (Sargis asked to remove it, 2026-12-17)
  back(){ if(modalOpen()) closeModal(); else navBack(); },
});
const backBtn = (label, to) => `<button class="backlink" onclick="navUp('${to}')"><span class="iconbtn sm">${icon('chevL',20)}</span>${label.replace(/^←\s*/,'')}</button>`;
const seg = (items, cur, fn) => `<div class="seg" role="tablist">${items.map(([k,l]) => `<button role="tab" aria-selected="${cur===k}" class="${cur===k?'on':''}" onclick="${fn}('${k}')">${l}</button>`).join('')}</div>`;

/* ---------- views: today ---------- */
// Daily rings were removed from Home (Dec 2026). These helpers stay only so old checkmark data (S.done / S.closed) keeps loading; nothing is deleted.
const RINGS = {food:['feed'], walk:['walk'], care:['meds','groom','play','other']};
let todayIdx = 0;
const ringOf = type => Object.keys(RINGS).find(r => RINGS[r].includes(type)) || 'care';
function dayRings(pid, date = todayISO()){
  const ts = S.tasks.filter(x => x.petId===pid);
  return Object.fromEntries(Object.keys(RINGS).map(r => { const xs = ts.filter(x => ringOf(x.type)===r); return [r, {n:xs.length, d:xs.filter(x => S.done[date+'|'+x.id]).length}]; }));
}
const allClosed = (pid, date = todayISO()) => { const R = Object.values(dayRings(pid, date)); return R.some(r => r.n) && R.every(r => r.d >= r.n); };

function exactAge(b){
  const s = new Date(b+'T00:00'), n = new Date(); n.setHours(0,0,0,0); if(s > n) return '';
  let y = n.getFullYear()-s.getFullYear(), m = n.getMonth()-s.getMonth(), d = n.getDate()-s.getDate();
  if(d < 0){ m--; d += new Date(n.getFullYear(), n.getMonth(), 0).getDate(); }
  if(m < 0){ y--; m += 12; }
  const parts = [y ? t('age.y',{n:y}) : '', m ? t('age.m',{n:m}) : '', d ? t('age.d',{n:d}) : ''].filter(Boolean);
  return parts.length ? new Intl.ListFormat(locale(), {type:'conjunction'}).format(parts) : t('age.d',{n:0});
}
const isBirthday = b => b && b.slice(5) === todayISO().slice(5);
const photoSrc = p => /^data:image\/(jpeg|png|webp);base64,/.test(p.photo || '') ? esc(p.photo) : '';
const petAvatar = (p, cls='') => photoSrc(p) ? `<div class="avatar ${cls} photo"><img src="${photoSrc(p)}" alt=""></div>` : `<div class="avatar ${cls}">${speciesIcon(p.species)}</div>`;

function vToday(){
  if(!S.pets.length) return vWelcome();   // welcome.js: meet the mascot, create the first pet
  todayIdx = Math.min(todayIdx, S.pets.length-1);
  const h = new Date().getHours(), greet = t(h<12 ? 'today.morning' : h<18 ? 'today.afternoon' : 'today.evening'), name = S.settings.ownerName;
  const multi = S.pets.length > 1;
  return `<div class="today">
  <div class="topbar"><div class="grow"><p class="muted sm">${cap(new Date().toLocaleDateString(locale(),{weekday:'long',month:'long',day:'numeric'}))}</p><h1>${name ? t('today.hello',{greet, name:esc(name)}) : t('today.helloAnon',{greet})}</h1></div>
    ${themeBtn()}
    <button class="iconbtn" onclick="go('schedule')" aria-label="${t('profile.bookings')}">${icon('bell')}${overdueCount() + mkBadge() ? '<i class="ping"></i>' : ''}</button>
    <button class="iconbtn me ${isImg(S.settings.ownerPhoto) ? 'photo' : ''}" onclick="go('profile')" aria-label="${t('nav.profile')}">${isImg(S.settings.ownerPhoto) ? `<img src="${S.settings.ownerPhoto}" alt="">` : name ? esc(name[0].toUpperCase()) : icon('user')}</button></div>
  ${newsBlock()}
  ${showInstallHome() ? installCard(true) : ''}
  <div class="carwrap">
    <div class="carousel" id="petCar" onscroll="onCarScroll()">${S.pets.map(petSlide).join('')}</div>
    ${multi ? `<button class="carnav prev" data-noswipe onclick="showPet(todayIdx-1)" aria-label="${t('today.prevPet')}">${icon('chevL')}</button><button class="carnav next" data-noswipe onclick="showPet(todayIdx+1)" aria-label="${t('today.nextPet')}">${icon('chevR')}</button>` : ''}
  </div>
  ${multi ? `<div class="dots" id="carDots">${S.pets.map((p,i) => `<button class="${i===todayIdx?'on':''}" onclick="showPet(${i})" aria-label="${esc(t('today.showPet',{name:p.name}))}"></button>`).join('')}</div>` : ''}
  ${showStart() ? `<div class="block">${startBlock()}</div>` : ''}
  <div class="daycard" id="dayCard">${dayCard(S.pets[todayIdx])}</div>
  ${nudgeBlock()}
  </div>`;
}
function petSlide(p){
  const src = photoSrc(p), age = p.birthday ? exactAge(p.birthday) : '';
  return `<div class="slide ${src?'has-photo':''}" onclick="go('pets','${p.id}')">
    ${src ? `<img src="${src}" alt="${esc(p.name)}">` : `<div class="slide-emoji">${speciesIcon(p.species)}</div><button class="btn sm slide-photo" onclick="event.stopPropagation();editPet('${p.id}')">${t('today.addPhoto')}</button>`}
    <div class="slide-info">${isBirthday(p.birthday) ? `<span class="bday">${t('today.birthday')}</span>` : ''}<div class="slide-name">${esc(p.name)}</div><div class="slide-age">${esc(age || speciesLabel(p))}</div></div>
  </div>`;
}
// Pet at a glance: three calm facts for the pet in the carousel. Nothing here needs daily logging.
function nextHealth(pid){
  return S.health.filter(h => h.petId===pid && (h.kind==='vaccine' || h.kind==='medication') && h.nextDue && !superseded(h)).sort((a,b) => a.nextDue.localeCompare(b.nextDue))[0];
}
function nextPlan(pid){
  const td = todayISO();
  return S.reminders.filter(r => !r.done && (r.petId===pid || !r.petId) && r.date >= addDays(td,-7)).sort((a,b) => (a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')))[0];
}
function weightAgo(d){ const n = diffDays(d, todayISO()); return n <= 0 ? t('rel.today') : t('nudge.daysAgo',{n}); }
function homeSection(title, more, body){
  return `<section class="hsec"><div class="row hsec-h"><h2 class="grow">${title}</h2>${more || ''}</div>${body}</section>`;
}
// Home for the pet in the carousel: profile (анкета), service bookings, reminders. All as rounded tiles.
function dayCard(p){
  const h = nextHealth(p.id), w = latestWeight(p.id), td = todayISO();
  const tile = (tone, ic, label, val, sub, act, extra='') => `<button class="gl tone-${tone}" onclick="${act}"><span class="gl-ic">${ic}</span><span class="gl-label">${label}</span><span class="gl-val">${val}</span>${sub ? `<span class="gl-sub">${sub}</span>` : ''}${extra}</button>`;
  const add = t('glance.add'), editP = `editPet('${p.id}')`;
  // 1. Анкета
  const breed = p.breed || t('species.'+p.species);
  const profile = [
    tile('lav', speciesIcon(p.species), t('pet.breed'), esc(breed), [p.sex && esc(t('sex.'+p.sex)), p.birthday && esc(age(p.birthday))].filter(Boolean).join(' · '), editP),
    w ? tile('green', ic('scale'), t('glance.weight'), `${num(w.value)} ${unit()}`, weightAgo(w.date), `go('pets','${p.id}','health')`)
      : tile('green', ic('scale'), t('glance.weight'), t('glance.noWeight'), add, `editHealth(null,{petId:'${p.id}',kind:'weight',title:t('health.weighIn')})`),
    h ? tile(h.nextDue < td ? 'red' : 'cream', ic(HEALTH[h.kind]), t('glance.health'), esc(h.title), h.nextDue < td ? t('glance.timeToBook') : rel(h.nextDue), `go('pets','${p.id}','health')`)
      : tile('cream', ic('syringe'), t('glance.health'), t('glance.noVaccines'), add, `editHealth(null,{petId:'${p.id}',kind:'vaccine'})`),
    p.food ? tile('mustard', ic('bowl'), t('pet.diet'), esc(p.food), '', editP) : tile('mustard', ic('bowl'), t('pet.diet'), t('glance.noFood'), add, editP)
  ].join('');
  // 2. Записи к услугам (only this pet's, or bookings without a pet)
  let bookings = [];
  if(M.me){ const my = mkNeed('my', () => API.myBookings());
    if(Array.isArray(my)) bookings = my.filter(b => ACTIVE.includes(b.status) && b.date >= td && (!b.pet_name || b.pet_name === p.name)).sort((a,b) => (a.date+(a.time||'')).localeCompare(b.date+(b.time||''))); }
  const bTiles = bookings.slice(0, 3).map(b => tile(b.status==='accepted' ? 'green' : 'lav', ic(SPEC_CATS[b.category]), `${rel(b.date)}${b.time ? ', ' + fmtTime(b.time) : ''}`, esc(b.service_name), esc(b.other_name), `go('schedule')`, `<span class="gl-pill">${statusPill(b.status)}</span>`)).join('');
  const bookAdd = `<button class="gl gl-add" onclick="go('services')"><span class="gl-ic">＋</span><span class="gl-val">${t('home.book')}</span><span class="gl-sub">${t('home.bookSub')}</span></button>`;
  // 3. Напоминания (this pet's and shared ones, overdue first, then upcoming)
  const rems = S.reminders.filter(r => !r.done && (r.petId===p.id || !r.petId)).sort((a,b) => (a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')));
  const rTiles = rems.slice(0, 3).map(r => { const late = r.date < td;
    return `<div class="gl tone-${late ? 'red' : 'cream'}" role="button" tabindex="0" onclick="editReminder('${r.id}')"><span class="gl-ic">${ic('calendar')}</span><span class="gl-label">${rel(r.date)}${r.time ? ', ' + fmtTime(r.time) : ''}</span><span class="gl-val">${esc(r.title)}</span><span class="gl-sub">${r.petId ? esc(p.name) : t('common.allPets')}</span>
      <button class="gl-done" onclick="event.stopPropagation();completeReminder('${r.id}')" aria-label="${t('today.markDone')}">✓</button></div>`; }).join('');
  const remAdd = `<button class="gl gl-add" onclick="editReminder(null,'${p.id}')"><span class="gl-ic">＋</span><span class="gl-val">${t('home.addReminder')}</span><span class="gl-sub">${t('home.addReminderSub')}</span></button>`;
  const allLink = (to, n) => `<button class="btn ghost sm" onclick="go('${to}')">${t('home.all')}${n > 3 ? ' · ' + n : ''} ›</button>`;
  return homeSection(t('home.profile'), `<button class="btn ghost sm" onclick="go('pets','${p.id}')">${t('home.open')} ›</button>`, `<div class="htiles">${profile}</div>`)
    + homeSection(t('home.bookings'), bookings.length ? allLink('schedule', bookings.length) : '', `<div class="htiles">${bTiles}${bookAdd}</div>`)
    + homeSection(t('home.reminders'), rems.length ? allLink('schedule', rems.length) : '', `<div class="htiles">${rTiles}${remAdd}</div>`);
}
function showPet(i){
  const car = document.getElementById('petCar'); if(!car) return;
  i = (i + S.pets.length) % S.pets.length;
  car.scrollTo({left: i*car.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  setTodayPet(i);
}
let carTimer;
function onCarScroll(){ clearTimeout(carTimer); carTimer = setTimeout(() => { const car = document.getElementById('petCar'); if(car) setTodayPet(Math.round(car.scrollLeft / car.clientWidth)); }, 80); }
function setTodayPet(i){
  if(i === todayIdx || !S.pets[i]) return;
  todayIdx = i;
  document.querySelectorAll('#carDots button').forEach((b,j) => b.classList.toggle('on', j===i));
  document.getElementById('dayCard').innerHTML = dayCard(S.pets[i]);
}
function afterTodayRender(){
  if(!S.pets.length) return afterWelcomeRender();
  const car = document.getElementById('petCar'); if(!car) return;
  car.scrollLeft = todayIdx * car.clientWidth;
}

/* "It's time" nudges: vaccines/meds due ≤14 days or overdue, no grooming > 6 weeks, no weigh-in > 30 days */
const GROOMED = ['dog','cat','rabbit'];
function lastGrooming(pid){
  const d = [...S.health.filter(h => h.petId===pid && h.kind==='grooming'), ...S.expenses.filter(e => e.petId===pid && e.category==='grooming')].map(x => x.date).sort().at(-1);
  return d || null;
}
function findPlaces(type){ Object.assign(pf, {type, q:'', district:'all', openNow:false}); MK.mode = 'places'; go('services'); }
function nudges(){
  const td = todayISO(), out = [];
  S.health.filter(h => (h.kind==='vaccine' || h.kind==='medication') && h.nextDue && !superseded(h) && pet(h.petId) && diffDays(td, h.nextDue) <= 14).forEach(h => {
    const n = diffDays(td, h.nextDue);
    out.push({sort:n, urgent:n<0, icon:ic(HEALTH[h.kind]), title:t(h.kind==='vaccine' ? 'nudge.vaccine' : 'nudge.med', {pet:esc(petName(h.petId)), title:esc(h.title), when:rel(h.nextDue).toLowerCase()}),
      sub:t(h.kind==='vaccine' ? 'nudge.vaccineSub' : 'nudge.medSub'), go:['vet', t('nudge.findVet')], alt:[`logAgain('${h.id}')`, t('nudge.done')]});
  });
  const neverGroomed = [];
  S.pets.forEach(p => {
    if(GROOMED.includes(p.species)){ const last = lastGrooming(p.id), days = last ? diffDays(last, td) : null;
      if(!last) neverGroomed.push(p);
      else if(days > 42) out.push({sort:20, icon:ic('scissors'), title: t('nudge.grooming',{pet:esc(p.name), ago:t('nudge.weeksAgo',{n:Math.floor(days/7)})}),
        sub:t('nudge.groomingSub'), go:['grooming', t('nudge.findGroomer')], alt:[`editHealth(null,{petId:'${p.id}',kind:'grooming',title:t('health.grooming')})`, t('nudge.done')]}); }
    const w = latestWeight(p.id), wd = w ? diffDays(w.date, td) : null;
    if(wd == null || wd > 30) out.push({sort: w ? 30 : 38, icon:ic('scale'), title: w ? t('nudge.weight',{pet:esc(p.name), ago:t('nudge.daysAgo',{n:wd})}) : t('nudge.weightNever',{pet:esc(p.name)}),
      sub:t('nudge.weightSub'), go:['vet', t('nudge.findVet')], alt:[`editHealth(null,{petId:'${p.id}',kind:'weight',title:t('health.weighIn')})`, t('nudge.logWeight')]});
  });
  // no grooming records at all: one gentle hint for all such pets instead of one per pet
  if(neverGroomed.length) out.push({sort:45, icon:ic('scissors'), title: t('nudge.groomingNever',{pet: esc(new Intl.ListFormat(locale(), {type:'conjunction'}).format(neverGroomed.map(p => p.name)))}),
    sub:t('nudge.groomingSub'), go:['grooming', t('nudge.findGroomer')], alt:[`editHealth(null,{petId:'${neverGroomed[0].id}',kind:'grooming',title:t('health.grooming')})`, t('nudge.done')]});
  return out.sort((a,b) => a.sort - b.sort);
}
let nudgeAll = false;
// Answers from clinics and masters: confirmed, declined, moved. Shown on Home until the owner closes them.
function bookingNews(){
  if(!M.me) return [];
  const my = mkNeed('my', () => API.myBookings()); if(!Array.isArray(my)) return [];
  const seen = S.settings.bookSeen || {}, weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  return my.map(b => ({b, kind: b.status === 'declined' ? 'declined' : b.status === 'accepted' ? (b.prev_date ? 'moved' : 'accepted') : ''}))
    .filter(({b, kind}) => kind && b.updated_at && b.updated_at > weekAgo && b.updated_at > (seen[b.id] || '') && (kind === 'declined' || b.date >= todayISO()))
    .sort((x, y) => y.b.updated_at.localeCompare(x.b.updated_at));
}
function newsText({b, kind}){
  const when = `${rel(b.date).toLowerCase()}${b.time ? ", " + fmtTime(b.time) : ""}`;
  const sub = [esc(b.service_name), b.other_name && esc(b.other_name)].filter(Boolean).join(' · ');
  return {icon: {accepted:'check', declined:'xcircle', moved:'repeat'}[kind], title: t('news.' + kind), sub: `${sub} — ${kind === 'moved' ? t('news.newTime', {when}) : when}`, note: b.partner_note || ''};
}
function seenNews(id){
  const b = (Array.isArray(M.my) ? M.my : []).find(x => x.id === id); if(!b) return;
  (S.settings.bookSeen ||= {})[id] = b.updated_at; save(); render();
}
function newsBlock(){
  const ns = bookingNews(); if(!ns.length) return '';
  return `<div class="news">${ns.slice(0, 3).map(n => { const x = newsText(n);
    return `<div class="news-i ${n.kind}" role="button" tabindex="0" onclick="seenNews('${n.b.id}');go('schedule')"><span class="news-ic">${ic(x.icon)}</span><div class="grow"><div class="t">${x.title}</div><div class="sm">${x.sub}</div>${x.note ? `<div class="sm muted">«${esc(x.note)}»</div>` : ''}</div>
      <button class="news-x" onclick="event.stopPropagation();seenNews('${n.b.id}')" aria-label="${t('news.close')}">✕</button></div>`; }).join('')}</div>`;
}
// without push from the server: a notification while Pawly is open, once per answer
function newsNotify(){
  if(S.settings.pushOn) return;
  const sent = S.settings.notified ||= {};
  bookingNews().forEach(n => { const key = `s|${n.b.id}|${n.b.updated_at}`; if(sent[key]) return; const x = newsText(n);
    notify(x.title, new DOMParser().parseFromString(x.sub, 'text/html').body.textContent + (x.note ? '\n' + x.note : ''), 'pawly-' + key).then(ok => { if(ok){ sent[key] = Date.now(); save(); } }); });
}
function nudgeBlock(){
  const ns = nudges(), shown = nudgeAll ? ns : ns.slice(0, 1), more = ns.length - 1;
  return `<section class="block"><h2>${t('nudge.title')}</h2>${ns.length ? `<div class="nudges">${shown.map(n => `<div class="nudge ${n.urgent?'urgent':''}"><div class="ic">${n.icon}</div><div class="grow"><div class="t">${n.title}</div><div class="muted sm">${n.sub}</div>
    <div class="row wrap" style="gap:6px;margin-top:10px"><button class="btn sm primary" onclick="findPlaces('${n.go[0]}')">${n.go[1]}</button><button class="btn sm ghost" onclick="${n.alt[0]}">${n.alt[1]}</button></div></div></div>`).join('')}</div>
    ${more > 0 ? `<button class="btn ghost sm full" style="margin-top:8px" onclick="nudgeAll=!nudgeAll;render()" aria-expanded="${nudgeAll}">${nudgeAll ? t('nudge.less') : t('nudge.more',{n:more})}</button>` : ''}`
    : `<div class="card muted">${t('nudge.allGood')}</div>`}</section>`;
}
// Reminders, bookings with masters and shop orders in one list (Today block + Profile counter).
const ACTIVE_ORDER = ['new','confirmed','delivering'];
function upcomingItems(days = 7){
  const td = todayISO(), end = addDays(td, days), out = [];
  S.reminders.filter(r => !r.done && r.date <= end).forEach(r => out.push({kind:'rem', key:r.date + (r.time || '99'), date:r.date, time:r.time, icon:ic('calendar'), title:r.title, sub:petName(r.petId)}));
  if(M.me){
    const my = mkNeed('my', () => API.myBookings()), os = mkNeed('orders', () => API.myOrders());
    if(Array.isArray(my)) my.filter(b => ACTIVE.includes(b.status) && b.date >= td).forEach(b =>
      out.push({kind:'book', key:b.date + (b.time || '99'), date:b.date, time:b.time, icon:ic(SPEC_CATS[b.category]), title:b.service_name, sub:b.other_name, status:b.status}));
    if(Array.isArray(os)) os.filter(o => ACTIVE_ORDER.includes(o.status)).forEach(o =>
      out.push({kind:'order', key:td + '00', icon:ic('box'), title:o.shop_name, sub:`${t('sh.count',{n:o.items.reduce((a,l) => a + l.qty, 0)})} · ${mkPrice(o.total)}`, status:o.status}));
  }
  return out.sort((a,b) => a.key.localeCompare(b.key));
}
function upRow(i){
  const when = i.kind === 'order' ? '' : `${rel(i.date)}${i.time ? ', ' + fmtTime(i.time) : ''}`;
  const pill = i.kind === 'rem' ? `<span class="pill ${i.date < todayISO() ? 'bad' : ''}">${when}</span>` : i.kind === 'book' ? statusPill(i.status) : orderPill(i.status);
  return `<div class="li click" role="button" tabindex="0" onclick="go('${i.kind === 'order' ? 'orders' : 'schedule'}')"><div class="ic">${i.icon}</div><div class="grow"><div class="t">${esc(i.title)}</div>
    <div class="muted sm">${esc(i.sub)}${i.kind === 'book' ? ' · ' + when : ''}</div></div>${pill}</div>`;
}
function ordersMini(){
  if(!M.me) return '';
  const os = mkNeed('orders', () => API.myOrders()); if(!Array.isArray(os)) return '';
  const act = os.filter(o => ACTIVE_ORDER.includes(o.status));
  return `<div class="card" style="margin-bottom:16px"><div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">${t('schedule.orders')}</h2><button class="btn sm" onclick="go('orders')">${t('schedule.allOrders')}</button></div>
    <div class="list">${act.map(o => upRow({kind:'order', icon:ic('box'), title:o.shop_name, sub:`${t('sh.count',{n:o.items.reduce((a,l) => a + l.qty, 0)})} · ${mkPrice(o.total)}`, status:o.status})).join('') || `<p class="muted" style="margin:6px 0">${t('schedule.noOrders')}</p>`}</div></div>`;
}
const stat = (n,l,c='') => `<div class="card stat"><div class="n" style="${c?`color:${c}`:''}">${n}</div><div class="l">${l}</div></div>`;
function resolveBtn(i){ return i.type==='rem' ? `<button class="btn sm" onclick="completeReminder('${i.id}')">${t('today.markDone')}</button>` : `<button class="btn sm" onclick="logAgain('${i.id}')">${t('today.logIt')}</button>`; }
function dueRow(i){
  const n = diffDays(todayISO(), i.date), cls = n<0 ? 'bad' : n<=2 ? 'warn' : '';
  return `<div class="li"><div class="ic">${i.icon}</div><div class="grow"><div class="t">${esc(i.title)}</div><div class="muted sm">${petIcon(i.petId)} ${esc(petName(i.petId))}${i.time?` · ${fmtTime(i.time)}`:''}${i.sub?` · ${esc(i.sub)}`:''}</div></div><div style="text-align:right"><span class="pill ${cls}">${rel(i.date)}</span><div style="margin-top:6px">${resolveBtn(i)}</div></div></div>`;
}

/* ---------- views: pets ---------- */
const speciesLabel = p => p.breed || t('species.'+p.species);
function vPets(){
  if(petSel && pet(petSel)) return vPet(pet(petSel));
  return `<div class="head"><div><h1>${t('pets.title')}</h1><p class="sub">${t('pets.count',{n:S.pets.length})}</p></div><button class="btn primary" onclick="editPet()">${t('pets.add')}</button></div>
  ${S.pets.length ? `<div class="petgrid">${S.pets.map((p,i) => {
    const w = latestWeight(p.id), od = dueItems(0).filter(x => x.petId===p.id && x.date < todayISO()).length, n = S.tasks.filter(x=>x.petId===p.id).length, src = photoSrc(p);
    return `<div class="pcard tone-${TONES[i % TONES.length]}" role="button" tabindex="0" onclick="go('pets','${p.id}')" onkeydown="if(event.key==='Enter')go('pets','${p.id}')">
      <div class="pc-media">${src ? `<img src="${src}" alt="">` : `<span>${speciesIcon(p.species)}</span>`}${od ? `<i class="pc-alert">${t('pets.overdue',{n:od})}</i>` : ''}</div>
      <div class="pc-name">${esc(p.name)}</div>
      <div class="pc-label">${t(p.birthday ? 'pet.age' : 'pet.breed')}</div><div class="pc-val">${esc(p.birthday ? age(p.birthday) : speciesLabel(p))}</div>
      <div class="pc-pill">${w ? t('pets.weightPill',{v:`${num(w.value)} ${unit()}`}) : t('pets.dailyTasks',{n})}</div></div>`; }).join('')}</div>`
  : `<div class="card empty"><div class="e">${ic('paw')}</div><p>${t('pets.empty')}</p><button class="btn primary" onclick="editPet()">${t('pets.addFirst')}</button></div>`}`;
}
const TONES = ['lav','cream','red','green','olive'];
const latestWeight = pid => S.health.filter(h => h.petId===pid && h.kind==='weight' && h.value!=null).sort(byDateDesc)[0];
function setPetTab(tb){ petTab = tb; render(); }
function vPet(p){
  const od = dueItems(0).filter(i => i.type==='health' && i.petId===p.id && i.date < todayISO()).length;
  const src = photoSrc(p), id = p.id;
  const tile = (ic, tone, label, act) => `<button class="tile tone-${tone}" onclick="${act}"><span class="ti">${icon(ic,26)}</span>${label}</button>`;
  return `<div class="pethero">${src ? `<img src="${src}" alt="${esc(p.name)}">` : `<span class="hero-emoji">${speciesIcon(p.species)}</span>`}
    <button class="iconbtn hero-back" onclick="go('pets')" aria-label="${t('pet.back')}">${icon('chevL')}</button>
    <button class="iconbtn hero-edit" onclick="editPet('${id}')" aria-label="${t('pet.editProfile')}">${icon('pencil')}</button></div>
  <div style="margin:18px 0 16px"><h1>${esc(p.name)}</h1><p class="sub" style="margin:0">${esc(speciesLabel(p))}${p.birthday ? ` · ${exactAge(p.birthday)}` : ''}</p></div>
  <div class="tiles">
    ${tile('pulse','red',t('pet.tabHealth'),`editHealth(null,{petId:'${id}'})`)}
    ${tile('scale','cream',t('tile.weight'),`editHealth(null,{petId:'${id}',kind:'weight',title:t('health.weighIn')})`)}
    ${tile('check','lav',t('tile.task'),`editTask(null,'${id}')`)}
    ${tile('dollar','green',t('tile.expense'),`editExpense(null,{petId:'${id}'})`)}
    ${tile('scissors','olive',t('tile.grooming'),`editHealth(null,{petId:'${id}',kind:'grooming',title:t('health.grooming')})`)}
  </div>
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
      <div class="list">${ts.map(x => `<div class="li click" onclick="editTask('${x.id}')"><div class="ic">${ic(TASK[x.type]||'check')}</div><div class="grow"><div class="t">${esc(x.title)}</div><div class="muted sm">${t('task.'+x.type)}</div></div><span class="muted sm">${fmtTime(x.time)||t('common.anyTime')}</span></div>`).join('') || `<p class="muted sm">${t('pet.noTasks')}</p>`}</div></div>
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
  <div class="card"><div class="row" style="margin-bottom:10px"><h2 class="grow" style="margin:0">${t('health.history')}</h2><button class="btn sm" onclick="editHealth(null,{petId:'${p.id}'})">${t('pet.addHealth')}</button></div>
    ${any ? `<div class="chips">${chip(t('health.allTypes'), hf.kind==='all', "hf.kind='all'")}${Object.keys(HEALTH).map(k => chip(`${ic(HEALTH[k])} ${t('health.'+k)}`, hf.kind===k, `hf.kind='${k}'`)).join('')}</div>` : ''}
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
  return `<div class="li click" onclick="editHealth('${h.id}')"><div class="ic">${ic(HEALTH[h.kind]||'note')}</div><div class="grow"><div class="t">${esc(h.title)}${h.kind==='weight'&&h.value!=null?` · ${num(h.value)} ${unit()}`:''}</div><div class="muted sm">${t('health.'+h.kind)} · ${fmtLong(h.date)}</div>${h.notes?`<div class="sm" style="margin-top:3px">${esc(h.notes)}</div>`:''}</div>${pill}</div>`;
}
const chip = (label, on, act) => `<button class="chip ${on?'on':''}" onclick="${act};render()">${label}</button>`;

/* ---------- views: appointments (reminders) ---------- */
function vSchedule(){
  const td = todayISO(), open = S.reminders.filter(r => !r.done).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
  const groups = [['overdue', open.filter(r => r.date < td)], ['today', open.filter(r => r.date === td)], ['week', open.filter(r => r.date > td && diffDays(td,r.date) <= 7)], ['later', open.filter(r => diffDays(td,r.date) > 7)]];
  const done = S.reminders.filter(r => r.done).sort(byDateDesc).slice(0,10);
  const row = r => `<div class="li"><label class="check ${r.done?'on':''}" style="border:0;padding:4px" onclick="event.stopPropagation()"><input type="checkbox" ${r.done?'checked':''} onchange="${r.done?`reopenReminder('${r.id}')`:`completeReminder('${r.id}')`}"><span class="tick"></span></label><div class="grow click" style="cursor:pointer" onclick="editReminder('${r.id}')"><div class="t ${r.done?'muted':''}" style="${r.done?'text-decoration:line-through':''}">${esc(r.title)}</div><div class="muted sm">${petIcon(r.petId)} ${esc(petName(r.petId))}${r.time?` · ${fmtTime(r.time)}`:''}${r.repeat&&r.repeat!=='none'?` · ${ic('repeat')} ${t('repeat.'+r.repeat)}`:''}${r.notes?` · ${esc(r.notes)}`:''}</div></div><span class="pill ${!r.done&&r.date<td?'bad':''}">${r.done?fmt(r.date):rel(r.date)}</span></div>`;
  return `${backBtn(t('profile.back'),'profile')}<div class="head"><div><h1>${t('schedule.title')}</h1><p class="sub">${t('schedule.sub')}</p></div><button class="btn primary" onclick="editReminder()">${t('schedule.add')}</button></div>
  ${bookingsBlock()}
  ${ordersMini()}
  <h2 style="margin-top:8px">${t('schedule.reminders')}</h2>
  <div class="grid">${groups.filter(g => g[1].length).map(([k,rs]) => `<div class="card"><h2 style="${k==='overdue'?'color:var(--danger)':''}">${t('schedule.'+k)}</h2><div class="list">${rs.map(row).join('')}</div></div>`).join('') || `<div class="card empty"><div class="e">${ic('calendar')}</div><p>${t('schedule.empty')}</p></div>`}
  ${done.length ? `<div class="card"><h2 class="muted">${t('schedule.done')}</h2><div class="list">${done.map(row).join('')}</div></div>` : ''}</div>`;
}

/* ---------- views: services (places from data/places.json) ---------- */
let PL = null, plErr = false, placeSel = null, pf = {q:'', type:'all', district:'all', openNow:false, mode:'list', me:null, locating:false, recenter:false, mapView:null};
const DAYS = ['sun','mon','tue','wed','thu','fri','sat'];
const PLACE_ICON = {vet:'stetho',grooming:'scissors',shop:'bag',hotel:'bed',training:'cap'};   // icon names
const CUR = {AMD:'֏',USD:'$',EUR:'€',RUB:'₽'};
const typeLabel = k => hasT('placeType.'+k) ? t('placeType.'+k) : (PL?.types?.[k] || k);
let plLoading = false;
function loadPlaces(){
  if(plLoading) return; plLoading = true;
  fetch('data/places.json').then(r => { if(!r.ok) throw 0; return r.json(); })
    .then(d => { PL = normalizePlaces(d); plErr = false; })
    .catch(() => { plErr = true; })
    .finally(() => { plLoading = false; if(view==='services') render(); else if(view==='today' && !S.pets.length) welPlacesReady(); });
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
const distPill = p => { const d = placeDist(p); return d == null ? '' : `<span class="pill">${ic('pin')} ${fmtDist(d)}</span>`; };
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
// Companies registered in Pawly (bookable, with reviews), shown above the reference list of places.
function companiesBlock(){
  const cs = mkNeed('shops', () => API.listShops()); if(!Array.isArray(cs) || !cs.length) return '';
  const list = [...cs].sort((a,b) => bayes(b) - bayes(a));
  return `<h2>${t('co.registered')}</h2><div class="grid g2" style="margin-bottom:22px">${list.map(c => `<div class="card mcard tone-lav" role="button" tabindex="0" onclick="go('store','${c.id}')" onkeydown="if(event.key==='Enter')go('store','${c.id}')">
    <div class="row" style="align-items:flex-start;gap:14px">${shopLogo(c,'lg')}<div class="grow">${favBtn('company', c.id, 'corner')}<div class="t">${esc(c.name)} ${c.verified ? verifiedBadge() : ''}</div><div class="sm">${ratingLine(c)}</div>
      ${c.address ? `<div class="muted sm">${ic('pin')} ${esc(c.address)}</div>` : ''}${c.about ? `<div class="sm co-about">${esc(c.about)}</div>` : ''}</div></div>
    <div class="row wrap" style="gap:6px;margin-top:10px">${kindPills(c)}</div></div>`).join('')}</div><h2>${t('co.directory')}</h2>`;
}
function vServices(){
  if(placeSel){ const p = PL?.places.find(x => x.id===placeSel); if(p) return vPlace(p); }
  if(MK.mode === 'masters') return vMasters();
  const head = `<div class="head"><div><h1>${t('services.title')}</h1><p class="sub">${t('services.sub')}</p></div>
    <div class="row wrap">${modeSeg()}${seg([['list',`${icon('list',18)}<span class="sr">${t('services.list')}</span>`],['map',`${icon('map',18)}<span class="sr">${t('services.map')}</span>`]], pf.mode, 'setPlaceMode')}</div></div>`;
  if(plErr) return head + `<div class="card empty"><div class="e">${ic('pin')}</div><p>${t('services.loadError')}<br><span class="sm">${t('services.loadErrorHint')}</span></p><button class="btn" onclick="plErr=false;loadPlaces();render()">${t('common.tryAgain')}</button></div>`;
  if(!PL){ loadPlaces(); return head + `<div class="card empty">${t('services.loading')}</div>`; }
  const types = Object.keys(PL.types || {}), districts = [...new Set(PL.places.map(p => p.district).filter(Boolean))].sort((a,b) => a.localeCompare(b, locale()));
  const nF = (pf.district!=='all') + pf.openNow + !!pf.me;
  const cat = (k, ic, label) => `<button class="chip cat ${pf.type===k?'on':''}" onclick="pf.type='${k}';render()" aria-pressed="${pf.type===k}"><span class="ci">${ic}</span>${esc(label)}</button>`;
  return head + `${pf.mode === 'list' ? companiesBlock() : ''}
  <div class="search">${icon('search')}<input id="placeSearch" type="search" placeholder="${esc(t('services.search'))}" value="${esc(pf.q)}" oninput="pf.q=this.value;renderPlaceList()" autocomplete="off">
    <button class="filterbtn ${pf.showFilters?'on':''}" onclick="pf.showFilters=!pf.showFilters;render()" aria-label="${t('services.filters')}" aria-expanded="${!!pf.showFilters}">${icon('sliders',20)}<span>${t('services.filters')}</span>${nF ? `<i class="fcount">${nF}</i>` : ''}</button></div>
  <div class="chips cats">${cat('all',ic('paw'),t('services.allTypes'))}${types.map(k => cat(k, ic(PLACE_ICON[k]||'pin'), typeLabel(k))).join('')}</div>
  ${pf.showFilters ? `<div class="row wrap filters">
    <select class="select" aria-label="${esc(t('services.district'))}" onchange="pf.district=this.value;render()"><option value="all">${t('services.allDistricts')}</option>${districts.map(d => `<option ${pf.district===d?'selected':''}>${esc(d)}</option>`).join('')}</select>
    <button class="chip ${pf.openNow?'on':''}" onclick="pf.openNow=!pf.openNow;render()">${t('services.openNow')}</button>
    <button class="chip ${pf.me?'on':''}" onclick="nearMe()" ${pf.locating?'disabled':''}>${pf.locating ? '' : ic('pin') + ' '}${t(pf.locating ? 'services.locating' : pf.me ? 'services.nearMeOn' : 'services.nearMe')}</button>
  </div>` : ''}
  <div class="row" style="margin-bottom:12px"><span class="muted sm" id="placeCount"></span></div>
  ${pf.mode==='map' ? `<div class="mapwrap card"><div id="placeMap"></div><div class="legend">${types.map(k => `<span><i class="dot t-${k}"></i>${esc(typeLabel(k))}</span>`).join('')}</div></div>` : `<div class="grid g2" id="placeList"></div>`}`;
}
function renderPlaceList(){
  const count = document.getElementById('placeCount'); if(!count) return;
  const list = filteredPlaces();
  count.textContent = t('services.count',{n:list.length});
  if(pf.mode==='map') return renderPlaceMap(list);
  document.getElementById('placeList').innerHTML = list.map(p => { const mp = minPrice(p);
    return `<div class="card placecard tone-${p.type}" role="button" tabindex="0" onclick="go('services','${p.id}')" onkeydown="if(event.key==='Enter')go('services','${p.id}')">
      <div class="row" style="align-items:flex-start"><div class="avatar">${ic(PLACE_ICON[p.type]||'pin')}</div><div class="grow"><div class="t">${esc(p.name)}</div><div class="muted sm">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</div></div>${favBtn('place', p.id)}</div>
      <div class="muted sm" style="margin:10px 0">${esc(p.address)}</div>
      <div class="row wrap" style="gap:6px">${openPill(p)}${distPill(p)}${mp!=null?`<span class="pill white">${t('services.from',{p:priceFmt(mp)})}</span>`:''}</div></div>`; }).join('')
    || `<div class="card empty" style="grid-column:1/-1"><div class="e">${ic('search')}</div><p>${t('services.noMatch')}</p><button class="btn sm" onclick="Object.assign(pf,{q:'',type:'all',district:'all',openNow:false});render()">${t('services.clear')}</button></div>`;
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
    loadLeaflet().then(() => renderPlaceList()).catch(() => { el.innerHTML = `<div class="empty"><div class="e">${ic('map')}</div><p>${t('map.offline')}</p><button class="btn sm" onclick="renderPlaceList()">${t('common.tryAgain')}</button></div>`; });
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
    const icon = L.divIcon({className:'', html:`<div class="pin t-${p.type} ${open?'':'closed'}"><span>${ic(PLACE_ICON[p.type]||'pin')}</span></div>`, iconSize:[34,34], iconAnchor:[17,34]});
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
  <div class="head"><div class="row" style="align-items:flex-start"><div class="avatar lg">${ic(PLACE_ICON[p.type]||'pin')}</div><div class="grow"><h1>${esc(p.name)}</h1><p class="sub" style="margin:2px 0 8px">${esc(typeLabel(p.type))} · ${esc(districtOf(p))}</p><div class="row wrap" style="gap:6px">${openPill(p)}${distPill(p)}</div></div>${favBtn('place', p.id)}</div></div>
  <div class="actions">
    ${tel ? `<a class="btn" href="${tel}">${ic('phone')} ${t('place.call')}</a>` : ''}
    <a class="btn" href="${route}" target="_blank" rel="noopener">${ic('compass')} ${t('place.route')}</a>
    <button class="btn primary" onclick="toast(t('place.bookSoon'))">${ic('calendar')} ${t('place.book')}</button>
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

/* ---------- views: profile (pet owner) ---------- */
// Dashboard title row with the ⋯ menu — kept for the (hidden for now) master/company dashboards.
const dashHead = (title, sub) => `<div class="head"><div class="grow"><h1>${title}</h1><p class="sub">${sub}</p></div>
  <button class="iconbtn" onclick="openProfileMenu()" aria-label="${t('pm.menu')}" aria-haspopup="dialog">${icon('dots')}</button></div>`;
const ownerName = () => S.settings.ownerName || M.me?.name || '';
const ownerAvatar = (cls = '') => isImg(S.settings.ownerPhoto) ? `<div class="avatar ${cls} photo"><img src="${S.settings.ownerPhoto}" alt=""></div>`
  : `<div class="avatar ${cls} initial tone-lav">${ownerName() ? esc(ownerName()[0].toUpperCase()) : ic('person')}</div>`;
function openProfileMenu(){
  const me = M.me;
  const it = (ic, label, act, cls='') => `<button class="menu-item ${cls}" onclick="closeModal();${act}">${icon(ic,20)}<span class="grow">${label}</span>${cls ? '' : '<span class="muted">›</span>'}</button>`;
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="sheet menu-sheet" role="dialog" aria-modal="true" aria-label="${t('pm.menu')}">
    <div class="row" style="gap:14px;margin-bottom:14px">${ownerAvatar('lg')}<div class="grow"><b style="font-size:18px">${esc(ownerName() || t('op.noName'))}</b><div class="muted sm">${esc(me?.email || t('op.notSignedIn'))}</div></div>
      <button class="iconbtn sm" onclick="closeModal()" aria-label="${t('common.cancel')}">✕</button></div>
    ${it('paw', t('ap.become'), 'openMasterApplication()')}
    ${it('help', t('help.title'), "go('help')")}
    ${typeof amAdmin === 'function' && amAdmin() ? it('key', 'Админ-панель', "go('admin')") : ''}
    ${me ? it('logout', t('mk.signout'), 'signOut()', 'warn') + it('trash', t('acc.delete'), 'deleteAccount()', 'danger') : it('user', t('mk.signin'), "openAuth('signin')")}
  </div>`;
  m.classList.add('open');
}
function editOwnerProfile(){
  openForm({ title: t('op.editTitle'), submitLabel: t('common.save'),
    data: {photo: isImg(S.settings.ownerPhoto) ? S.settings.ownerPhoto : '', name: ownerName(), district: S.settings.district || ''},
    fields: [{k:'photo', l:t('form.photo'), type:'photo', icon:ic('person')}, {k:'name', l:t('op.name'), req:1, ph:t('profile.namePh')},
      {k:'district', l:t('op.district'), type:'select', opts:{'':'—', ...Object.fromEntries(DISTRICTS.map(d => [d, d]))}}],
    after: f => wirePhoto(f, ic('person')),
    onSave: d => {
      const before = S.settings.ownerPhoto;
      S.settings.ownerName = d.name; S.settings.district = d.district; if(d.photo) S.settings.ownerPhoto = d.photo; else delete S.settings.ownerPhoto;
      if(!save()){ if(before) S.settings.ownerPhoto = before; else delete S.settings.ownerPhoto; }
      if(M.me) API.updateMe({name: d.name, avatar: d.photo || null, districts: d.district ? [d.district] : []}).then(u => { M.me = u; }).catch(() => {});   // keep the account in sync (best effort)
    }});
}
function pickDistrict(){   // quick district choice right from the profile header
  const cur = S.settings.district || '', m = document.getElementById('modal');
  const b = (d, label) => `<button class="chip ${cur===d?'on':''}" onclick="setDistrict('${esc(d)}')">${esc(label)}</button>`;
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${t('op.district')}">
    <div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">${t('op.district')}</h2><button class="iconbtn sm" onclick="closeModal()" aria-label="${t('common.cancel')}">✕</button></div>
    <p class="muted sm" style="margin:0 0 14px">${t('op.districtHint')}</p>
    <div class="row wrap" style="gap:8px">${DISTRICTS.map(d => b(d, d)).join('')}${cur ? b('', t('op.noDistrictPick')) : ''}</div></div>`;
  m.classList.add('open');
}
function setDistrict(d){
  S.settings.district = d; save(); closeModal(); render();
  if(M.me) API.updateMe({districts: d ? [d] : []}).then(u => { M.me = u; }).catch(() => {});
}
function vProfile(){
  const name = ownerName(), favN = FAV_KINDS.reduce((a,k) => a + favs()[k].length, 0), addr = mainAddress(), nt = notifySettings();
  const item = (to, ic, title, sub, extra='') => `<div class="li click" onclick="go('${to}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')go('${to}')"><div class="ic">${ic}</div><div class="grow"><div class="t">${title}</div><div class="muted sm">${sub}</div></div>${extra}<span class="muted">›</span></div>`;
  const badge = n => n ? `<span class="badge">${n}</span>` : '';
  const ntOn = ['vaccines','bookings','meds'].filter(k => nt[k]).map(k => t('nt.' + k)).join(', ');
  const stat = (to, n, label) => `<button class="oh-stat" onclick="go('${to}')"><b>${n}</b><span>${label}</span></button>`;
  const dist = S.settings.district;
  return `<div class="card owner-head">
    <div class="oh-top">
      <button class="oh-ava" onclick="editOwnerProfile()" aria-label="${t('op.photo')}">${ownerAvatar('xl')}<span class="oh-cam">${icon('camera',15)}</span></button>
      <div class="grow oh-id">
        <div class="oh-name">${esc(name || t('op.noName'))}</div>
        <div class="muted sm oh-mail">${esc(M.me?.email || t('op.notSignedIn'))}</div>
        <button class="oh-dist ${dist ? '' : 'empty'}" onclick="pickDistrict()">${icon(dist ? 'pin' : 'plus',15)}<span>${esc(dist || t('op.addDistrict'))}</span></button>
      </div>
      <div class="oh-acts">
        <button class="iconbtn sm" onclick="editOwnerProfile()" aria-label="${t('op.edit')}">${icon('pencil',18)}</button>
        <button class="iconbtn sm" onclick="openProfileMenu()" aria-label="${t('pm.menu')}" aria-haspopup="dialog">${icon('dots',18)}</button>
      </div>
    </div>
    <div class="oh-stats">
      ${stat('pets', S.pets.length, t('op.statPets'))}
      ${stat('schedule', upcomingItems().length, t('op.statBookings'))}
      ${stat('favorites', favN, t('fav.title'))}
    </div></div>
  ${typeof adminEntry === 'function' ? adminEntry() : ''}
  ${M.me === null ? `<div class="card tone-lav" style="margin-bottom:16px"><p style="margin:0 0 12px">${t('mk.loginPrompt')}</p><div class="row wrap"><button class="btn primary" onclick="openAuth('signup')">${t('mk.signup')}</button><button class="btn" onclick="openAuth('signin')">${t('mk.signin')}</button></div></div>` : ''}
  <div class="card"><div class="list">
    ${item('pets', icon('paw'), t('op.pets'), S.pets.length ? S.pets.map(p => esc(p.name)).join(', ') : t('op.noPets'), badge(0))}
    ${item('schedule', icon('calendar'), t('profile.bookings'), t('profile.bookingsSub'), badge(upcomingItems().length))}
    ${item('favorites', icon('heart'), t('fav.title'), favN ? t('fav.count', {n:favN}) : t('fav.emptyShort'))}
    ${item('addresses', icon('pin'), t('addr.title'), addr ? esc(addr) : t('addr.none'))}
    ${item('notify', icon('bell'), t('nt.title'), ntOn || t('nt.allOff'))}
    ${item('expenses', icon('dollar'), t('profile.expenses'), t('profile.expensesSub'))}
    ${item('data', icon('sliders'), t('profile.settings'), t('profile.settingsSub'))}
  </div></div>
  <p class="muted sm" style="text-align:center;margin-top:24px">${t(LIVE && M.me ? 'profile.footerCloud' : 'profile.footer')}</p>`;
}

/* ---------- favourites (♥ on masters, places, companies and products) ---------- */
const FAV_KINDS = ['master','place','company','product'];
function favs(){ S.favorites ||= {}; FAV_KINDS.forEach(k => S.favorites[k] ||= []); return S.favorites; }
const isFav = (k, id) => favs()[k].includes(id);
const favBtn = (k, id, cls = '') => `<button class="favbtn ${cls} ${isFav(k,id) ? 'on' : ''}" onclick="event.stopPropagation();toggleFav('${k}','${id}',this)" aria-pressed="${isFav(k,id)}" aria-label="${t(isFav(k,id) ? 'fav.remove' : 'fav.add')}">${icon('heart',20)}</button>`;
function toggleFav(k, id, btn){
  const f = favs()[k], i = f.indexOf(id), on = i < 0;
  if(on) f.push(id); else f.splice(i, 1);
  save();
  if(btn){ btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.setAttribute('aria-label', t(on ? 'fav.remove' : 'fav.add')); }
  toast(t(on ? 'fav.added' : 'fav.removed'));
  if(view === 'favorites') render();
}
function vFavorites(){
  const f = favs(), back = backBtn(t('profile.back'), 'profile'), total = FAV_KINDS.reduce((a,k) => a + f[k].length, 0);
  if(!total) return `${back}<h1>${t('fav.title')}</h1><div class="card empty"><div class="e">${ic('heart')}</div><p>${t('fav.empty')}</p><div class="row wrap" style="justify-content:center"><button class="btn primary" onclick="go('services')">${t('nav.services')}</button><button class="btn" onclick="go('shop')">${t('nav.shop')}</button></div></div>`;
  const specs = f.master.length ? mkNeed('specs', () => API.listSpecialists()) : [], shops = f.company.length ? mkNeed('shops', () => API.listShops()) : [], prods = f.product.length ? mkNeed('products', () => API.listProducts()) : [];
  if(f.place.length && !PL) loadPlaces();
  const row = (go_, ic, title, sub, k, id) => `<div class="li click" onclick="${go_}"><div class="ic">${ic}</div><div class="grow"><div class="t">${title}</div><div class="muted sm">${sub}</div></div>${favBtn(k, id)}</div>`;
  const masters = Array.isArray(specs) ? specs.filter(s => f.master.includes(s.id)) : null;
  const companies = Array.isArray(shops) ? shops.filter(s => f.company.includes(s.id)) : null;
  const places = PL ? PL.places.filter(p => f.place.includes(p.id)) : null;
  const products = Array.isArray(prods) ? prods.filter(p => f.product.includes(p.id)) : null;
  const sec = (title, n, body) => n ? `<h2 style="margin-top:18px">${title} · ${n}</h2>${body}` : '';
  return `${back}<h1>${t('fav.title')}</h1><p class="sub">${t('fav.sub')}</p>
  ${sec(t('mk.masters'), f.master.length, masters ? `<div class="card"><div class="list">${masters.map(s => row(`go('master','${s.id}')`, specAvatar(s), esc(shortName(s.name)), `${s.review_count ? '★ ' + rate1(s.rating) + ' · ' : ''}${specCats(s).map(c => t('cat.' + c)).join(', ')}`, 'master', s.id)).join('') || `<p class="muted">${t('fav.gone')}</p>`}</div></div>` : loadingCard())}
  ${sec(t('fav.places'), f.company.length + f.place.length, (companies && places) || (!f.company.length && places) || (!f.place.length && companies) ? `<div class="card"><div class="list">${[
      ...(companies || []).map(c => row(`go('store','${c.id}')`, shopLogo(c), esc(c.name), (c.kinds || []).map(k => t('ck.' + k)).join(', '), 'company', c.id)),
      ...(places || []).map(p => row(`go('services','${p.id}')`, ic(PLACE_ICON[p.type] || 'pin'), esc(p.name), `${esc(typeLabel(p.type))} · ${esc(districtOf(p))}`, 'place', p.id))].join('') || `<p class="muted">${t('fav.gone')}</p>`}</div></div>` : loadingCard())}
  ${sec(t('sh.products'), f.product.length, products ? `<div class="prodgrid">${products.map(productCard).join('') || `<p class="muted">${t('fav.gone')}</p>`}</div>` : loadingCard())}`;
}

/* ---------- my addresses (several, one main) ---------- */
function addresses(){
  S.addresses ||= [];
  if(!S.addresses.length && S.settings.address){ S.addresses.push({id:uid(), label:t('addr.home'), text:S.settings.address, main:true}); delete S.settings.address; save(); }
  return S.addresses;
}
const mainAddress = () => (addresses().find(a => a.main) || addresses()[0])?.text || '';
function rememberAddress(text){   // a new address typed at checkout is kept for next time
  text = (text || '').trim(); if(!text || addresses().some(a => a.text === text)) return;
  S.addresses.push({id:uid(), label:t('addr.other'), text, main: !S.addresses.length});
}
function vAddresses(){
  const list = addresses();
  return `${backBtn(t('profile.back'), 'profile')}<div class="head"><div><h1>${t('addr.title')}</h1><p class="sub">${t('addr.sub')}</p></div><button class="btn primary" onclick="editAddress()">${t('addr.add')}</button></div>
  <div class="card"><div class="list">${list.map(a => `<div class="li click" onclick="editAddress('${a.id}')"><div class="ic">${icon('pin',20)}</div><div class="grow"><div class="t">${esc(a.label || t('addr.other'))}</div><div class="muted sm">${esc(a.text)}</div></div>
      ${a.main ? `<span class="pill ok">${t('addr.main')}</span>` : `<button class="btn sm" onclick="event.stopPropagation();setMainAddress('${a.id}')">${t('addr.makeMain')}</button>`}</div>`).join('')
    || `<div class="empty"><div class="e">${ic('pin')}</div><p>${t('addr.empty')}</p></div>`}</div></div>`;
}
function setMainAddress(id){ addresses().forEach(a => a.main = a.id === id); save(); render(); toast(t('common.saved')); }
function editAddress(id){
  const a = id ? addresses().find(x => x.id === id) : null;
  openForm({ title: t(a ? 'addr.edit' : 'addr.new'), data: a ? {...a, main: a.main ? '1' : '0'} : {label: addresses().length ? '' : t('addr.home'), main: addresses().length ? '0' : '1'},
    fields: [{k:'label', l:t('addr.label'), ph:t('addr.labelPh')}, {k:'text', l:t('addr.text'), type:'textarea', req:1, ph:t('sh.addressPh')},
      {k:'main', l:t('addr.main'), type:'select', opts:{'1':t('addr.mainYes'), '0':t('addr.mainNo')}}],
    onSave: d => {
      const list = addresses(), row = a || {id:uid()};
      Object.assign(row, {label:d.label, text:d.text, main: d.main === '1'});
      if(!a) list.push(row);
      if(row.main) list.forEach(x => x.main = x === row); else if(!list.some(x => x.main)) list[0].main = true;
    },
    onDelete: a ? () => { S.addresses = addresses().filter(x => x.id !== id); if(S.addresses.length && !S.addresses.some(x => x.main)) S.addresses[0].main = true; } : null });
}

/* ---------- notifications (vaccines, bookings, medicines) ---------- */
// Without a push server Pawly can only notify while it is open or in the background:
// a summary once a day (vaccines, medicines, untimed reminders) and, for anything with a time
// (bookings, reminders), one alert 1 hour before. Opening the app catches up on what starts within the hour.
const LEAD_MIN = 60;
function notifySettings(){ S.settings.notify ||= {vaccines:true, bookings:true, meds:true}; return S.settings.notify; }
function setNotify(k, on){ notifySettings()[k] = on; save(); toast(t('common.saved')); }
function atLocal(date, time){ const [y,m,d] = date.split('-').map(Number), [h,mi] = (time || '00:00').split(':').map(Number); return new Date(y, m-1, d, h, mi).getTime(); }
// accepted bookings with a time; remembered so the alert works before the list is loaded again
function upcomingBookings(){
  if(Array.isArray(M.my)){
    const list = M.my.filter(b => b.status === 'accepted' && b.date && b.time).map(b => ({id:b.id, date:b.date, time:String(b.time).slice(0,5), name:b.service_name}));
    if(JSON.stringify(list) !== JSON.stringify(S.settings.bookCache || [])){ S.settings.bookCache = list; save(); }
  }
  return M.me ? (S.settings.bookCache || []) : [];
}
// everything that happens at a known time: [{key, at, title}]
function timedItems(){
  if(!notifySettings().bookings) return [];
  return [
    ...S.reminders.filter(r => !r.done && r.date && r.time).map(r => ({key:`r|${r.id}|${r.date}|${r.time}`, at:atLocal(r.date, r.time), title:`📅 ${r.title}`})),
    ...upcomingBookings().map(b => ({key:`b|${b.id}|${b.date}|${b.time}`, at:atLocal(b.date, b.time), title:`🐾 ${b.name}`}))
  ];
}
function notifyLines(){
  const nt = notifySettings(), td = todayISO(), now = Date.now(), out = [];
  if(nt.vaccines) S.health.filter(h => (h.kind === 'vaccine' || h.kind === 'medication') && h.nextDue && !superseded(h) && pet(h.petId) && diffDays(td, h.nextDue) <= 3)
    .forEach(h => out.push(`🩺 ${petName(h.petId)}: ${h.title} — ${rel(h.nextDue).toLowerCase()}`));
  if(nt.bookings){
    // a booking or reminder whose time has already passed is not worth a notification
    S.reminders.filter(r => !r.done && r.date <= addDays(td, 1) && !(r.time && atLocal(r.date, r.time) < now)).forEach(r => out.push(`📅 ${r.title} — ${rel(r.date).toLowerCase()}${r.time ? ', ' + fmtTime(r.time) : ''}`));
    upcomingBookings().filter(b => b.date <= addDays(td, 1) && atLocal(b.date, b.time) >= now).forEach(b => out.push(`🐾 ${b.name} — ${rel(b.date).toLowerCase()}, ${fmtTime(b.time)}`));
  }
  if(nt.meds) S.tasks.filter(x => x.type === 'meds' && !S.done[td + '|' + x.id]).forEach(x => out.push(`💊 ${petName(x.petId)}: ${x.title}${x.time ? ' — ' + fmtTime(x.time) : ''}`));
  return out;
}
async function notify(title, body, tag){
  if(!('Notification' in window) || Notification.permission !== 'granted') return false;
  try { const reg = await navigator.serviceWorker?.getRegistration(); if(reg) await reg.showNotification(title, {body, icon:'icons/icon-192.png', tag}); else new Notification(title, {body, icon:'icons/icon-192.png', tag}); return true; }
  catch(e){ return false; }
}
function showNotification(lines){
  if(!lines.length) return Promise.resolve(false);
  return notify('Pawly', lines.slice(0, 5).join('\n') + (lines.length > 5 ? `\n${t('nudge.more', {n: lines.length - 5})}` : ''), 'pawly-daily');
}
function maybeNotify(){
  if(S.settings.notifyLast === todayISO()) return;
  showNotification(notifyLines()).then(ok => { if(ok){ S.settings.notifyLast = todayISO(); save(); } });
}
// "in 1 hour" alerts: checked every minute, when Pawly comes back to the screen, and by a timer set for the next one
let soonTimer = 0;
async function checkSoon(){
  clearTimeout(soonTimer);
  newsNotify();
  if(S.settings.pushOn) return;   // the server sends these (push), even when Pawly is closed
  const now = Date.now(), sent = S.settings.notified ||= {}, items = timedItems();
  for(const k in sent) if(now - sent[k] > 3 * 864e5) delete sent[k];   // forget alerts older than 3 days
  for(const i of items.filter(i => !sent[i.key] && i.at > now && i.at - now <= LEAD_MIN * 60000)){
    const min = Math.max(1, Math.round((i.at - now) / 60000)), hm = new Date(i.at).toTimeString().slice(0,5);
    if(await notify(i.title, t('nt.soon', {n:min, time:fmtTime(hm)}), 'pawly-' + i.key)){ sent[i.key] = now; save(); }
  }
  const next = items.map(i => i.at - LEAD_MIN * 60000).filter(x => x > now).sort((a,b) => a - b)[0];
  if(next && next - now < 864e5) soonTimer = setTimeout(checkSoon, next - now + 500);
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible'){ checkSoon(); maybeNotify(); } else pushSync(); });

/* ---------- push from the server: arrives even when Pawly is closed ---------- */
// Needs supabase/push.sql, the send-reminders function and vapidPublicKey in config.js.
// The device registers itself; timed reminders are sent to the server, bookings the server knows itself.
const VAPID = (window.PAWLY_CONFIG || {}).vapidPublicKey || '';
const pushSupported = () => !!(LIVE && VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
var pushSub = null, pushSynced = '', pushSyncTimer = 0;   // var: save() may run before this line
function b64uBytes(s){ const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
async function pushSetup(){
  if(!pushSupported() || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64uBytes(VAPID)});
    const j = sub.toJSON();
    await API.rpc('push_subscribe', {p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth, p_tz:Intl.DateTimeFormat().resolvedOptions().timeZone || '', p_lang:LANG});
    pushSub = j; pushSynced = '';
    if(!S.settings.pushOn){ S.settings.pushOn = true; save(); }
    pushSync();
  } catch(e){ console.warn('push setup failed', e); if(S.settings.pushOn){ S.settings.pushOn = false; save(); } }
}
// send the timed reminders (1 hour before each) to the server, only when they changed
async function pushSync(){
  clearTimeout(pushSyncTimer);
  if(!pushSub) return;
  const now = Date.now(), items = notifySettings().bookings ? S.reminders.filter(r => !r.done && r.date && r.time).map(r => ({at:atLocal(r.date, r.time), r}))
    .filter(x => x.at > now && x.at - now < 60 * 864e5)
    .map(({at, r}) => ({key:`r|${r.id}|${r.date}|${r.time}`, fire_at:new Date(at - LEAD_MIN * 60000).toISOString(), title:`📅 ${r.title}`, body:t('nt.soon', {n:LEAD_MIN, time:fmtTime(r.time)})})) : [];
  const sig = JSON.stringify(items);
  if(sig === pushSynced) return;
  try { await API.rpc('push_sync', {p_endpoint:pushSub.endpoint, p_items:items, p_auth:pushSub.keys.auth}); pushSynced = sig; } catch(e){ console.warn('push sync failed', e); }
}
function pushSyncSoon(){ clearTimeout(pushSyncTimer); pushSyncTimer = setTimeout(pushSync, 1500); }
async function pushTest(){
  try { await API.rpc('push_test', {p_endpoint:pushSub.endpoint, p_auth:pushSub.keys.auth}); toast(t('nt.pushTestSent')); } catch(e){ toast(t('nt.pushFail')); }
}
// signing out: this phone stops getting the account's reminders and booking news (the server forgets the subscription)
async function pushLeave(){
  const sub = pushSub; pushSub = null; pushSynced = ''; clearTimeout(pushSyncTimer);
  if(!sub) return;
  try { await API.rpc('push_unsubscribe', {p_endpoint:sub.endpoint, p_auth:sub.keys.auth}); } catch(e){ console.warn('push unsubscribe failed', e); }
}
function askNotifyPermission(){ if(!('Notification' in window)) return; Notification.requestPermission().then(() => { pushSetup().then(render); render(); }); }
// the project owner's accounts (config.js adminIds): test buttons only for them
const isAdmin = () => !!M.me && ((window.PAWLY_CONFIG || {}).adminIds || []).includes(M.me.id);

/* ---------- install on the home screen ---------- */
// iPhone: push works only for an installed web app (iOS 16.4+), and Safari may erase data of sites not opened for 7 days.
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
var installEvt = null;   // Android/Chrome: the browser's own install prompt
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if(typeof view !== 'undefined' && (view === 'today' || view === 'notify')) render(); });
window.addEventListener('appinstalled', () => { installEvt = null; });
const canInstall = () => !isInstalled() && (isIOS() || !!installEvt);
const shareIcon = `<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
async function installNow(){ if(!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch(e){} installEvt = null; render(); }
function hideInstall(){ S.settings.installHidden = todayISO(); save(); render(); }
function installCard(closable){
  const ios = isIOS();
  return `<div class="card tone-cream install">${closable ? `<button class="iconbtn sm install-x" onclick="hideInstall()" aria-label="${t('inst.later')}">✕</button>` : ''}
    <h2>${ic('mobile')} ${t('inst.title')}</h2><p class="muted" style="margin:0 0 10px">${t('inst.why')}</p>
    ${ios ? `<ol><li>${t('inst.step1', {icon: shareIcon})}</li><li>${t('inst.step2')}</li><li>${t('inst.step3')}</li></ol>`
          : `<button class="btn primary" onclick="installNow()">${t('inst.btn')}</button>`}</div>`;
}
// on Home: once there is a pet; after «✕» it comes back in 14 days
const showInstallHome = () => canInstall() && S.pets.length && (!S.settings.installHidden || diffDays(S.settings.installHidden, todayISO()) >= 14);

function vNotify(){
  const nt = notifySettings(), supported = 'Notification' in window, perm = supported ? Notification.permission : 'unsupported';
  const sw = (k, sub) => `<label class="switch"><input type="checkbox" ${nt[k] ? 'checked' : ''} onchange="setNotify('${k}', this.checked)"><span class="knob"></span><span class="grow"><b>${t('nt.' + k)}</b><span class="muted sm" style="display:block">${t(sub)}</span></span></label>`;
  return `${backBtn(t('profile.back'), 'profile')}<h1>${t('nt.title')}</h1><p class="sub">${t('nt.sub')}</p>
  <div class="card" style="margin-bottom:16px">${sw('vaccines','nt.vaccinesSub')}${sw('bookings','nt.bookingsSub')}${sw('meds','nt.medsSub')}</div>
  ${canInstall() ? installCard(false) : ''}
  ${isIOS() && !isInstalled() ? '' : `<div class="card ${perm === 'granted' ? '' : 'tone-cream'}"><h2>${t('nt.browser')}</h2>
    <p style="margin:0 0 12px">${t(perm === 'granted' ? 'nt.granted' : perm === 'denied' ? 'nt.denied' : perm === 'unsupported' ? 'nt.unsupported' : 'nt.ask')}</p>
    ${perm === 'default' ? `<button class="btn primary" onclick="askNotifyPermission()">${t('nt.allow')}</button>` : ''}
    ${perm === 'granted' ? `<div class="row wrap"><button class="btn" onclick="showNotification(notifyLines()).then(ok => toast(t(ok ? 'nt.sent' : 'nt.nothing')))">${t('nt.test')}</button>${pushSub && isAdmin() ? `<button class="btn" onclick="pushTest()">${t('nt.pushTest')}</button>` : ''}</div>` : ''}
    <p class="muted sm" style="margin:12px 0 0">${t(S.settings.pushOn && pushSub ? 'nt.pushOn' : 'nt.limits')}</p></div>`}`;
}

/* ---------- help & partnership ---------- */
function vHelp(){
  const phone = (window.PAWLY_CONFIG || {}).partnerPhone || '', digits = phone.replace(/[^\d]/g, '');
  const faq = [1,2,3,4,5].map(i => `<details class="faq"><summary>${t('help.q' + i)}</summary><p>${t('help.a' + i)}</p></details>`).join('');
  const contact = digits ? `<div class="row wrap"><a class="btn primary" href="tel:+${digits}">${ic('phone')} ${t('mk.call')}</a><a class="btn" href="https://wa.me/${digits}" target="_blank" rel="noopener">${ic('chat')} WhatsApp</a></div>`
    : `<p class="muted" style="margin:0">${t('help.noPhone')}</p>`;
  return `${backBtn(t('profile.back'), 'profile')}<h1>${t('help.title')}</h1><p class="sub">${t('help.sub')}</p>
  <div class="card" style="margin-bottom:16px"><h2>${t('help.faq')}</h2>${faq}</div>
  <div class="card tone-lav" style="margin-bottom:16px"><h2>${t('help.partnerTitle')}</h2><p style="margin:0 0 14px">${t('help.partnerText')}</p>${contact}</div>
  <a class="btn" href="privacy.html#${LANG === 'en' ? 'en' : 'ru'}" target="_blank" rel="noopener">${ic('lock')} ${t('legal.link')}</a>`;
}

/* ---------- become a master: application checked by the admin ---------- */
async function openMasterApplication(){
  if(!M.me) return openAuth('signup', () => openMasterApplication());
  let last = null;
  try { last = await API.lastApplication(); } catch(e){ return toast(errText(e)); }
  if(last) showApplicationStatus(last); else applicationForm();
}
function applicationForm(){
  const cats = ['walking','sitting','visits','grooming','training','vet'];
  openForm({ title: t('ap.formTitle'), submitLabel: t('ap.send'), data: {phone: M.me?.phone || '', districts: S.settings.district ? [S.settings.district] : []},
    intro: `<p class="muted" style="margin:-8px 0 16px">${t('ap.intro')}</p>`,
    fields: [{k:'services', l:t('ap.services'), type:'checks', opts:cats, labels:Object.fromEntries(cats.map(c => [c, catLabel(c)]))},
      {k:'districts', l:t('ap.districts'), type:'checks', opts:DISTRICTS},
      {k:'experience', l:t('ap.experience'), type:'textarea', req:1, ph:t('ap.experiencePh')},
      {k:'phone', l:t('mk.phone'), type:'tel', req:1, ac:'tel', ph:'+374 …'}],
    onSubmit: async d => {
      if(!d.services.length){ toast(t('ap.pickService')); return false; }
      if(!d.districts.length){ toast(t('ap.pickDistrict')); return false; }
      try { await API.submitApplication({services:d.services, districts:d.districts, experience:d.experience, phone:d.phone}); }
      catch(e){ toast(errText(e)); return false; }
      toast(t('ap.sent')); setTimeout(() => showApplicationStatus({status:'pending', created_at:new Date().toISOString(), services:d.services}), 0);
      return true;
    }});
}
function showApplicationStatus(a){
  const st = {pending:['hourglass','ap.pending','ap.pendingText'], approved:['check','ap.approved','ap.approvedText'], rejected:['xcircle','ap.rejected','ap.rejectedText']}[a.status] || ['hourglass','ap.pending','ap.pendingText'];
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="apTitle">
    <div class="ap-status"><div class="e">${ic(st[0])}</div><h3 id="apTitle">${t(st[1])}</h3><p>${t(st[2])}</p>
      ${a.created_at ? `<p class="muted sm">${t('ap.sentOn', {date: fmtLong(a.created_at.slice(0,10))})}</p>` : ''}
      ${a.status === 'rejected' && a.admin_note ? `<div class="reply" style="text-align:left"><b>${t('ap.note')}</b><p style="margin:4px 0 0">${esc(a.admin_note)}</p></div>` : ''}</div>
    <div class="row wrap" style="justify-content:center;margin-top:18px">${a.status === 'rejected' ? `<button class="btn primary" onclick="closeModal();applicationForm()">${t('ap.again')}</button>` : ''}<button class="btn" onclick="closeModal()">${t('ap.ok')}</button></div></div>`;
  m.classList.add('open');
}

/* ---------- delete account ---------- */
function deleteAccount(){
  if(!M.me) return;
  openForm({ title: t('acc.delete'), submitLabel: t('acc.deleteBtn'),
    intro: `<div class="card tone-red" style="margin:-6px 0 16px;box-shadow:none"><p style="margin:0">${t('acc.deleteWarn')}</p></div>`,
    fields: [{k:'confirm', l:t('acc.typeWord'), req:1, ph:t('acc.word')}],
    onSubmit: async d => {
      if(d.confirm.trim().toUpperCase() !== t('acc.word').toUpperCase()){ toast(t('acc.typeWordHint')); return false; }
      await pushLeave();
      try { await API.deleteAccount(); } catch(e){ toast(errText(e)); return false; }
      M.me = null; mkReset(); shReset(); if(LIVE) await syncForget(); pushSetup();
      toast(t('acc.deleted')); setTimeout(() => go('profile'), 0); return true;
    }});
}

/* ---------- views: expenses ---------- */
function vExpenses(){
  const list = S.expenses.filter(e => e.date.startsWith(expMonth)).sort(byDateDesc), total = list.reduce((a,e)=>a+(+e.amount||0),0);
  const byCat = EXP.map(k => [t('exp.'+k), list.filter(e=>e.category===k).reduce((a,e)=>a+(+e.amount||0),0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const byPet = [...S.pets.map(p => [p.name, monthSpend(expMonth,p.id)]), [t('exp.sharedRow'), list.filter(e=>!e.petId).reduce((a,e)=>a+(+e.amount||0),0)]].filter(x=>x[1]>0);
  const mx = Math.max(1, ...byCat.map(x=>x[1])), mxp = Math.max(1, ...byPet.map(x=>x[1]));
  const prev = monthSpend(addMonths(expMonth+'-01',-1).slice(0,7));
  const label = cap(new Date(expMonth+'-01T00:00').toLocaleDateString(locale(),{month:'long',year:'numeric'}));
  const bars = (arr,m) => arr.map(([l,v]) => `<div class="hbar"><span>${esc(l)}</span><div class="track"><span style="width:${v/m*100}%"></span></div><span style="text-align:right">${money(v)}</span></div>`).join('');
  return `${backBtn(t('profile.back'),'profile')}<div class="head"><div><h1>${t('exp.title')}</h1><p class="sub">${t('exp.sub')}</p></div><button class="btn primary" onclick="editExpense()">${t('exp.add')}</button></div>
  <div class="row" style="margin-bottom:16px"><button class="btn sm" onclick="shiftMonth(-1)" aria-label="‹">‹</button><b style="min-width:170px;text-align:center">${label}</b><button class="btn sm" onclick="shiftMonth(1)" aria-label="›">›</button></div>
  <div class="grid g4" style="margin-bottom:16px">${stat(money(total),t('exp.total'))}${stat(list.length,t('exp.purchases'))}${stat(prev?`${total>=prev?'+':''}${Math.round((total-prev)/prev*100)}%`:'—',t('exp.vsPrev'))}</div>
  <div class="grid g2" style="margin-bottom:16px"><div class="card"><h2>${t('exp.byCategory')}</h2>${bars(byCat,mx)||`<p class="muted sm">${t('exp.noneMonth')}</p>`}</div><div class="card"><h2>${t('exp.byPet')}</h2>${bars(byPet,mxp)||`<p class="muted sm">${t('exp.noneMonth')}</p>`}</div></div>
  <div class="card"><h2>${t('exp.transactions')}</h2><div class="list">${list.map(e => `<div class="li click" onclick="editExpense('${e.id}')"><div class="ic">${petIcon(e.petId)}</div><div class="grow"><div class="t">${esc(e.note||t('exp.'+e.category))}</div><div class="muted sm">${t('exp.'+e.category)} · ${esc(e.petId?petName(e.petId):t('common.shared'))} · ${fmt(e.date)}</div></div><b>${money(e.amount)}</b></div>`).join('') || `<div class="empty">${t('exp.noneLogged')}</div>`}</div></div>`;
}
function shiftMonth(n){ expMonth = addMonths(expMonth+'-01', n).slice(0,7); render(); }

/* ---------- views: settings ---------- */
function vData(){
  return `${backBtn(t('profile.back'),'profile')}<h1>${t('settings.title')}</h1><p class="sub">${t('settings.sub')}</p>
  <div class="grid g2">
    ${M.me ? `<div class="card"><h2>${t('mk.accountTitle')}</h2><p class="muted" style="margin:0 0 12px">${esc(M.me.email || '')}</p><button class="btn" onclick="openNewPassword()">${icon('key',18)} ${t('mk.changePw')}</button></div>` : ''}
    <div class="card"><h2>${t('settings.prefs')}</h2>
      <label class="fld"><span>${t('settings.language')}</span><select onchange="setLanguage(this.value)">${Object.entries(I18N).map(([k,v])=>`<option value="${k}" ${LANG===k?'selected':''}>${v._name}</option>`).join('')}</select></label>
      <label class="fld"><span>${t('settings.theme')}</span><select onchange="setTheme(this.value)">${['system','light','dark'].map(k=>`<option value="${k}" ${(S.settings.theme||'system')===k?'selected':''}>${t('theme.'+k)}</option>`).join('')}</select></label>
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
  else if(f.type==='photo') return `<div class="fld"><span>${f.l}</span><div class="photo-field"><div class="avatar lg photo-prev" id="photoPrev">${v ? `<img src="${esc(v)}" alt="">` : (f.icon||ic('camera'))}</div>
      <div class="row wrap" style="gap:6px"><button type="button" class="btn sm" onclick="document.getElementById('photoIn').click()" id="photoBtn">${t(v ? 'form.photoChange' : 'form.photoAdd')}</button><button type="button" class="btn sm ghost" id="photoDel" ${v?'':'hidden'}>${t('form.photoRemove')}</button></div>
      <input type="file" id="photoIn" accept="image/*" hidden><input type="hidden" name="${f.k}" value="${esc(v||'')}"></div></div>`;
  else if(f.type==='checks') return `<fieldset class="fld"><legend>${f.l}</legend><div class="checks">${f.opts.map(o => `<label class="chk"><input type="checkbox" name="${f.k}" value="${esc(o)}" ${(v||[]).includes(o)?'checked':''}><span>${esc(f.labels?.[o] ?? o)}</span></label>`).join('')}</div></fieldset>`;
  else if(f.type==='stars') return `<fieldset class="fld"><legend>${f.l}</legend><div class="starpick" data-v="${esc(v||5)}">${[1,2,3,4,5].map(i => `<label><input type="radio" name="${f.k}" value="${i}" ${String(v||5)===String(i)?'checked':''} onchange="this.closest('.starpick').dataset.v=this.value"><span aria-label="${i}">★</span></label>`).join('')}</div></fieldset>`;
  else if(f.type==='textarea') inp = `<textarea name="${f.k}" placeholder="${esc(f.ph||'')}" ${req}>${val}</textarea>`;
  else inp = `<input name="${f.k}" type="${f.type||'text'}" value="${val}" placeholder="${esc(f.ph||'')}" ${f.type==='number'?'step="any" min="0"':''} ${f.minlength?`minlength="${f.minlength}"`:''} ${f.ac?`autocomplete="${f.ac}"`:''} ${req}>`;
  return `<label class="fld" ${f.id?`id="${f.id}"`:''}><span>${f.l}</span>${inp}</label>`;
}
// onSave: sync, closes right away. onSubmit: async (e.g. network); the form stays open unless it resolves truthy.
function openForm({title, fields, data={}, onSave, onSubmit, onDelete, after, submitLabel, intro='', footer=''}){
  const m = document.getElementById('modal');
  const rows = fields.map(f => Array.isArray(f) ? `<div class="two">${f.map(x=>field(x,data[x.k])).join('')}</div>` : field(f,data[f.k])).join('');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="frmTitle"><h3 id="frmTitle">${title}</h3>${intro}<form id="frm">${rows}<div class="row wrap" style="margin-top:18px">${onDelete?`<button type="button" class="btn danger" id="frmDel">${t('common.delete')}</button>`:''}<span class="grow"></span><button type="button" class="btn ghost" onclick="closeModal()">${t('common.cancel')}</button><button class="btn primary">${submitLabel || t('common.save')}</button></div>${footer ? `<div style="text-align:center;margin-top:14px">${footer}</div>` : ''}</form></div>`;
  m.classList.add('open');
  const form = document.getElementById('frm'), flat = fields.flat();
  form.onsubmit = async e => { e.preventDefault(); const fd = new FormData(form), out = {};
    flat.forEach(f => { if(f.type==='checks'){ out[f.k] = fd.getAll(f.k); return; } let v = (fd.get(f.k) ?? '').toString().trim(); if(f.type==='number') v = v==='' ? null : Number(v); out[f.k] = v; });
    if(onSubmit){ const btn = form.querySelector('button.primary'); btn.disabled = true; btn.classList.add('busy');
      let ok = false; try { ok = await onSubmit(out); } finally { btn.disabled = false; btn.classList.remove('busy'); }
      if(ok){ closeModal(); render(); } return; }
    onSave(out); save(); closeModal(); render(); };
  if(onDelete) document.getElementById('frmDel').onclick = () => { if(confirm(t('common.deleteConfirm'))){ onDelete(); save(); closeModal(); render(); } };
  after && after(form);
  setTimeout(() => form.querySelector('input,select,textarea')?.focus(), 30);
}
// Photo picker inside a form: preview, resize before saving, remove.
function wirePhoto(form, placeholder, max = 720){   // max: longest side in px (profile photos in the database: 320)
  const inp = form.querySelector('#photoIn'), hid = form.photo, prev = form.querySelector('#photoPrev'), del = form.querySelector('#photoDel'), btn = form.querySelector('#photoBtn');
  const show = url => { hid.value = url; prev.innerHTML = url ? `<img src="${url}" alt="">` : (typeof placeholder === 'function' ? placeholder() : placeholder); del.hidden = !url; btn.textContent = t(url ? 'form.photoChange' : 'form.photoAdd'); };
  inp.onchange = () => { const f = inp.files[0]; if(f) resizeImage(f, max).then(show).catch(() => toast(t('form.photoError'))); inp.value = ''; };
  del.onclick = () => show('');
}
function closeModal(){ document.getElementById('modal').classList.remove('open'); }
document.addEventListener('keydown', e => { if(e.key==='Escape') closeModal(); });
const petOpts = (shared) => Object.assign(shared ? {'':t('common.sharedAll')} : {}, Object.fromEntries(S.pets.map(p => [p.id, p.name])));
function needPet(){ if(!S.pets.length){ toast(t('common.addPetFirst')); editPet(); return true; } return false; }

function editPet(id, preset){
  const p = id ? pet(id) : null;
  openForm({ title: p ? t('form.petEdit',{name:esc(p.name)}) : t('form.petNew'), data: p || {species:'dog', ...preset},
    fields:[{k:'photo',l:t('form.photo'),type:'photo',icon:speciesIcon(p?.species || preset?.species || 'dog')}, {k:'name',l:t('form.name'),req:1,ph:t('form.namePh')}, [{k:'species',l:t('pet.species'),type:'select',opts:optsOf(SPECIES_KEYS,'species.')},{k:'breed',l:t('pet.breed'),ph:t('form.breedPh')}],
      [{k:'sex',l:t('pet.sex'),type:'select',opts:{'':'—',Female:t('sex.Female'),Male:t('sex.Male')}},{k:'birthday',l:t('pet.birthday'),type:'date'}], {k:'food',l:t('pet.diet'),ph:t('form.dietPh')},
      [{k:'vetName',l:t('pet.vet')},{k:'vetPhone',l:t('pet.vetPhone'),type:'tel'}], [{k:'microchip',l:t('pet.microchip')},{k:'insurance',l:t('pet.insurance')}], {k:'notes',l:t('pet.notes'),type:'textarea',ph:t('form.notesPh')}],
    after: form => { wirePhoto(form, () => speciesIcon(form.species.value));
      form.species.addEventListener('change', () => { if(!form.photo.value) form.querySelector('#photoPrev').innerHTML = speciesIcon(form.species.value); }); },
    onSave: d => {
      const target = p || {id:uid()}, before = target.photo;
      Object.assign(target, d); if(!d.photo) delete target.photo;
      if(!p) S.pets.push(target);
      if(!save()){ if(before) target.photo = before; else delete target.photo; }   // photo too big for storage: keep everything else
      if(!p){ petSel = target.id; petTab = 'overview'; view = 'pets'; toast(t('pet.added',{name:d.name})); }
    } });
}
// Shrink a photo before saving it on the device (longest side ≤ 720 px, JPEG, ~≤ 300 KB).
function resizeImage(file, max = 720){
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth*k); c.height = Math.round(img.naturalHeight*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let q = .82, out = c.toDataURL('image/jpeg', q);
      while(out.length > 400000 && q > .4){ q -= .12; out = c.toDataURL('image/jpeg', q); }
      ok(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(); };
    img.src = url;
  });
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
function pruneDone(){ const cut = addDays(todayISO(), -60); Object.keys(S.done).forEach(k => { if(k.slice(0,10) < cut) delete S.done[k]; }); }

function editHealth(id, preset={}){
  if(needPet()) return;
  const h = id ? S.health.find(x => x.id===id) : null;
  openForm({ title: t(h ? 'form.healthEdit' : 'form.healthNew'), data: h || {kind:'vet', date:todayISO(), ...preset, petId: preset.petId || petSel || S.pets[0].id},
    fields:[[{k:'petId',l:t('form.pet'),type:'select',opts:petOpts(false)},{k:'kind',l:t('form.type'),type:'select',opts:optsOf(Object.keys(HEALTH),'health.')}],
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
function editReminder(id, pid){
  const r = id ? S.reminders.find(x => x.id===id) : null;
  openForm({ title: t(r ? 'form.remEdit' : 'form.remNew'), data: r || {date:todayISO(), repeat:'none', petId: pid || petSel || ''},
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
load(); applyTheme(); navInit(); render(); loadPlaces(); mkInit();
setTimeout(() => { maybeNotify(); checkSoon(); }, 4000);   // daily summary + "in 1 hour" alerts when Pawly opens
// refresh "late" markers and the day rollover every minute
setInterval(() => {
  checkSoon();
  if(document.getElementById('modal').classList.contains('open')) return;
  if(view==='services' && !placeSel){ renderPlaceList(); renderMasterList(); }   // refresh open/closed badges without rebuilding the map or losing search focus
  else render();
}, 60000);

// offline support + "Add to Home Screen" (only works when served over http/https)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // a new version took over (sw.js skipWaiting + clients.claim): offer a reload instead of running old code until the next launch
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if(!hadController || document.querySelector('.update-bar')) return;
    const bar = document.createElement('div'); bar.className = 'update-bar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${t('app.updated')}</span><button onclick="location.reload()">${t('app.reload')}</button>`;
    document.body.appendChild(bar);
  });
}
