/* Pawly: a copy of the pet data in the user's account (pets, health, weight, reminders, expenses, settings).
 * The phone keeps working offline from localStorage as before; when signed in, every change is also sent
 * to Supabase about 2 seconds later (tables in supabase/cloud_data.sql). Photos go to their own table,
 * and only when they change. Between two devices the newer change wins.
 * Demo mode (no Supabase): nothing is sent.
 */
const SYNC_KEY = 'pawly-sync';
// settings that belong to this device, not to the account
const DEVICE_ONLY = ['pushOn', 'installHidden', 'theme', 'bookSeen', 'bookCache', 'notifyLast', 'notified'];
const SY = {timer: 0, busy: false, again: false, pulling: false, lastPull: 0,
  meta: (() => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch(e){ return {}; } })()};
const syncSaveMeta = () => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(SY.meta)); } catch(e){} };
const syncOn = () => LIVE && !!M.me;
const isPhoto = v => /^data:image\//.test(v || '');
const photoSig = v => isPhoto(v) ? v.length + ':' + v.slice(-24) : '';

// what goes to the account: everything except photos (sent separately) and this device's own settings
function syncPayload(){
  const d = JSON.parse(JSON.stringify(S));
  d.pets = (d.pets || []).map(p => (isPhoto(p.photo) ? {...p, photo: 'cloud'} : p));
  if(d.settings){
    DEVICE_ONLY.forEach(k => delete d.settings[k]);
    if(isPhoto(d.settings.ownerPhoto)) d.settings.ownerPhoto = 'cloud';
  }
  return d;
}
const hasPetData = d => !!(d && Array.isArray(d.pets) && d.pets.length);

// called by save(): remember that something changed and send it soon
function syncDirty(){
  if(SY.applying) return;
  SY.meta.dirty = true; SY.meta.editedAt = new Date().toISOString(); syncSaveMeta();
  if(!syncOn()) return;
  clearTimeout(SY.timer); SY.timer = setTimeout(syncPush, 2000);
}

async function syncPush(force){
  await photosReady;   // never send a pet whose photo is still loading from IndexedDB
  if(!syncOn() || (!SY.meta.dirty && !force)) return;
  if(SY.busy){ SY.again = true; return; }
  SY.busy = true;
  try {
    const base = SY.meta.uid === M.me.id ? (SY.meta.rev || 0) : 0;
    let r = await API.saveData(syncPayload(), base);
    if(r.conflict){
      const remote = r.remote;
      // the account changed on another device: the newer side wins
      if(remote && !force && remote.updated_at > (SY.meta.editedAt || '')){ await syncApply(remote); return; }
      r = await API.saveData(syncPayload(), remote?.rev || 0);
      if(r.conflict) throw new Error('conflict');
    }
    SY.meta = {...SY.meta, uid: M.me.id, rev: r.rev, dirty: false, at: r.updated_at}; syncSaveMeta();
    await syncPhotos();
  } catch(e){ console.warn('sync failed', e); }
  finally {
    SY.busy = false;
    if(SY.again){ SY.again = false; syncPush(); }
  }
}

// send only photos that changed; forget photos of deleted pets
async function syncPhotos(){
  const sent = SY.meta.photos || {}, now = {};
  const items = (S.pets || []).map(p => [p.id, p.photo]);
  if(S.settings?.ownerPhoto) items.push(['_owner', S.settings.ownerPhoto]);
  for(const [key, ph] of items){
    if(!isPhoto(ph)){ if(ph === 'cloud' && sent[key]) now[key] = sent[key]; continue; }
    const sig = photoSig(ph);
    if(sent[key] !== sig){ try { await API.savePhoto(key, ph); } catch(e){ console.warn('photo sync failed', e); continue; } }
    now[key] = sig;
  }
  if(Object.keys(sent).some(k => !(k in now))) { try { await API.deletePhotosExcept(Object.keys(now)); } catch(e){} }
  SY.meta.photos = now; syncSaveMeta();
}

// take the account's copy onto this phone (keeping this device's own settings)
async function syncApply(remote){
  const mine = Object.fromEntries(DEVICE_ONLY.filter(k => S.settings && k in S.settings).map(k => [k, S.settings[k]]));
  const d = remote.data || {};
  const next = Object.assign({settings: {}, pets: [], tasks: [], done: {}, health: [], reminders: [], expenses: [], closed: {}}, d);
  next.settings = {...next.settings, ...mine};
  let photos = [];
  try { photos = await API.loadPhotos(); } catch(e){ console.warn('photos not loaded', e); }
  const ph = Object.fromEntries(photos.map(x => [x.pet_id, x.photo]));
  next.pets = next.pets.map(p => (p.photo === 'cloud' ? (ph[p.id] ? {...p, photo: ph[p.id]} : (({photo, ...rest}) => rest)(p)) : p));
  if(next.settings.ownerPhoto === 'cloud'){ if(ph._owner) next.settings.ownerPhoto = ph._owner; else delete next.settings.ownerPhoto; }
  S = next;
  if(S.settings.lang && S.settings.lang !== LANG) setLang(S.settings.lang);
  SY.applying = true; try { save(); } finally { SY.applying = false; }
  SY.meta = {uid: M.me.id, rev: remote.rev, dirty: false, at: remote.updated_at, editedAt: remote.updated_at,
             photos: Object.fromEntries(photos.map(x => [x.pet_id, photoSig(x.photo)]))};
  syncSaveMeta();
  render();
}

// before signing out: send what is not in the account yet; false if it could not be sent (e.g. no internet)
async function syncFlush(){
  clearTimeout(SY.timer);
  for(let i = 0; i < 50 && (SY.busy || SY.pulling); i++) await new Promise(r => setTimeout(r, 100));
  if(SY.meta.dirty) await syncPush();
  return !SY.meta.dirty;
}

// leaving an account: this phone forgets its data (it stays in the account). Kept: language, theme, push and install choices.
async function syncForget(){
  clearTimeout(SY.timer);
  const keep = Object.fromEntries(['lang', 'theme', 'pushOn', 'installHidden'].filter(k => S.settings && k in S.settings).map(k => [k, S.settings[k]]));
  await photosClear();
  S = freshState(keep);
  SY.meta = {}; syncSaveMeta();
  SY.applying = true; try { save(); } finally { SY.applying = false; }
  if(typeof CART !== 'undefined'){ CART = []; saveCart(); }
  render();
}

// after sign-in and when the app opens / comes back: get the account's copy and decide what to keep
async function syncPull(){
  await photosReady;
  if(!syncOn() || SY.pulling) return;
  SY.pulling = true; SY.lastPull = Date.now();
  try {
    const remote = await API.loadData();
    const sameUser = SY.meta.uid === M.me.id;
    // the phone still holds another account's data (e.g. the session ended without «Выйти»): never mix it in
    if(!sameUser && SY.meta.uid){ await syncForget(); if(remote) await syncApply(remote); return; }
    if(!remote){ if(hasPetData(S) || sameUser) await syncPush(true); return; }
    if(!sameUser){
      // first time this account is used on this phone
      if(!hasPetData(S)) return syncApply(remote);
      if(!hasPetData(remote.data)){ await syncPush(true); return; }
      const names = remote.data.pets.map(p => p.name).filter(Boolean).slice(0, 4).join(', ');
      if(await ask({text:t('sync.choose', {names}), ok:t('sync.useAccount'), cancel:t('sync.usePhone'), dismiss:false})) return syncApply(remote);
      SY.meta.uid = M.me.id; SY.meta.rev = remote.rev; syncSaveMeta();
      await syncPush(true); return;
    }
    if(remote.rev === SY.meta.rev){ if(SY.meta.dirty) await syncPush(); return; }
    // the account is newer than this phone's last sync
    if(SY.meta.dirty && (SY.meta.editedAt || '') > remote.updated_at){ SY.meta.rev = remote.rev; syncSaveMeta(); await syncPush(true); }
    else await syncApply(remote);
  } catch(e){ console.warn('sync pull failed', e); }
  finally { SY.pulling = false; }
}

// coming back to the app: look for changes from another device (at most once a minute); leaving: send now
document.addEventListener('visibilitychange', () => {
  if(document.visibilityState === 'visible'){ if(Date.now() - SY.lastPull > 60000) syncPull(); }
  else if(SY.meta.dirty && syncOn()){ clearTimeout(SY.timer); syncPush(); }
});
