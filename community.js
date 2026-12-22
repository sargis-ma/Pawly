/* Pawly — community of pet owners (tab «Лента»): posts with a photo, comments, likes, lost pets.
 * Same calls in both modes: commCall(name, args) → database functions (supabase/community.sql),
 * or CommLocal below in demo mode. The server never sends who the author is, only «Анна П.»,
 * so reporting and blocking work by the post or comment, not by a person's id.
 * Loaded before app.js; uses its helpers only at call time. */
const COMM_TOPICS = {moment:'camera', question:'help', advice:'sparkle', lost:'search'};   // icon names (ICONS)
const COMM_REASONS = ['spam', 'rude', 'cruelty', 'scam', 'other'];
const COMM_PAGE = 15, COMM_PHOTO_MAX = 250000;
const CM = {who: null, topic: 'all', items: null, end: false, more: false, err: '', seq: 0, me: null, photos: {}, post: {}, comments: {}, draft: {}, postDraft: null, sending: false};
let postSel = null;

/* ---------------- demo backend (this device only) ---------------- */
const COMM_KEY = 'pawly-community-v1';
const CommLocal = {
  db(){
    if(this._db) return this._db;
    try { this._db = JSON.parse(localStorage.getItem(COMM_KEY)); } catch(e){}
    if(!this._db?.posts){ this._db = this.sample(); this.save(); }
    return this._db;
  },
  save(){ try { localStorage.setItem(COMM_KEY, JSON.stringify(this._db)); return true; } catch(e){ toast(t('common.storageFull')); return false; } },
  sample(){
    const ago = h => new Date(Date.now() - h * 36e5).toISOString();
    const p = (id, h, author, topic, text, pet_name, pet_species, x = {}) => ({id, author_id:'demo-' + author, author, author_role:'owner', topic, body:text, pet_name, pet_species, district:'', solved:false, hidden:false, photo:'', created_at:ago(h), likes:[], ...x});
    const c = (id, post_id, h, author, body, author_role = 'owner') => ({id, post_id, author_id:'demo-' + author, author, author_role, body, hidden:false, created_at:ago(h)});
    return {members:{}, blocks:[], reports:[],
      posts: [
        p('demo-p1', 2, 'Елена С.', 'lost', 'Вчера вечером у Каскада убежал рыжий кот, без ошейника, откликается на Персика. Очень пугливый, руками не ловите. Если увидите, напишите здесь.', 'Персик', 'cat', {district:'Кентрон', likes:['a','b','c','d']}),
        p('demo-p2', 5, 'Тигран А.', 'question', 'Щенку 4 месяца, грызёт всё подряд, особенно ночью. Что помогло вашим?', 'Рекс', 'dog', {likes:['a','b']}),
        p('demo-p3', 26, 'Анна М.', 'moment', 'Первый снег! Полчаса уговаривали выйти, теперь не можем загнать домой.', 'Барни', 'dog', {likes:['a','b','c','d','e','f','g']}),
        p('demo-p4', 50, 'Мари Б.', 'advice', 'Чтобы кошка не боялась переноски, оставьте её открытой в комнате на неделю и кладите внутрь лакомства. К врачу поехали без криков.', 'Мила', 'cat', {likes:['a','b','c']})],
      comments: [
        c('demo-c1', 'demo-p1', 1, 'Ваче О.', 'Видел похожего утром возле парковки за Каскадом.'),
        c('demo-c2', 'demo-p2', 4, 'Анна М.', 'Замороженная морковка и больше прогулок перед сном.'),
        c('demo-c3', 'demo-p2', 3, 'Арам К.', 'Это смена зубов, к 6–7 месяцам пройдёт. Дайте охлаждённые игрушки и уберите провода.', 'specialist'),
        c('demo-c4', 'demo-p3', 20, 'Елена С.', 'Какой счастливый!')]};
  },
  uid(){ return LocalAPI.me()?.id || null; },
  need(){ const id = this.uid(); if(!id) throw new Error('auth required'); return id; },
  writer(){ const id = this.need(); if(!this.db().members[id]?.rules) throw new Error('rules required'); return id; },
  sees(x){ return x.author_id === this.uid() || (!x.hidden && !this.db().blocks.some(b => b.user_id === this.uid() && b.blocked_id === x.author_id)); },
  find(a){ const d = this.db(), x = a.p_comment ? d.comments.find(c => c.id === a.p_comment) : d.posts.find(p => p.id === a.p_post); if(!x || !this.sees(x)) throw new Error('post gone'); return x; },
  outPost(p){ const {author_id, photo, likes, ...r} = p, me = this.uid();
    return {...r, has_photo:!!photo, mine:author_id === me, likes:likes.length, liked:likes.includes(me), comments:this.db().comments.filter(c => c.post_id === p.id && this.sees(c)).length}; },
  community_feed({p_topic = 'all', p_before = null, p_id = null}){
    return this.db().posts.filter(p => this.sees(p) && (p_id ? p.id === p_id : (!p_before || p.created_at < p_before) && (p_topic === 'all' || p.topic === p_topic || (p_topic === 'mine' && p.author_id === this.uid()))))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, COMM_PAGE).map(p => this.outPost(p));
  },
  community_photos_of({p_ids}){ return this.db().posts.filter(p => p_ids.includes(p.id) && p.photo && this.sees(p)).map(p => ({post_id:p.id, photo:p.photo})); },
  community_comments_of({p_post}){ const d = this.db(), post = d.posts.find(p => p.id === p_post);
    return d.comments.filter(c => c.post_id === p_post && this.sees(c)).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(({author_id, ...c}) => ({...c, mine:author_id === this.uid(), by_author:author_id === post?.author_id})); },
  community_me(){ const d = this.db(), id = this.uid(), m = d.members[id] || {}; return {rules:!!m.rules, banned:false, notify:m.notify !== false, blocked:d.blocks.filter(b => b.user_id === id).map(b => ({id:b.id, name:b.name}))}; },
  community_accept_rules(){ const id = this.need(); (this.db().members[id] ||= {}).rules = true; this.save(); },
  community_set_notify({p_on}){ const id = this.need(); (this.db().members[id] ||= {}).notify = p_on; this.save(); },
  community_add_post(a){
    const author_id = this.writer(), d = this.db(); if(!a.p_text.trim() && !a.p_photo) throw new Error('empty post');
    const p = {id:newId(), author_id, author:shortName(LocalAPI.me().name), author_role:'owner', topic:a.p_topic, body:a.p_text.trim(), pet_name:a.p_pet_name, pet_species:a.p_pet_species, district:a.p_district, solved:false, hidden:false, photo:a.p_photo || '', created_at:nowISO(), likes:[]};
    d.posts.push(p); if(!this.save()){ d.posts.pop(); throw new Error('storage'); } return p.id;
  },
  community_add_comment({p_post, p_text}){ const author_id = this.writer(); this.find({p_post}); const c = {id:newId(), post_id:p_post, author_id, author:shortName(LocalAPI.me().name), author_role:'owner', body:p_text.trim(), hidden:false, created_at:nowISO()}; this.db().comments.push(c); this.save(); return c.id; },
  community_like({p_post, p_on}){ const id = this.need(), p = this.find({p_post}); p.likes = p.likes.filter(x => x !== id); if(p_on) p.likes.push(id); this.save(); },
  community_solve({p_post, p_on}){ const p = this.find({p_post}); if(p.author_id !== this.need()) throw new Error('not allowed'); p.solved = p_on; this.save(); },
  community_delete(a){ const d = this.db(), x = this.find(a); if(x.author_id !== this.need()) throw new Error('not allowed');
    if(a.p_comment) d.comments = d.comments.filter(c => c !== x); else { d.posts = d.posts.filter(p => p !== x); d.comments = d.comments.filter(c => c.post_id !== x.id); } this.save(); },
  community_report(a){ const reporter_id = this.need(); this.find(a); this.db().reports.push({...a, reporter_id}); this.save(); },
  community_block(a){ const user_id = this.need(), x = this.find(a); this.db().blocks.push({id:newId(), user_id, blocked_id:x.author_id, name:x.author}); this.save(); },
  community_unblock({p_id}){ const d = this.db(); d.blocks = d.blocks.filter(b => b.id !== p_id); this.save(); }
};
const commCall = async (name, args = {}) => LIVE ? API.rpc(name, args) : CommLocal[name](args);

/* ---------------- errors ---------------- */
const commMissing = e => /Could not find the function|PGRST202/.test(`${e?.message || ''} ${e?.code || ''}`);   // supabase/community.sql has not been run yet
function commErr(e){
  const m = String(e?.message || '');
  return t(/rude text/.test(m) ? 'cm.errRude' : /too many/.test(m) ? 'cm.errMany' : /banned/.test(m) ? 'cm.errBanned' : /post gone|foreign key/.test(m) ? 'cm.errGone'
    : /empty post/.test(m) ? 'cm.errEmpty' : /bad photo/.test(m) ? 'form.photoError' : /auth required|permission denied/.test(m) ? 'mk.errAuth' : 'cm.errNet');
}

/* ---------------- loading ---------------- */
// who is looking decides what is shown (my likes, my posts, blocked people): another account starts clean
function commWho(){
  const id = M.me?.id || '';
  if(CM.who !== id){
    if(CM.who) Object.assign(CM, {draft: {}, postDraft: null});
    Object.assign(CM, {who: id, items: null, end: false, more: false, err: '', me: null, photos: {}, post: {}, comments: {}, topic: CM.topic === 'mine' && !id ? 'all' : CM.topic}); CM.seq++;
  }
}
const commShown = () => view === 'feed' || view === 'post';
async function commLoad(){   // first page; what is on screen stays until the new list arrives
  commWho();
  const seq = ++CM.seq; CM.more = false;
  try {
    const list = await commCall('community_feed', {p_topic: CM.topic});
    if(seq !== CM.seq) return;
    Object.assign(CM, {items: list || [], end: (list || []).length < COMM_PAGE, err: ''});
  } catch(e){ if(seq !== CM.seq) return; console.warn('community feed', e); CM.err = commMissing(e) ? 'soon' : commErr(e); }
  if(view === 'feed') render();
}
async function commMore(){
  if(CM.more || CM.end || !CM.items?.length) return;
  const seq = CM.seq; CM.more = true; render();
  try {
    const list = await commCall('community_feed', {p_topic: CM.topic, p_before: CM.items[CM.items.length - 1].created_at});
    if(seq !== CM.seq) return;
    const have = new Set(CM.items.map(p => p.id));
    CM.items.push(...list.filter(p => !have.has(p.id))); CM.end = list.length < COMM_PAGE;
  } catch(e){ if(seq === CM.seq) toast(commErr(e)); }
  if(seq === CM.seq){ CM.more = false; if(view === 'feed') render(); }
}
async function commLoadPost(id){
  commWho(); const who = CM.who;
  try {
    const [p, c] = await Promise.all([commCall('community_feed', {p_id: id}), commCall('community_comments_of', {p_post: id})]);
    if(who !== CM.who) return;
    CM.post[id] = p?.[0] || {missing: true}; CM.comments[id] = c || [];
    const i = (CM.items || []).findIndex(x => x.id === id);
    if(i >= 0){ if(p?.[0]) CM.items[i] = p[0]; else CM.items.splice(i, 1); }
  } catch(e){ if(who !== CM.who) return; console.warn('community post', e); CM.comments[id] ||= {error: commMissing(e) ? t('cm.soon') : commErr(e)}; }
  if(view === 'post' && postSel === id) render();
}
// called by go(): opening the tab or a post refreshes it (going back keeps the list and its place)
function commOpen(v, p){
  if(LIVE && M.me === undefined) return;   // the session is still loading: vFeed / vPost load once it is known
  if(v === 'feed') commLoad(); else if(p) commLoadPost(p);
}
const commFind = id => CM.items?.find(p => p.id === id) || (CM.post[id]?.id ? CM.post[id] : null);
const commEach = (id, fn) => [CM.items?.find(p => p.id === id), CM.post[id]].forEach(p => p?.id && fn(p));
async function commMe(){ return CM.me ||= await commCall('community_me'); }

/* photos come separately, when a card is about to appear on screen */
let commIO = null, commQueue = new Set(), commTimer = 0;
function commAfterRender(){
  commIO?.disconnect();
  if(!commShown()) return;
  commIO = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ commIO.unobserve(e.target); commQueue.add(e.target.dataset.cph); clearTimeout(commTimer); commTimer = setTimeout(commPhotos, 60); } }), {rootMargin: '500px 0px'});
  document.querySelectorAll('[data-cph]:empty').forEach(el => commIO.observe(el));
  const inp = document.getElementById('cmIn');
  if(inp){ commGrow(inp); if(CM.caret != null){ inp.focus({preventScroll: true}); inp.setSelectionRange(CM.caret, CM.caret); } }
  CM.caret = null;
}
async function commPhotos(){
  const ids = [...commQueue].filter(id => !CM.photos[id]).slice(0, COMM_PAGE); ids.forEach(id => commQueue.delete(id));
  if(!ids.length) return;
  const who = CM.who;
  try { const rows = await commCall('community_photos_of', {p_ids: ids}); if(who !== CM.who) return; rows.forEach(r => { if(isImg(r.photo)) CM.photos[r.post_id] = r.photo; }); }
  catch(e){ console.warn('community photos', e); }
  document.querySelectorAll('[data-cph]:empty').forEach(el => { const src = CM.photos[el.dataset.cph]; if(src){ const im = new Image(); im.alt = el.dataset.alt || ''; im.src = src; el.appendChild(im); } });
  if(commQueue.size) commPhotos();
}

/* ---------------- views ---------------- */
function commAgo(s){
  const d = new Date(s), min = Math.floor((Date.now() - d) / 60000);
  if(min < 1) return t('cm.now'); if(min < 60) return t('cm.minAgo', {n: min}); if(min < 1440) return t('cm.hAgo', {n: Math.floor(min / 60)});
  const days = diffDays(iso(d), todayISO()); if(days < 7) return t('cm.dAgo', {n: Math.max(1, days)});
  return d.getFullYear() === new Date().getFullYear() ? fmt(iso(d)) : fmtLong(iso(d));
}
const commAvatar = (name, species) => species ? `<div class="avatar">${speciesIcon(species)}</div>` : `<div class="avatar initial">${esc((name || '?')[0].toUpperCase())}</div>`;
const commWhoLine = x => `<b>${esc(x.author || t('cm.noName'))}</b>${x.author_role === 'specialist' || x.author_role === 'company' ? ` <span class="verified">${icon(x.author_role === 'company' ? 'building' : 'briefcase', 13)} ${t('cm.role.' + x.author_role)}</span>` : ''}`;
function commPills(p){
  const out = [];
  if(p.topic === 'lost') out.push(p.solved ? `<span class="pill ok">${t('cm.home')}</span>` : `<span class="pill bad">${t('cm.lostPill')}</span>`);
  else if(p.topic === 'question' && p.solved) out.push(`<span class="pill ok">${t('cm.answered')}</span>`);
  if(p.hidden) out.push(`<span class="pill warn">${t('cm.hidden')}</span>`);
  return out.join('');
}
function commCard(p, full){
  const open = full ? '' : ` role="button" tabindex="0" onclick="go('post','${p.id}')"`, pills = commPills(p);
  const meta = [commAgo(p.created_at), t('cm.t.' + p.topic), p.district && esc(distName(p.district))].filter(Boolean).join(' · ');
  return `<article class="card cp" data-post="${p.id}">
    <div class="cp-h">${commAvatar(p.author, p.pet_species)}<div class="grow"><div class="cp-who">${commWhoLine(p)}${p.pet_name ? ` <span class="muted">${t('cm.withPet', {name: esc(p.pet_name)})}</span>` : ''}</div><div class="muted sm">${meta}</div></div>
      <button class="iconbtn sm cp-dots" onclick="commMenu('${p.id}')" aria-label="${t('cm.menu')}" aria-haspopup="dialog">${icon('dots', 20)}</button></div>
    ${pills ? `<div class="row wrap cp-pills">${pills}</div>` : ''}
    <div class="cp-body"${open}>${p.body ? `<p class="cp-text ${full ? '' : 'clip'}">${esc(p.body)}</p>` : ''}
    ${p.has_photo ? `<div class="cp-photo ${full ? 'full' : ''}" data-cph="${p.id}" data-alt="${esc(p.pet_name || t('cm.photoAlt'))}">${CM.photos[p.id] ? `<img src="${CM.photos[p.id]}" alt="${esc(p.pet_name || t('cm.photoAlt'))}">` : ''}</div>` : ''}</div>
    <div class="cp-acts">
      <button class="cp-act ${p.liked ? 'on' : ''}" data-like="${p.id}" onclick="commLike('${p.id}')" aria-pressed="${!!p.liked}" aria-label="${t('cm.like')}: ${p.likes}">${icon('heart', 20)}<span>${p.likes || ''}</span></button>
      <button class="cp-act" onclick="${full ? 'commReply()' : `go('post','${p.id}')`}" aria-label="${t('cm.comments')}: ${p.comments}">${icon('chat', 20)}<span>${p.comments || ''}</span></button>
      <span class="grow"></span>
      <button class="cp-act" onclick="commShare('${p.id}')" aria-label="${t('cm.share')}">${icon('share', 20)}<span>${p.topic === 'lost' && !p.solved ? t('cm.share') : ''}</span></button></div>
  </article>`;
}
const commSkeleton = () => [1, 2].map(() => `<div class="card cp cp-skel" aria-hidden="true"><div class="cp-h"><i class="sk sk-ava"></i><div class="grow"><i class="sk" style="width:45%"></i><i class="sk" style="width:30%"></i></div></div><i class="sk"></i><i class="sk" style="width:80%"></i></div>`).join('') + `<span class="sr-only" role="status">${t('mk.loading')}</span>`;
function vFeed(){
  const wait = LIVE && M.me === undefined;
  if(!wait){ const was = CM.who; commWho(); if((CM.items == null && !CM.err) && (was !== CM.who || !CM.asked)){ CM.asked = true; commLoad(); } }
  const chipT = (k, ic_, label) => `<button class="chip cat ${CM.topic === k ? 'on' : ''}" onclick="commTopic('${k}')" aria-pressed="${CM.topic === k}"><span class="ci">${ic_}</span>${label}</button>`;
  const list = CM.items;
  let body;
  if(list) body = list.map(p => commCard(p)).join('') + (list.length ? (CM.end ? '' : `<button class="btn full" onclick="commMore()" ${CM.more ? 'disabled' : ''}>${t(CM.more ? 'mk.loading' : 'cm.more')}</button>`)
    : `<div class="card empty"><div class="e">${ic(COMM_TOPICS[CM.topic] || 'users')}</div><p>${t(CM.topic === 'mine' ? 'cm.emptyMine' : CM.topic === 'lost' ? 'cm.emptyLost' : 'cm.empty')}</p><button class="btn primary" onclick="commWrite()">${t(CM.topic === 'lost' ? 'cm.writeLost' : 'cm.writeFirst')}</button></div>`);
  else if(CM.err === 'soon') body = `<div class="card empty"><div class="e">${ic('users')}</div><p>${t('cm.soon')}</p></div>`;
  else if(CM.err) body = `<div class="card empty"><div class="e">${ic('cloud')}</div><p>${esc(CM.err)}</p><button class="btn" onclick="CM.err='';render();commLoad()">${t('common.tryAgain')}</button></div>`;
  else body = commSkeleton();
  return `<div class="comm"><div class="head cm-head"><div class="grow"><h1>${t('cm.title')}</h1><p class="sub">${t('cm.sub')}</p></div>
    <button class="iconbtn" onclick="commSettings()" aria-label="${t('cm.settings')}" aria-haspopup="dialog">${icon('sliders')}</button></div>
  <button class="cm-new" onclick="commWrite()">${icon('pencil', 20)}<span class="grow">${t('cm.newPh')}</span>${icon('camera', 22)}</button>
  <div class="chips cats">${chipT('all', ic('paw'), t('cm.all'))}${Object.entries(COMM_TOPICS).map(([k, i]) => chipT(k, ic(i), t('cm.ts.' + k))).join('')}${M.me ? chipT('mine', ic('person'), t('cm.mine')) : ''}</div>
  <div class="cp-list">${body}</div></div>`;
}
function commTopic(k){ if(CM.topic === k) return; CM.topic = k; CM.items = null; CM.err = ''; render(); commLoad(); }

function vPost(){
  const id = postSel, back = `<button class="backlink" onclick="navBack()"><span class="iconbtn sm">${icon('chevL', 20)}</span>${t('cm.title')}</button>`;
  if(LIVE && M.me === undefined) return `<div class="comm">${back}${commSkeleton()}</div>`;
  const was = CM.who; commWho();
  const p = CM.post[id]?.missing ? null : commFind(id), cs = CM.comments[id];
  if(!cs && (was !== CM.who || CM.askedPost !== id)){ CM.askedPost = id; commLoadPost(id); }
  if(CM.post[id]?.missing) return `<div class="comm">${back}<div class="card empty"><div class="e">${ic('search')}</div><p>${t('cm.errGone')}</p><button class="btn primary" onclick="go('feed')">${t('cm.toFeed')}</button></div></div>`;
  if(!p) return `<div class="comm">${back}${cs?.error ? `<div class="card empty"><div class="e">${ic('cloud')}</div><p>${esc(cs.error)}</p><button class="btn" onclick="delete CM.comments['${id}'];render();commLoadPost('${id}')">${t('common.tryAgain')}</button></div>` : commSkeleton()}</div>`;
  const inp = document.getElementById('cmIn'); CM.caret = inp && document.activeElement === inp ? inp.selectionStart : null;   // a re-render must not interrupt typing
  const row = c => `<div class="li cc" data-comment="${c.id}">${commAvatar(c.author)}<div class="grow"><div class="cp-who">${commWhoLine(c)}${c.by_author ? ` <span class="muted sm">· ${t('cm.author')}</span>` : ''}</div>
      <p class="cc-text">${esc(c.body)}</p><div class="muted sm">${commAgo(c.created_at)}${c.hidden ? ` · ${t('cm.hidden')}` : ''}</div></div>
      <button class="iconbtn sm cp-dots" onclick="commMenu('${id}','${c.id}')" aria-label="${t('cm.menuComment')}" aria-haspopup="dialog">${icon('dots', 18)}</button></div>`;
  const list = !cs ? `<p class="muted">${t('mk.loading')}</p>` : cs.error ? `<p class="muted">${esc(cs.error)}</p>` : cs.length ? `<div class="list">${cs.map(row).join('')}</div>` : `<p class="muted cc-none">${t('cm.noComments')}</p>`;
  const form = p.hidden ? '' : M.me ? `<form class="cc-form" onsubmit="event.preventDefault();commSend('${id}')"><label class="sr-only" for="cmIn">${t('cm.commentLabel')}</label>
      <textarea id="cmIn" rows="1" maxlength="1000" placeholder="${esc(t('cm.commentPh'))}" oninput="CM.draft['${id}']=this.value;commGrow(this)">${esc(CM.draft[id] || '')}</textarea>
      <button class="btn primary" ${CM.sending ? 'disabled' : ''}>${t('cm.send')}</button></form>`
    : `<button class="btn primary full" onclick="openAuth('signup', () => go('post','${id}'))">${t('cm.signToComment')}</button>`;
  return `<div class="comm">${back}${commCard(p, true)}<div class="card cc-card"><h2>${t('cm.comments')}</h2>${list}${form}</div></div>`;
}
function commGrow(el){ el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; }
function commReply(){ const i = document.getElementById('cmIn'); if(i){ i.focus(); i.scrollIntoView({block: 'center'}); } else if(!M.me) openAuth('signup', () => render()); }

/* ---------------- actions ---------------- */
// signed in + rules accepted, then fn()
async function commReady(fn){
  if(!M.me) return openAuth('signup', () => commReady(fn));
  let me; try { me = await commMe(); } catch(e){ return toast(commMissing(e) ? t('cm.soon') : commErr(e)); }
  if(me.banned) return toast(t('cm.errBanned'));
  if(me.rules) return fn();
  const m = document.getElementById('modal');
  window._commNext = async btn => { btn.disabled = true;
    try { await commCall('community_accept_rules'); me.rules = true; closeModal(); fn(); } catch(e){ toast(commErr(e)); btn.disabled = false; } };
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cmRules"><h3 id="cmRules">${t('cm.rulesTitle')}</h3>${commRules()}
    <button class="btn primary full" onclick="_commNext(this)">${t('cm.rulesOk')}</button></div>`;
  m.classList.add('open');
}
const commRules = () => `<ul class="cm-rules">${[1, 2, 3, 4, 5].map(i => `<li>${t('cm.rule' + i)}</li>`).join('')}</ul>`;
function commWrite(topic){ commReady(() => commForm(topic || (COMM_TOPICS[CM.topic] ? CM.topic : 'moment'))); }
function commForm(topic){
  const d = CM.postDraft || {topic, text: '', photo: '', pet: S.pets[S.pets.length > 1 ? Math.min(todayIdx, S.pets.length - 1) : 0]?.id || '', district: S.settings.district || ''};
  if(!CM.postDraft?.text && !CM.postDraft?.photo) d.topic = topic;
  if(d.pet && !pet(d.pet)) d.pet = '';
  let done = false;   // published: a late «change» while the form closes must not bring the draft back
  openForm({title: t('cm.newTitle'), submitLabel: t('cm.publish'), data: d,
    fields: [{k: 'topic', l: t('cm.topic'), type: 'radios', opts: Object.fromEntries(Object.keys(COMM_TOPICS).map(k => [k, t('cm.ts.' + k)]))},
      {k: 'text', l: t('cm.text'), type: 'textarea', max: 2000}, {k: 'photo', l: t('cm.photo'), type: 'photo', icon: ic('image')},
      ...(S.pets.length ? [{k: 'pet', l: t('cm.pet'), type: 'select', opts: {'': t('cm.noPet'), ...Object.fromEntries(S.pets.map(p => [p.id, p.name]))}}] : []),
      {k: 'district', l: t('cm.where'), type: 'select', id: 'cmDist', opts: {'': '—', ...distLabels()}}],
    footer: `<p class="muted sm" style="margin:0">${t('cm.public')}</p>`,
    after: form => {
      wirePhoto(form, ic('image'), 1000);
      const sync = () => { const lost = form.topic.value === 'lost'; form.text.placeholder = t('cm.ph.' + form.topic.value); document.getElementById('cmDist').hidden = !lost; };
      const keep = () => { if(!done) CM.postDraft = {topic: form.topic.value, text: form.text.value, photo: form.photo.value, pet: form.pet?.value || '', district: form.district.value}; };   // closing by accident loses nothing
      form.addEventListener('input', keep); form.addEventListener('change', () => { sync(); keep(); }); sync();
      new MutationObserver(keep).observe(form.querySelector('#photoPrev'), {childList: true});
    },
    onSubmit: async f => {
      if(!f.text && !f.photo){ toast(t('cm.errEmpty')); return false; }
      const p = pet(f.pet);
      try {
        const photo = f.photo ? await commFit(f.photo) : null;
        await commCall('community_add_post', {p_topic: f.topic, p_text: f.text, p_pet_name: p?.name || '', p_pet_species: p?.species || '', p_district: f.topic === 'lost' ? f.district : '', p_photo: photo});
      } catch(e){ console.warn('community post', e); toast(commErr(e)); return false; }
      done = true; CM.postDraft = null; CM.topic = 'all'; CM.items = null; toast(t('cm.published'));
      setTimeout(() => go('feed'), 0); return true;
    }});
}
// the database takes photos up to ~190 KB: squeeze a big one a little more
async function commFit(src){
  if(src.length <= COMM_PHOTO_MAX) return src;
  const img = new Image(); await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('bad photo')); img.src = src; });
  for(const [side, q] of [[1000, .7], [900, .6], [800, .55], [640, .5]]){
    const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', q); if(out.length <= COMM_PHOTO_MAX) return out;
  }
  throw new Error('bad photo');
}
async function commLike(id){
  if(!M.me) return openAuth('signup', () => render());
  const p = commFind(id); if(!p) return;
  const on = !p.liked, set = v => { commEach(id, x => { if(x.liked !== v){ x.liked = v; x.likes = Math.max(0, x.likes + (v ? 1 : -1)); } });
    document.querySelectorAll(`[data-like="${id}"]`).forEach(b => { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', `${t('cm.like')}: ${p.likes}`); b.querySelector('span').textContent = p.likes || ''; }); };
  set(on);
  try { await commCall('community_like', {p_post: id, p_on: on}); } catch(e){ set(!on); toast(commErr(e)); }
}
function commSend(id){
  const text = (CM.draft[id] || '').trim(); if(!text || CM.sending) return document.getElementById('cmIn')?.focus();
  commReady(async () => {
    CM.sending = true; render();
    try { await commCall('community_add_comment', {p_post: id, p_text: text}); delete CM.draft[id]; const i = document.getElementById('cmIn'); if(i) i.value = ''; await commLoadPost(id); }
    catch(e){ console.warn('community comment', e); toast(commErr(e)); }
    CM.sending = false; if(view === 'post') render();
  });
}
async function commShare(id){
  const p = commFind(id); if(!p) return;
  const url = `${APP_URL}?post=${id}`, text = (p.topic === 'lost' && !p.solved ? t('cm.shareLost', {name: p.pet_name || t('cm.aPet')}) + ' ' : '') + p.body.slice(0, 200);
  try { if(navigator.share) await navigator.share({title: 'Pawly', text, url}); else { await navigator.clipboard.writeText(url); toast(t('cm.copied')); } }
  catch(e){ if(e?.name !== 'AbortError') toast(url); }
}
function commMenu(id, cid){
  const x = cid ? (CM.comments[id] || []).find?.(c => c.id === cid) : commFind(id); if(!x) return;
  const args = cid ? `'${id}','${cid}'` : `'${id}'`, m = document.getElementById('modal');
  const it = (ic_, label, act, cls = '') => `<button class="menu-item ${cls}" onclick="closeModal();${act}">${icon(ic_, 20)}<span class="grow">${label}</span></button>`;
  const items = x.mine
    ? (!cid && (x.topic === 'lost' || x.topic === 'question') ? it('check', t(x.topic === 'lost' ? (x.solved ? 'cm.stillLost' : 'cm.markHome') : (x.solved ? 'cm.unanswer' : 'cm.markAnswered')), `commSolve('${id}',${!x.solved})`) : '') + it('trash', t('common.delete'), `commDelete(${args})`, 'danger')
    : it('alert', t('cm.report'), `commReport(${args})`) + it('xcircle', t('cm.block', {name: esc(x.author || t('cm.noName'))}), `commBlock(${args})`, 'danger');
  m.innerHTML = `<div class="sheet menu-sheet" role="dialog" aria-modal="true" aria-label="${t(cid ? 'cm.menuComment' : 'cm.menu')}"><h2>${t(cid ? 'cm.commentLabel' : 'cm.post')}</h2>${items}</div>`;
  m.classList.add('open');
}
const commTarget = (id, cid) => cid ? {p_post: null, p_comment: cid} : {p_post: id, p_comment: null};
async function commSolve(id, on){
  try { await commCall('community_solve', {p_post: id, p_on: on}); commEach(id, p => { p.solved = on; }); render(); toast(t('common.saved')); } catch(e){ toast(commErr(e)); }
}
async function commDelete(id, cid){
  if(!await ask({text: t(cid ? 'cm.delComment' : 'cm.delPost'), ok: t('common.delete'), danger: true})) return;
  try { await commCall('community_delete', commTarget(id, cid)); } catch(e){ return toast(commErr(e)); }
  toast(t('cm.deleted'));
  if(cid) return commLoadPost(id);
  CM.items = CM.items?.filter(p => p.id !== id) || null; delete CM.post[id];
  if(view === 'post') navBack(); else render();
}
function commReport(id, cid){
  if(!M.me) return openAuth('signup', () => render());
  pickOption(t('cm.reportTitle'), COMM_REASONS.map(k => [k, t('cm.r.' + k)]), '', async k => {
    try { await commCall('community_report', {...commTarget(id, cid), p_reason: k}); toast(t('cm.reported')); } catch(e){ toast(commErr(e)); }
  });
}
async function commBlock(id, cid){
  if(!M.me) return openAuth('signup', () => render());
  if(!await ask({text: t('cm.blockAsk'), ok: t('cm.blockOk'), danger: true})) return;
  try { await commCall('community_block', commTarget(id, cid)); } catch(e){ return toast(commErr(e)); }
  CM.me = null; CM.items = null; CM.post = {}; toast(t('cm.blocked'));
  if(cid){ CM.comments = {}; commLoad(); commLoadPost(id); } else { CM.comments = {}; go('feed'); }
}
async function commSettings(){
  let me = null; if(M.me) try { me = await commMe(); } catch(e){}
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cmSet"><h3 id="cmSet">${t('cm.settings')}</h3>
    ${me ? `<label class="switch" style="margin:0 0 18px"><input type="checkbox" ${me.notify ? 'checked' : ''} onchange="commNotify(this)"><span class="knob"></span><span class="grow"><b>${t('cm.notify')}</b><span class="muted sm" style="display:block">${t('cm.notifySub')}</span></span></label>` : ''}
    <h2>${t('cm.rulesTitle')}</h2>${commRules()}
    ${me?.blocked.length ? `<h2>${t('cm.blockedList')}</h2><div class="list">${me.blocked.map(b => `<div class="li" style="align-items:center"><div class="grow t">${esc(b.name || t('cm.noName'))}</div><button class="btn sm" onclick="commUnblock('${b.id}')">${t('cm.unblock')}</button></div>`).join('')}</div>` : ''}</div>`;
  m.classList.add('open');
}
async function commNotify(el){ const on = el.checked; try { await commCall('community_set_notify', {p_on: on}); if(CM.me) CM.me.notify = on; toast(t('common.saved')); } catch(e){ el.checked = !on; toast(commErr(e)); } }
async function commUnblock(id){ try { await commCall('community_unblock', {p_id: id}); } catch(e){ return toast(commErr(e)); } CM.me = null; CM.comments = {}; await commSettings(); commLoad(); }

// a push about a comment opens the post (sw.js → postMessage, or ?post=… when Pawly was closed; also shared links)
const COMM_ID = /^[\w-]{1,64}$/;
function commFromLink(){ const id = new URLSearchParams(location.search).get('post'); if(id && COMM_ID.test(id)){ history.replaceState(history.state, '', location.pathname); go('feed'); go('post', id); } }
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if(e.data?.open === 'post' && COMM_ID.test(e.data.id || '')) go('post', e.data.id); });
