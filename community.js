/* Pawly — community of pet owners (tab «Лента»): posts with a photo, comments, paws instead of likes, lost pets.
 * Same calls in both modes: commCall(name, args) → database functions (supabase/community.sql),
 * or CommLocal below in demo mode. The server never sends who the author is, only «Анна П.» and the species
 * of their pet, so reporting and blocking work by the post or comment, not by a person's id.
 * The animals on the fence and everything that moves are in community-life.js.
 * Loaded before app.js; uses its helpers only at call time. */
const COMM_TOPICS = {moment:'camera', question:'help', advice:'sparkle', lost:'search'};   // icon names (ICONS)
// questions of the day: key (text in cm.q.<key>, with the pet's name in cm.qn.<key>) → topic of the answer
const COMM_QS = {sleep:'moment', pose:'moment', toy:'moment', greet:'moment', potty:'advice', walk:'moment', story:'moment', treat:'moment', vet:'advice', baby:'moment', tricks:'moment', newbie:'advice', love:'moment', friend:'moment', place:'advice'};
const COMM_REASONS = ['spam', 'rude', 'cruelty', 'scam', 'other'];
const COMM_PAGE = 15, COMM_PHOTO_MAX = 250000;
// lists: topic → {items, end}, so switching back to a topic shows it at once;  up: posts whose animal has already looked out;  fresh / said: my new post / comment, shown with a small entrance
const CM = {who: null, topic: 'all', lists: {}, more: false, halt: false, err: '', seq: 0, me: null, photos: {}, post: {}, comments: {}, draft: {}, postDraft: null, sending: false, up: new Set(), fresh: '', said: '', toField: false, news: 0, unseen: false};
let postSel = null;

/* ---------------- demo backend (this device only) ---------------- */
const COMM_KEY = 'pawly-community-v2';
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
    const p = (id, h, author, topic, body, pet_name, pet_species, paws, x = {}) => ({id, author_id:'demo-' + author, author, author_role:'owner', topic, body, pet_name, pet_species, district:'', prompt:'', photo_ratio:1.33, solved:false, hidden:false, photo:'', created_at:ago(h),
      likes:paws.split(' ').map((sp, i) => ({u:'demo-u' + i, sp})), ...x});
    const c = (id, post_id, h, author, species, body, author_role = 'owner') => ({id, post_id, author_id:'demo-' + author, author, author_role, species, body, hidden:false, created_at:ago(h)});
    return {members:{}, blocks:[], reports:[],
      posts: [
        p('demo-p1', 2, 'Елена С.', 'lost', 'Вчера вечером у Каскада убежал рыжий кот, без ошейника, откликается на Персика. Очень пугливый, руками не ловите. Если увидите, напишите здесь.', 'Персик', 'cat', 'cat dog dog rabbit', {district:'Кентрон'}),
        p('demo-p5', 3, 'Арам К.', 'moment', 'Катается на роликах и сам себе хлопает.', 'Кеша', 'bird', 'dog cat bird dog cat', {prompt:'tricks'}),
        p('demo-p2', 5, 'Тигран А.', 'question', 'Щенку 4 месяца, грызёт всё подряд, особенно ночью. Что помогло вашим?', 'Рекс', 'dog', 'cat dog'),
        p('demo-p3', 26, 'Анна М.', 'moment', 'Первый снег! Полчаса уговаривали выйти, теперь не можем загнать домой.', 'Барни', 'dog', 'cat dog rabbit dog rodent cat dog'),
        p('demo-p6', 30, 'Нарек Г.', 'moment', 'Диван большой, но спит только так.', 'Мила', 'cat', 'dog rodent cat', {prompt:'sleep'}),
        p('demo-p4', 50, 'Мари Б.', 'advice', 'Чтобы кошка не боялась переноски, оставьте её открытой в комнате на неделю и кладите внутрь лакомства. К врачу поехали без криков.', 'Луна', 'cat', 'cat dog bird')],
      comments: [
        c('demo-c1', 'demo-p1', 1, 'Ваче О.', 'dog', 'Видел похожего утром возле парковки за Каскадом.'),
        c('demo-c2', 'demo-p2', 4, 'Анна М.', 'dog', 'Замороженная морковка и больше прогулок перед сном.'),
        c('demo-c3', 'demo-p2', 3, 'Лусине Г.', 'cat', 'Это смена зубов, к 6–7 месяцам пройдёт. Дайте охлаждённые игрушки и уберите провода.', 'specialist'),
        c('demo-c4', 'demo-p3', 20, 'Елена С.', 'cat', 'Какой счастливый!'),
        c('demo-c5', 'demo-p5', 2, 'Мари Б.', 'cat', 'Наша Луна посмотрела три раза и ушла думать.')]};
  },
  uid(){ return LocalAPI.me()?.id || null; },
  need(){ const id = this.uid(); if(!id) throw new Error('auth required'); return id; },
  writer(){ const id = this.need(); if(!this.db().members[id]?.rules) throw new Error('rules required'); return id; },
  sees(x){ return x.author_id === this.uid() || (!x.hidden && !this.db().blocks.some(b => b.user_id === this.uid() && b.blocked_id === x.author_id)); },
  find(a){ const d = this.db(), x = a.p_comment ? d.comments.find(c => c.id === a.p_comment) : d.posts.find(p => p.id === a.p_post); if(!x || !this.sees(x)) throw new Error('post gone'); return x; },
  outPost(p){ const {author_id, photo, likes, ...r} = p, me = this.uid(), cs = this.db().comments.filter(c => c.post_id === p.id && this.sees(c)).sort((a, b) => b.created_at.localeCompare(a.created_at)), last = cs[0];
    return {...r, has_photo:!!photo, mine:author_id === me, likes:likes.length, liked:likes.some(l => l.u === me), fans:[...new Set(likes.map(l => l.sp).filter(Boolean).reverse())].slice(0, 3), comments:cs.length,
      last_comment:last ? {author:last.author, author_role:last.author_role, species:last.species, body:last.body.slice(0, 160)} : null}; },
  community_feed({p_topic = 'all', p_before = null, p_id = null}){
    return this.db().posts.filter(p => this.sees(p) && (p_id ? p.id === p_id : (!p_before || p.created_at < p_before) && (p_topic === 'all' || p.topic === p_topic || (p_topic === 'mine' && p.author_id === this.uid()))))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, COMM_PAGE).map(p => this.outPost(p));
  },
  community_new({p_since, p_topic = 'all'}){ return this.db().posts.filter(p => p.created_at > p_since && p.author_id !== this.uid() && this.sees(p) && (p_topic === 'all' || p.topic === p_topic)).length; },
  community_photos_of({p_ids}){ return this.db().posts.filter(p => p_ids.includes(p.id) && p.photo && this.sees(p)).map(p => ({post_id:p.id, photo:p.photo})); },
  community_comments_of({p_post}){ const d = this.db(), post = d.posts.find(p => p.id === p_post);
    return d.comments.filter(c => c.post_id === p_post && this.sees(c)).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(({author_id, ...c}) => ({...c, mine:author_id === this.uid(), by_author:author_id === post?.author_id})); },
  community_me(){ const d = this.db(), id = this.uid(), m = d.members[id] || {}; return {rules:!!m.rules, banned:false, notify:m.notify !== false, blocked:d.blocks.filter(b => b.user_id === id).map(b => ({id:b.id, name:b.name}))}; },
  community_accept_rules(){ const id = this.need(); (this.db().members[id] ||= {}).rules = true; this.save(); },
  community_set_notify({p_on}){ const id = this.need(); (this.db().members[id] ||= {}).notify = p_on; this.save(); },
  community_add_post(a){
    const author_id = this.writer(), d = this.db(); if(!a.p_text.trim() && !a.p_photo) throw new Error('empty post');
    const p = {id:newId(), author_id, author:shortName(LocalAPI.me().name), author_role:'owner', topic:a.p_topic, body:a.p_text.trim(), pet_name:a.p_pet_name, pet_species:a.p_pet_species, district:a.p_district, prompt:a.p_prompt || '', photo_ratio:a.p_ratio || 1.33, solved:false, hidden:false, photo:a.p_photo || '', created_at:nowISO(), likes:[]};
    d.posts.push(p); if(!this.save()){ d.posts.pop(); throw new Error('storage'); } return p.id;
  },
  community_add_comment({p_post, p_text, p_species = ''}){ const author_id = this.writer(); this.find({p_post}); const c = {id:newId(), post_id:p_post, author_id, author:shortName(LocalAPI.me().name), author_role:'owner', species:p_species, body:p_text.trim(), hidden:false, created_at:nowISO()}; this.db().comments.push(c); this.save(); return c.id; },
  community_like({p_post, p_on, p_species = ''}){ const u = this.need(), p = this.find({p_post}); p.likes = p.likes.filter(l => l.u !== u); if(p_on) p.likes.push({u, sp:p_species}); this.save(); },
  community_solve({p_post, p_on}){ const p = this.find({p_post}); if(p.author_id !== this.need()) throw new Error('not allowed'); p.solved = p_on; this.save(); },
  community_delete(a){ const d = this.db(), x = this.find(a); if(x.author_id !== this.need()) throw new Error('not allowed');
    if(a.p_comment) d.comments = d.comments.filter(c => c !== x); else { d.posts = d.posts.filter(p => p !== x); d.comments = d.comments.filter(c => c.post_id !== x.id); } this.save(); },
  community_report(a){ const reporter_id = this.need(); this.find(a); this.db().reports.push({...a, reporter_id}); this.save(); },
  community_block(a){ const user_id = this.need(), x = this.find(a); this.db().blocks.push({id:newId(), user_id, blocked_id:x.author_id, name:x.author}); this.save(); },
  community_unblock({p_id}){ const d = this.db(); d.blocks = d.blocks.filter(b => b.id !== p_id); this.save(); }
};
// A database that still has the first version of community.sql does not know the newer parameters: ask once more without them.
const COMM_NEWER = ['p_species', 'p_prompt', 'p_ratio'];
async function commCall(name, args = {}){
  if(!LIVE) return CommLocal[name](args);
  try { return await API.rpc(name, args); }
  catch(e){
    if(!commMissing(e) || !COMM_NEWER.some(k => k in args)) throw e;
    return API.rpc(name, Object.fromEntries(Object.entries(args).filter(([k]) => !COMM_NEWER.includes(k))));
  }
}

/* ---------------- errors ---------------- */
const commMissing = e => /Could not find the function|PGRST202/.test(`${e?.message || ''} ${e?.code || ''}`);   // supabase/community.sql has not been run yet
function commErr(e){
  const m = String(e?.message || '');
  return t(/rude text/.test(m) ? 'cm.errRude' : /too many/.test(m) ? 'cm.errMany' : /banned/.test(m) ? 'cm.errBanned' : /post gone|foreign key/.test(m) ? 'cm.errGone'
    : /empty post/.test(m) ? 'cm.errEmpty' : /bad photo/.test(m) ? 'form.photoError' : /auth required|permission denied/.test(m) ? 'mk.errAuth' : 'cm.errNet');
}

/* ---------------- loading ---------------- */
// who is looking decides what is shown (my paws, my posts, blocked people): another account starts clean
function commWho(){
  const id = M.me?.id || '';
  if(CM.who === id) return;
  if(CM.who) Object.assign(CM, {draft: {}, postDraft: null});
  Object.assign(CM, {who: id, lists: {}, more: false, halt: false, err: '', me: null, photos: {}, post: {}, comments: {}, news: 0, topic: CM.topic === 'mine' && !id ? 'all' : CM.topic}); CM.seq++;
}
const commShown = () => view === 'feed' || view === 'post';
const commList = () => CM.lists[CM.topic];
async function commLoad(){   // first page; what is on screen stays until the new list arrives
  commWho();
  const topic = CM.topic, seq = ++CM.seq; CM.more = false;
  try {
    const items = await commCall('community_feed', {p_topic: topic}) || [];
    if(seq !== CM.seq) return;
    const same = JSON.stringify(CM.lists[topic]?.items) === JSON.stringify(items);
    CM.lists[topic] = {items, end: items.length < COMM_PAGE};
    Object.assign(CM, {err: '', news: 0, halt: false}); if(topic === 'all') commSeen(items[0]?.created_at);
    if(same) return commNews();
  } catch(e){ if(seq !== CM.seq) return; console.warn('community feed', e); CM.err = commMissing(e) ? 'soon' : commErr(e); }
  commDraw();
}
async function commMore(){   // the next page, added under what is already there
  const l = commList(); if(!l || l.end || CM.more || !l.items.length) return;
  const seq = CM.seq, btn = document.getElementById('cmMore'); CM.more = true; CM.halt = false;
  if(btn){ btn.disabled = true; btn.textContent = t('mk.loading'); }
  try {
    const next = await commCall('community_feed', {p_topic: CM.topic, p_before: l.items[l.items.length - 1].created_at}) || [];
    if(seq !== CM.seq) return;
    const have = new Set(l.items.map(p => p.id)), from = l.items.length;
    l.items.push(...next.filter(p => !have.has(p.id))); l.end = next.length < COMM_PAGE;
    CM.more = false; commAppend(from);
  } catch(e){ if(seq === CM.seq){ CM.more = false; CM.halt = true; toast(commErr(e)); if(btn){ btn.disabled = false; btn.textContent = t('cm.more'); } } }   // halt: load on a tap, not by itself
}
async function commLoadPost(id){
  commWho(); const who = CM.who, was = JSON.stringify([CM.post[id], CM.comments[id]]);
  try {
    const [p, c] = await Promise.all([commCall('community_feed', {p_id: id}), commCall('community_comments_of', {p_post: id})]);
    if(who !== CM.who) return;
    CM.post[id] = p?.[0] || {missing: true}; CM.comments[id] = c || [];
    Object.values(CM.lists).forEach(l => { const i = l.items.findIndex(x => x.id === id); if(i >= 0){ if(p?.[0]) l.items[i] = {...p[0]}; else l.items.splice(i, 1); } });
  } catch(e){ if(who !== CM.who) return; console.warn('community post', e); CM.comments[id] ||= {error: commMissing(e) ? t('cm.soon') : commErr(e)}; }
  await CL.moving;
  if(view === 'post' && postSel === id && was !== JSON.stringify([CM.post[id], CM.comments[id]])) commDrawPost(id);
}
// called by go(): opening the tab or a post refreshes it (going back keeps the list and its place)
function commOpen(v, p){
  if(LIVE && M.me === undefined) return;   // the session is still loading: vFeed / vPost load once it is known
  if(v === 'feed') commLoad(); else if(p) CM.loading = commLoadPost(p);
}
const commAll = () => Object.values(CM.lists).flatMap(l => l.items);
const commFind = id => CM.post[id]?.id ? CM.post[id] : commAll().find(p => p.id === id) || null;
const commEach = (id, fn) => [...commAll().filter(p => p.id === id), CM.post[id]].forEach(p => p?.id && fn(p));   // a post can be in several lists at once
async function commMe(){ return CM.me ||= await commCall('community_me'); }

/* ---------------- staying fresh ---------------- */
// Every 20 s while the feed or a post is open: «5 мин назад» moves on, new comments appear by themselves,
// and new posts are offered with a button, so nothing jumps under the reader's eyes.
let commBeats = 0;
function commBeat(){
  if(document.hidden || !commShown()) return;
  document.querySelectorAll('#main [data-ago]').forEach(el => { const s = commAgo(el.dataset.ago); if(el.textContent !== s) el.textContent = s; });
  if(!LIVE || M.me === undefined) return;
  const slow = commBeats++ > 15 ? 3 : 1;   // left open for more than five minutes: ask three times less often
  if(view === 'post'){ if(!(commBeats % slow) && Array.isArray(CM.comments[postSel]) && !CM.sending) commLoadPost(postSel); }
  else if(!(commBeats % (3 * slow))) commCheckNew();
}
async function commCheckNew(){
  const l = commList(); if(!l || CM.topic === 'mine' || CM.noNews) return;
  try { const n = await commCall('community_new', {p_since: l.items[0]?.created_at || '1970-01-01', p_topic: CM.topic}); if(commList() === l){ CM.news = n || 0; commNews(); } }
  catch(e){ if(commMissing(e)) CM.noNews = true; }
}
function commNews(){
  const el = document.getElementById('cmNews'); if(!el || el.hidden === !CM.news) return;
  el.hidden = !CM.news; el.innerHTML = CM.news ? `${icon('arrowUp', 18)}${t('cm.newPosts', {n: CM.news})}` : '';
}
function commToTop(){ window.scrollTo({top: 0, behavior: reduceMotion() ? 'auto' : 'smooth'}); commLoad(); }
// a dot on the tab when something was published since the last visit
const COMM_SEEN = 'pawly-comm-seen';
function commSeen(at){ if(at) try { localStorage.setItem(COMM_SEEN, at); } catch(e){} if(CM.unseen){ CM.unseen = false; renderNav(); } }
async function commPeek(){
  if(!LIVE || commShown()) return;
  let since; try { since = localStorage.getItem(COMM_SEEN); } catch(e){}
  try { CM.unseen = await commCall('community_new', {p_since: since || new Date(Date.now() - 7 * 864e5).toISOString()}) > 0; if(CM.unseen) renderNav(); } catch(e){}
}
addEventListener('load', () => {
  setInterval(commBeat, 20000);
  document.addEventListener('visibilitychange', () => { if(!document.hidden){ commBeats = 2; commBeat(); } });   // back in the app: look at once
});

/* photos come separately, when a card is about to appear on screen */
let commIO = null, commPeekIO = null, commQueue = new Set(), commTimer = 0;
const commPhoto = (id, alt) => `<img src="${CM.photos[id]}" alt="${alt}" decoding="sync">`;
function commAfterRender(){
  commIO?.disconnect(); commPeekIO?.disconnect();
  if(!commShown()) return;
  commIO = new IntersectionObserver(es => es.forEach(e => { if(!e.isIntersecting) return; const el = e.target;
    if(el.id === 'cmMore'){ if(!CM.halt) commMore(); return; }
    commIO.unobserve(el); commQueue.add(el.dataset.cph); clearTimeout(commTimer); commTimer = setTimeout(commPhotos, 60); }), {rootMargin: '500px 0px'});
  document.querySelectorAll('[data-cph]:empty,#cmMore').forEach(el => commIO.observe(el));
  // the animal looks out from behind its photo when the card comes into view, once
  commPeekIO = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ commPeekIO.unobserve(e.target); e.target.classList.add('up'); CM.up.add(e.target.dataset.peek); } }), {rootMargin: '0px 0px -12% 0px', threshold: .5});
  document.querySelectorAll('[data-peek]:not(.up)').forEach(el => commPeekIO.observe(el));
  const inp = document.getElementById('cmIn');
  if(inp){ commGrow(inp); if(CM.caret != null){ inp.focus({preventScroll: true}); inp.setSelectionRange(CM.caret, CM.caret); } }
  CM.caret = null;
  if(CM.toField && view === 'post' && document.querySelector('.cc-form,.cc-join')){ CM.toField = false; commReply(); }
  commLife();
}
async function commPhotos(){
  const ids = [...commQueue].filter(id => !CM.photos[id]).slice(0, COMM_PAGE); ids.forEach(id => commQueue.delete(id));
  if(!ids.length) return;
  const who = CM.who;
  try { const rows = await commCall('community_photos_of', {p_ids: ids}); if(who !== CM.who) return; rows.forEach(r => { if(isImg(r.photo)) CM.photos[r.post_id] = r.photo; }); }
  catch(e){ console.warn('community photos', e); }
  document.querySelectorAll('[data-cph]:empty').forEach(el => { const id = el.dataset.cph; if(CM.photos[id]){ el.innerHTML = commPhoto(id, esc(el.dataset.alt)); el.firstElementChild.classList.add('in'); } });
  if(commQueue.size) commPhotos();
}

/* ---------------- views ---------------- */
function commAgo(s){
  const d = new Date(s), min = Math.floor((Date.now() - d) / 60000);
  if(min < 1) return t('cm.now'); if(min < 60) return t('cm.minAgo', {n: min}); if(min < 1440) return t('cm.hAgo', {n: Math.floor(min / 60)});
  const days = diffDays(iso(d), todayISO()); if(days < 2) return t('cm.yesterday'); if(days < 7) return t('cm.dAgo', {n: days});
  return d.getFullYear() === new Date().getFullYear() ? fmt(iso(d)) : fmtLong(iso(d));
}
const commTime = s => `<time data-ago="${esc(s)}">${commAgo(s)}</time>`;
// who is speaking: the head of their pet looks out from behind what they say; without a pet, the first letter of the name
const commFace = (species, name) => species ? speciesHead(species) : `<span class="avatar initial">${esc((name || '?')[0].toUpperCase())}</span>`;
const commWhoLine = x => `<b>${esc(x.author || t('cm.noName'))}</b>${x.author_role === 'specialist' || x.author_role === 'company' ? ` <span class="verified">${icon(x.author_role === 'company' ? 'building' : 'briefcase', 13)} ${t('cm.role.' + x.author_role)}</span>` : ''}`;
const commAsked = p => p.prompt && hasT('cm.q.' + p.prompt) ? p.prompt : '';
// my pet, for the paw and the comment: the one open on Home, otherwise the first
const commMyPet = () => S.pets[todayIdx] || S.pets[0] || null;
const commMySpecies = () => commMyPet()?.species || '';

function commPawIn(p){   // inside of the paw button: the paw, the number and the heads of those who gave one
  const fans = (p.fans || []).slice(0, 3);
  return `${pawSolid(22)}<span>${p.likes ? num(p.likes) : t('cm.paw')}</span>${p.likes && fans.length ? `<span class="fans" aria-hidden="true">${fans.map(k => `<i>${speciesIcon(k)}</i>`).join('')}</span>` : ''}`;
}
const commPawLabel = p => `${t('cm.paw')}${p.likes ? ', ' + t('cm.paws', {n: p.likes}) : ''}`;
function commCard(p, full){
  const id = p.id, lost = p.topic === 'lost', name = esc(p.pet_name), alt = name || t('cm.photoAlt'), q = commAsked(p), ratio = p.photo_ratio || 1.33;
  const when = [lost ? p.district && esc(distName(p.district)) : p.topic !== 'moment' && t('cm.t.' + p.topic), commTime(p.created_at)].filter(Boolean).join(', ');
  const pill = (p.topic === 'question' && p.solved ? `<span class="pill ok">${t('cm.answered')}</span>` : '') + (p.hidden ? `<span class="pill warn">${t('cm.hidden')}</span>` : '');
  const ask_ = q ? `<button class="cp-q" onclick="commWrite({q:'${q}'})" aria-label="${t('cm.answer')}: ${t('cm.q.' + q)}">${t('cm.q.' + q)}</button>` : '';
  const text = p.body ? `<p class="cp-text">${esc(p.body)}</p>` : '';
  const body = p.has_photo
    ? `<div class="cp-stage"><div class="cp-photo" style="--r:${full ? Math.max(.6, ratio) : Math.min(1.78, Math.max(.8, ratio))}" data-cph="${id}" data-alt="${alt}">${CM.photos[id] ? commPhoto(id, alt) : ''}</div>${ask_}</div>${text}`
    : `<div class="cp-stage words ${p.body.length <= 140 ? 'big' : ''}">${ask_}${text}</div>`;
  const last = !full && p.last_comment, help = lost && !p.solved && !p.hidden;
  return `<article class="card cp ${full ? 'full' : ''} ${lost ? (p.solved ? 'home' : 'lost') : ''} ${CM.fresh === id ? 'fresh' : ''}" data-post="${id}">
    ${lost ? `<div class="cp-lost">${icon(p.solved ? 'home' : 'search', 20)}<b>${name ? t(p.solved ? 'cm.homeName' : 'cm.lostName', {name}) : t(p.solved ? 'cm.home' : 'cm.ts.lost')}</b></div>` : ''}
    <div class="cp-h ${full || CM.up.has(id) ? 'up' : ''}" data-peek="${id}">${commFace(p.pet_species, p.author)}<div class="grow"><div class="cp-who">${commWhoLine(p)}${name && !lost ? ` <span>${t('cm.withPet', {name})}</span>` : ''}</div><div class="cp-when"><span>${when}</span>${pill}</div></div>
      <button class="iconbtn sm cp-dots" onclick="commMenu('${id}')" aria-label="${t('cm.menu')}" aria-haspopup="dialog">${icon('dots', 20)}</button></div>
    <div class="cp-body" ${full && p.has_photo ? `onclick="commTapFull(event,'${id}')"` : ''}>${body}${full ? '' : `<button class="cp-open" onclick="commTap(event,'${id}')" aria-label="${t('cm.open')}"></button>`}</div>
    ${help && (p.mine || !full) ? `<div class="cp-help"><button class="btn ${p.mine ? '' : 'primary'} full" onclick="${p.mine ? `commSolve('${id}',true)` : `commTell('${id}')`}">${t(p.mine ? 'cm.markHome' : 'cm.tell')}</button></div>` : ''}
    <div class="cp-acts">
      <button class="cp-paw ${p.liked ? 'on' : ''}" data-like="${id}" onclick="commLike('${id}',this)" aria-pressed="${!!p.liked}" aria-label="${commPawLabel(p)}">${commPawIn(p)}</button>
      <button class="cp-act" onclick="commTell('${id}')" aria-label="${t('cm.comments')}: ${p.comments}">${icon('chat', 22)}<span>${p.comments ? num(p.comments) : ''}</span></button>
      <span class="grow"></span>
      <button class="cp-act" onclick="commShare('${id}')" aria-label="${t('cm.share')}">${icon('share', 22)}${help ? `<span>${t('cm.share')}</span>` : ''}</button></div>
    ${last ? `<button class="cp-last up" onclick="commTell('${id}')"><span class="cp-last-f">${commFace(last.species, last.author)}</span><span class="cp-said"><span><b>${esc(last.author || t('cm.noName'))}</b> ${esc(last.body)}</span></span></button>` : ''}
  </article>`;
}
// two columns on a wide screen: each next post goes under the shorter one, so the order stays readable and adding posts moves nothing
const COMM_WIDE = matchMedia('(min-width:1100px)');
COMM_WIDE.addEventListener?.('change', () => { if(view === 'feed') render(); });
const commTall = p => .45 + (p.has_photo ? 1 / Math.min(1.78, Math.max(.8, p.photo_ratio || 1.33)) : .22) + Math.min(p.body.length, 260) / 500 + (p.last_comment ? .2 : 0) + (p.topic === 'lost' ? .3 : 0);
function commCols(items){
  const cols = COMM_WIDE.matches ? [[], []] : [[]], h = cols.map(() => 0);
  items.forEach(p => { const i = h.indexOf(Math.min(...h)); cols[i].push(p); h[i] += commTall(p); });
  return cols;
}
const commSkeleton = () => [1, 2].map(() => `<div class="card cp cp-skel" aria-hidden="true"><div class="cp-h"><i class="sk sk-ava"></i><div class="grow"><i class="sk" style="width:45%"></i><i class="sk" style="width:25%"></i></div></div><i class="sk sk-pic"></i></div>`).join('') + `<span class="sr-only" role="status">${t('mk.loading')}</span>`;
// a message instead of the list, with an animal looking out from behind it
const commNote = (head, title, text, btn = '') => `<div class="cm-note">${head}<div class="card">${title ? `<h2>${title}</h2>` : ''}${text ? `<p>${text}</p>` : ''}${btn}</div></div>`;
const commNoteHead = (species, cls = '') => `<div class="cm-note-h up ${cls}">${speciesHead(species)}</div>`;
// nothing in this topic yet; the button to write is just above, on the fence
function commEmpty(){
  const [head, k] = {mine: ['', 'Mine'], lost: [commNoteHead('dog', 'glad'), 'Lost'], question: ['', 'Q'], advice: ['', 'A']}[CM.topic] || [commNap(), ''];
  return commNote(head || commNoteHead(commMySpecies() || 'dog'), t('cm.empty' + k), t(`cm.empty${k}Sub`));
}
function commListHTML(){
  const l = commList();
  if(!l) return !CM.err ? commSkeleton() : CM.err === 'soon' ? commNote(commNoteHead('cat', 'nap'), t('cm.soon'), '')
    : commNote(commNoteHead('dog'), '', esc(CM.err), `<button class="btn" onclick="CM.err='';commDraw();commLoad()">${t('common.tryAgain')}</button>`);
  if(!l.items.length) return commEmpty();
  return `<div class="cp-cols">${commCols(l.items).map(c => `<div class="cp-col">${c.map(p => commCard(p)).join('')}</div>`).join('')}</div>${commFoot(l)}`;
}
const commFoot = l => l.end ? (CM.topic === 'all' && l.items.length > 2 ? `<div class="cm-end">${commNap()}<p>${t('cm.end')}</p></div>` : '') : `<button class="btn full" id="cmMore" onclick="commMore()">${t('cm.more')}</button>`;
function vFeed(){
  const wait = LIVE && M.me === undefined;
  if(!wait){ const was = CM.who; commWho(); if(!commList() && !CM.err && (was !== CM.who || !CM.asked)){ CM.asked = true; commLoad(); } }
  const chipT = (k, ic_, label) => `<button class="chip ${CM.topic === k ? 'on' : ''}" data-topic="${k}" onclick="commTopic('${k}')" aria-pressed="${CM.topic === k}">${ic_ ? ic(ic_) : ''}${label}</button>`;
  return `<div class="comm"><div class="cm-head"><h1 class="grow">${t('cm.title')}</h1><button class="iconbtn sm" onclick="commSettings()" aria-label="${t('cm.settings')}" aria-haspopup="dialog">${icon('sliders')}</button></div>
  ${commHero()}
  <div class="chips cm-topics">${chipT('all', '', t('cm.all'))}${Object.entries(COMM_TOPICS).map(([k, i]) => chipT(k, i, t('cm.ts.' + k))).join('')}${M.me ? chipT('mine', 'person', t('cm.mine')) : ''}</div>
  <button class="cm-news" id="cmNews" onclick="commToTop()" hidden></button>
  <div id="cmList">${commListHTML()}</div></div>`;
}
// The list, the chips and the question change in place: the scroll of the chips and anything that is moving are left alone.
function commDraw(){
  const el = document.getElementById('cmList');
  if(view !== 'feed' || !el) return commShown() ? render() : undefined;
  el.innerHTML = commListHTML();
  document.querySelectorAll('.cm-topics .chip').forEach(b => { const on = b.dataset.topic === CM.topic; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  commNews(); commAfterRender(); commArrive();
}
function commAppend(from){   // only the new cards are added
  const l = commList(), cols = document.querySelectorAll('#cmList .cp-col'), next = commCols(l.items);
  if(view !== 'feed' || cols.length !== next.length) return commDraw();
  const added = new Set(l.items.slice(from));
  cols.forEach((el, i) => el.insertAdjacentHTML('beforeend', next[i].filter(p => added.has(p)).map(p => commCard(p)).join('')));
  document.getElementById('cmMore')?.remove(); document.getElementById('cmList').insertAdjacentHTML('beforeend', commFoot(l));
  commAfterRender();
}
function commPatch(id){   // one card, keeping the photo that is already on screen
  document.querySelectorAll(`.cp[data-post="${id}"]`).forEach(old => {
    const p = commFind(id), box = document.createElement('template'); if(!p) return;
    box.innerHTML = commCard(p, old.classList.contains('full'));
    const el = box.content.firstElementChild, img = old.querySelector('.cp-photo img'), to = el.querySelector('.cp-photo');
    if(img && to){ img.classList.remove('in'); to.replaceChildren(img); }
    old.replaceWith(el);
  });
  commAfterRender();
}
function commTopic(k){ if(CM.topic === k) return; Object.assign(CM, {topic: k, err: '', news: 0}); commHeroSay(); commDraw(); commLoad(); }

const commBubble = (id, c) => `<article class="cc ${c.mine ? 'mine' : ''} ${CM.said === c.id ? 'said' : ''}" data-comment="${c.id}">
    <div class="cc-h up">${commFace(c.species, c.author)}<div class="cp-who grow">${commWhoLine(c)}${c.by_author ? ` <span>${t('cm.author')}</span>` : ''}</div></div>
    <p class="cc-text">${esc(c.body)}</p>
    <div class="cc-f"><span>${commTime(c.created_at)}${c.hidden ? `, ${t('cm.hidden')}` : ''}</span>${c.mine ? '' : `<button class="cc-re" onclick="commReply('${id}','${c.id}')">${t('cm.reply')}</button>`}
      <button class="cp-dots" onclick="commMenu('${id}','${c.id}')" aria-label="${t('cm.menuComment')}" aria-haspopup="dialog">${icon('dots', 18)}</button></div></article>`;
const commTalk = (id, cs) => !cs ? `<p class="muted">${t('mk.loading')}</p>` : cs.error ? `<p class="muted">${esc(cs.error)}</p>` : cs.length ? cs.map(c => commBubble(id, c)).join('') : `<p class="muted cc-none">${t('cm.noComments')}</p>`;
const commTalkTitle = cs => `${t('cm.comments')}${cs?.length ? ` <span class="muted">${num(cs.length)}</span>` : ''}`;
function vPost(){
  const id = postSel, back = `<button class="backlink" onclick="commBack()"><span class="iconbtn sm">${icon('chevL', 20)}</span>${t('cm.title')}</button>`;
  if(LIVE && M.me === undefined) return `<div class="comm">${back}${commSkeleton()}</div>`;
  const was = CM.who; commWho();
  const gone = CM.post[id]?.missing, p = gone ? null : commFind(id), cs = CM.comments[id];
  if(!cs && (was !== CM.who || CM.askedPost !== id)){ CM.askedPost = id; commLoadPost(id); }
  if(gone) return `<div class="comm">${back}${commNote(commNoteHead('cat'), '', t('cm.errGone'), `<button class="btn primary" onclick="go('feed')">${t('cm.toFeed')}</button>`)}</div>`;
  if(!p) return `<div class="comm">${back}${cs?.error ? commNote(commNoteHead('dog'), '', esc(cs.error), `<button class="btn" onclick="delete CM.comments['${id}'];render();commLoadPost('${id}')">${t('common.tryAgain')}</button>`) : commSkeleton()}</div>`;
  const inp = document.getElementById('cmIn'); CM.caret = inp && document.activeElement === inp ? inp.selectionStart : null;   // a re-render must not interrupt typing
  const quick = t('cm.quick.' + (p.topic === 'lost' && p.solved ? 'home' : p.topic)).split('|');
  const form = p.hidden ? '' : M.me ? `<div class="cc-quick" ${commQuickOff(p, cs) ? 'hidden' : ''}>${quick.map(s => `<button type="button" class="chip" onclick="commSay('${id}',this.textContent)">${s}</button>`).join('')}</div>
      <form class="cc-form" onsubmit="event.preventDefault();commSend('${id}')">${commMySpecies() ? `<span class="cc-me up">${speciesHead(commMySpecies())}</span>` : ''}<label class="sr-only" for="cmIn">${t('cm.commentLabel')}</label>
      <textarea id="cmIn" rows="1" maxlength="1000" placeholder="${esc(t('cm.commentPh'))}" oninput="CM.draft['${id}']=this.value;commGrow(this)">${esc(CM.draft[id] || '')}</textarea>
      <button class="cc-send" aria-label="${t('cm.send')}">${icon('send', 22)}</button></form>`
    : `<button class="btn primary full cc-join" onclick="openAuth('signup', () => go('post','${id}'))">${t('cm.signToComment')}</button>`;
  return `<div class="comm">${back}<div class="cm-post"><div>${commCard(p, true)}</div><section class="cc-side"><h2 id="ccTitle">${commTalkTitle(cs)}</h2><div id="ccList" aria-live="polite">${commTalk(id, cs)}</div>${form}</section></div></div>`;
}
const commQuickOff = (p, cs) => p.mine || !!cs?.some?.(c => c.mine);   // ready phrases are for a first word to somebody else
function commDrawPost(id){   // new comments, counters and the card, without touching the field someone is typing in
  const list = document.getElementById('ccList'), p = CM.post[id], cs = CM.comments[id];
  if(!list || !p?.id || !Array.isArray(cs) || p.hidden === !!document.querySelector('.cc-form,.cc-join')) return render();
  list.innerHTML = commTalk(id, cs); document.getElementById('ccTitle').innerHTML = commTalkTitle(cs);
  const q = document.querySelector('.cc-quick'); if(q) q.hidden = commQuickOff(p, cs);
  commPatch(id);
}
function commGrow(el){ el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; el.closest('form').classList.toggle('typing', !!el.value.trim()); }
function commReply(id, cid){   // to the field; answering someone starts with their name
  const i = document.getElementById('cmIn'); if(!i) return M.me ? undefined : document.querySelector('.cc-join')?.scrollIntoView({block: 'center'});
  const c = cid && CM.comments[id]?.find?.(x => x.id === cid);
  if(c){ const to = (c.author_role === 'company' ? c.author : (c.author || '').split(' ')[0]) + ', '; if(c.author && !i.value.startsWith(to)){ i.value = CM.draft[id] = to + i.value; } }
  commGrow(i); i.scrollIntoView({block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth'}); i.focus({preventScroll: true}); i.setSelectionRange(i.value.length, i.value.length);
}
function commSay(id, s){ const i = document.getElementById('cmIn'); if(!i) return; i.value = CM.draft[id] = (i.value.trim() ? i.value.trim() + ' ' : '') + s; commReply(id); }   // a ready phrase only fills the field: the person sends it
function commTell(id){ if(view === 'post') return M.me ? commReply(id) : openAuth('signup', () => render()); CM.toField = true; commGo(id); }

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
// o: {topic} what about, {q} answers this question of the day, {pick} start with choosing a photo
function commWrite(o = {}){ commReady(() => commForm(o)); }
function commForm({topic = '', q = '', pick} = {}){
  const kept = CM.postDraft?.text || CM.postDraft?.photo ? CM.postDraft : null;   // closed by accident: what was written is still there
  const d = {text: '', photo: '', district: S.settings.district || '', topic: COMM_TOPICS[CM.topic] ? CM.topic : 'moment', q: '', ...CM.postDraft && {pet: CM.postDraft.pet}, ...kept, ...topic && {topic, q: ''}, ...q && {topic: COMM_QS[q], q}};
  if(d.pet === undefined || (d.pet && !pet(d.pet))) d.pet = commMyPet()?.id || '';
  const add = icon('camera', 32);
  let done = false;   // published: a late «change» while the form closes must not bring the draft back
  openForm({title: t('cm.newTitle'), submitLabel: t('cm.publish'), data: d,
    intro: `<div class="cm-asks"><span class="cm-asks-f up" id="cmFace"></span><div class="cm-asks-b"><span id="cmAsks"></span><button type="button" class="cm-asks-x" id="cmNoQ" aria-label="${t('cm.noQ')}">${icon('cross', 18)}</button></div></div>`,
    fields: [{k: 'photo', l: t('cm.photo'), type: 'photo', icon: add}, {k: 'text', l: t('cm.text'), type: 'textarea', max: 2000},
      {k: 'topic', l: t('cm.topic'), type: 'radios', opts: Object.fromEntries(Object.keys(COMM_TOPICS).map(k => [k, t(k === 'lost' ? 'cm.ts.lost' : 'cm.t.' + k)])), icons: Object.fromEntries(Object.entries(COMM_TOPICS).map(([k, i]) => [k, ic(i)]))},
      {k: 'district', l: t('cm.where'), type: 'select', id: 'cmDist', opts: {'': '—', ...distLabels()}},
      ...(S.pets.length ? [{k: 'pet', l: t('cm.pet'), type: 'radios', opts: {'': t('cm.noPet'), ...Object.fromEntries(S.pets.map(p => [p.id, p.name]))}, icons: Object.fromEntries(S.pets.map(p => [p.id, speciesIcon(p.species)]))}] : [])],
    after: form => {
      const $ = s => form.closest('.sheet').querySelector(s), face = $('#cmFace');
      form.closest('.sheet').classList.add('cm-sheet');
      form.lastElementChild.insertAdjacentHTML('beforebegin', `<p class="muted sm">${t('cm.public')}</p>`);
      wirePhoto(form, add, 1000);
      const draw = () => {
        const topic = form.topic.value, p = pet(form.pet?.value), sp = p?.species || CL.sp || 'dog';
        if(d.q && topic !== COMM_QS[d.q] && (topic === 'lost' || topic === 'question')) d.q = '';
        if(face.dataset.sp !== sp){ face.dataset.sp = sp; face.innerHTML = speciesHead(sp); }
        face.classList.toggle('glad', !!(form.text.value.trim() || form.photo.value) && topic !== 'lost');
        $('#cmAsks').textContent = d.q ? commQText(d.q, p?.name) : t(topic === 'moment' && p ? 'cm.ask.me' : 'cm.ask.' + topic); $('#cmNoQ').hidden = !d.q;
        $('#photoPrev').classList.toggle('has', !!form.photo.value);
        form.text.placeholder = t('cm.ph.' + topic); $('#cmDist').hidden = topic !== 'lost';
      };
      const keep = () => { draw(); if(!done) CM.postDraft = {topic: form.topic.value, q: d.q, text: form.text.value, photo: form.photo.value, pet: form.pet?.value || '', district: form.district.value}; };   // closing by accident loses nothing
      form.addEventListener('input', keep); form.addEventListener('change', keep);
      new MutationObserver(keep).observe($('#photoPrev'), {childList: true});
      $('#cmNoQ').onclick = () => { d.q = ''; keep(); form.text.focus(); };
      // the whole frame opens the picker; on a computer a photo can also be dropped or pasted
      const files = $('#photoIn'), take = list => { const f = [...list || []].find(f => f.type.startsWith('image/')); if(!f) return false; const dt = new DataTransfer(); dt.items.add(f); files.files = dt.files; files.onchange(); return true; };
      $('#photoPrev').onclick = () => files.click();
      form.addEventListener('paste', e => { if(take(e.clipboardData?.files)) e.preventDefault(); });
      form.ondragover = e => e.preventDefault(); form.ondrop = e => { if(take(e.dataTransfer?.files)) e.preventDefault(); };
      draw();
      if(pick) files.click(); else if(q || topic) setTimeout(() => form.text.focus(), 60);
    },
    onSubmit: async f => {
      if(!f.text && !f.photo){ toast(t('cm.errEmpty')); return false; }
      const p = pet(f.pet); let id;
      try {
        const pic = f.photo ? await commFit(f.photo) : null;
        id = await commCall('community_add_post', {p_topic: f.topic, p_text: f.text, p_pet_name: p?.name || '', p_pet_species: p?.species || '', p_district: f.topic === 'lost' ? f.district : '', p_photo: pic?.src || null, p_prompt: d.q, p_ratio: pic?.ratio || null});
        if(pic) CM.photos[id] = pic.src;
      } catch(e){ console.warn('community post', e); toast(commErr(e)); return false; }
      done = true; Object.assign(CM, {postDraft: null, topic: 'all', lists: {}, fresh: id}); toast(t('cm.published'));
      setTimeout(() => go('feed'), 0); return true;
    }});
}
const commImg = src => new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => fail(new Error('bad photo')); im.src = src; });
// the database takes photos up to ~190 KB: squeeze a big one a little more
async function commFit(src){
  const img = await commImg(src), ratio = Math.round(img.width / img.height * 100) / 100;
  if(src.length <= COMM_PHOTO_MAX) return {src, ratio};
  for(const [side, q] of [[1000, .7], [900, .6], [800, .55], [640, .5]]){
    const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', q); if(out.length <= COMM_PHOTO_MAX) return {src: out, ratio};
  }
  throw new Error('bad photo');
}
async function commLike(id, btn){
  if(!M.me) return openAuth('signup', () => render());
  const p = commFind(id); if(!p) return;
  const on = !p.liked, sp = commMySpecies();
  const set = v => {
    commEach(id, x => { if(!!x.liked === v) return; x.liked = v; x.likes = Math.max(0, x.likes + (v ? 1 : -1));
      if(v){ x.fansWere = x.fans || []; if(sp) x.fans = [sp, ...x.fansWere.filter(k => k !== sp)].slice(0, 3); } else x.fans = x.fansWere || x.fans; });
    document.querySelectorAll(`[data-like="${id}"]`).forEach(b => { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', commPawLabel(p)); b.innerHTML = commPawIn(p); });
  };
  set(on); if(on) commPawFx(btn);
  try { await commCall('community_like', {p_post: id, p_on: on, p_species: on ? sp : ''}); } catch(e){ set(!on); toast(commErr(e)); }
}
function commSend(id){
  const text = (CM.draft[id] || '').trim(); if(!text || CM.sending) return document.getElementById('cmIn')?.focus();
  commReady(async () => {
    const send = v => { CM.sending = v; const b = document.querySelector('.cc-send'); if(b){ b.disabled = v; b.classList.toggle('fly', v); } };
    send(true);
    try { CM.said = await commCall('community_add_comment', {p_post: id, p_text: text, p_species: commMySpecies()}); delete CM.draft[id]; const i = document.getElementById('cmIn'); if(i){ i.value = ''; commGrow(i); } await commLoadPost(id); document.querySelector('.cc.said')?.scrollIntoView({block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth'}); }
    catch(e){ console.warn('community comment', e); toast(commErr(e)); }
    send(false); CM.said = '';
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
  try { await commCall('community_solve', {p_post: id, p_on: on}); } catch(e){ return toast(commErr(e)); }
  commEach(id, p => { p.solved = on; }); commPatch(id);
  const home = on && commFind(id)?.topic === 'lost'; toast(t(home ? 'cm.homeToast' : 'common.saved')); if(home) commParty(id);
}
async function commDelete(id, cid){
  if(!await ask({text: t(cid ? 'cm.delComment' : 'cm.delPost'), ok: t('common.delete'), danger: true})) return;
  try { await commCall('community_delete', commTarget(id, cid)); } catch(e){ return toast(commErr(e)); }
  toast(t('cm.deleted'));
  if(cid) return commLoadPost(id);
  Object.values(CM.lists).forEach(l => { l.items = l.items.filter(p => p.id !== id); }); delete CM.post[id];
  if(view === 'post') navBack(); else commDraw();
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
  Object.assign(CM, {me: null, lists: {}, post: {}, comments: {}}); toast(t('cm.blocked'));
  if(cid){ render(); commLoadPost(id); } else go('feed');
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
async function commUnblock(id){ try { await commCall('community_unblock', {p_id: id}); } catch(e){ return toast(commErr(e)); } Object.assign(CM, {me: null, comments: {}, lists: {}}); await commSettings(); commLoad(); }

// a push about a comment opens the post (sw.js → postMessage, or ?post=… when Pawly was closed; also shared links)
const COMM_ID = /^[\w-]{1,64}$/;
function commFromLink(){ const id = new URLSearchParams(location.search).get('post'); if(id && COMM_ID.test(id)){ history.replaceState(history.state, '', location.pathname); go('feed'); go('post', id); } }
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if(e.data?.open === 'post' && COMM_ID.test(e.data.id || '')) go('post', e.data.id); });
