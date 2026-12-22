/* Pawly — what makes the community feel alive (used by community.js):
 *  1. The fence: origami animals look over it, each with its own question of the day. Tap one and it asks you.
 *  2. Small life: now and then one animal on screen blinks, moves an ear or tilts its head; on a computer they follow the pointer.
 *  3. Answers to a touch: a burst of paws, a big paw on a double tap, paper confetti when a lost pet is home, a cat that wakes up.
 *  4. A card opens into its post and folds back (View Transitions; a browser without them just changes the screen).
 * Only transform and opacity move; nothing moves with prefers-reduced-motion or in a hidden tab.
 * Loaded before app.js; everything runs only at call time. */

const CL = {sp: '', came: false, moving: null, ptr: ''};   // who is speaking;  the animals have already climbed up in this visit;  a card is on its way (promise);  finger or mouse

/* ---------- 1. the fence ---------- */
// the species of my pets come first, the pet open on Home before the others
const commMine = () => [commMyPet(), ...S.pets].filter(Boolean);
const commCrew = () => [...new Set([...commMine().map(p => spKnown(p.species)), 'dog', 'cat', 'rabbit', 'rodent', 'bird', 'fish', 'reptile'])].slice(0, matchMedia('(min-width:761px)').matches ? 7 : 5);
// «Где любит спать Барни?» when the language has such a text and there is a pet to name, otherwise «Где любит спать ваш питомец?»
const commQText = (q, name) => name && I18N[LANG]?.['cm.qn.' + q] ? t('cm.qn.' + q, {name}) : t('cm.q.' + q);   // plain text
function commAsks(sp){   // what this animal says now: five new questions a day, or a line about the chosen topic
  if(CM.topic === 'question' || CM.topic === 'lost') return {q: '', topic: CM.topic, text: t('cm.ask.' + CM.topic)};
  const keys = Object.keys(COMM_QS).filter(k => CM.topic !== 'advice' || COMM_QS[k] === 'advice'), day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const q = keys[(day * 5 + commCrew().indexOf(sp)) % keys.length];
  return {q, topic: COMM_QS[q], text: commQText(q, commMine().find(p => spKnown(p.species) === sp)?.name)};
}
const commSayIn = a => `<span class="cm-say-q">${esc(a.text)}</span>${a.q ? `<span class="cm-say-a">${t('cm.answer')}</span>` : ''}`;
const commPetLabel = sp => `${t('species.' + sp)}: ${commAsks(sp).text}`;
const commAt = (crew, sp) => `${((crew.indexOf(sp) + .5) / crew.length * 100).toFixed(2)}%`;
function commFence(){
  const b = (cls, ic_, label, o) => `<button class="btn ${cls}" onclick="commWrite(${o})">${icon(ic_, 20)}<span>${t(label)}</span></button>`;
  if(CM.topic === 'question') return b('primary', 'help', 'cm.askLong', `{topic:'question'}`);
  if(CM.topic === 'lost') return b('primary', 'search', 'cm.writeLost', `{topic:'lost'}`);
  return (CM.topic === 'advice' ? b('primary', 'sparkle', 'cm.adviceBtn', `{topic:'advice'}`) : b('primary', 'camera', 'cm.show', '{pick:1}')) + b('', 'help', 'cm.askBtn', `{topic:'question'}`);
}
function commHero(){
  const crew = commCrew(); if(!crew.includes(CL.sp)) CL.sp = crew[0];
  const enter = !CL.came && !reduceMotion(); CL.came = true;
  const one = (sp, i) => { const paws = SP_PARTS[sp]?.paws; return `<button class="cm-pet ${sp === CL.sp ? 'on' : ''}" data-sp="${sp}" style="--i:${i}" onclick="commSpeak('${sp}')" aria-pressed="${sp === CL.sp}" aria-label="${esc(commPetLabel(sp))}">
      <span class="hd"><span class="lk">${speciesHead(sp)}</span></span>${paws ? `<svg class="cm-paws" viewBox="0 0 64 13" aria-hidden="true">${paws}</svg>` : ''}</button>`; };
  return `<section class="cm-hero ${enter ? 'enter' : ''}" aria-label="${t('cm.crew')}">
    <div class="cm-sky"><div class="cm-top" style="--at:${commAt(crew, CL.sp)}"><button class="cm-say" onclick="commAnswer()">${commSayIn(commAsks(CL.sp))}</button><i class="cm-tail"></i></div>
    <div class="cm-pets" style="--n:${crew.length}">${crew.map(one).join('')}</div></div>
    <div class="cm-fence">${commFence()}</div></section>`;
}
function commAnswer(){ const a = commAsks(CL.sp); commWrite(a.q ? {q: a.q} : {topic: a.topic}); }
function commHeroSay(){   // after another animal or another topic: the words, the tail and the buttons, in place
  const hero = document.querySelector('.cm-hero'); if(!hero) return;
  const say = hero.querySelector('.cm-say');
  say.innerHTML = commSayIn(commAsks(CL.sp)); hero.querySelector('.cm-top').style.setProperty('--at', commAt(commCrew(), CL.sp));
  hero.querySelector('.cm-fence').innerHTML = commFence();
  hero.querySelectorAll('.cm-pet').forEach(b => { const on = b.dataset.sp === CL.sp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', commPetLabel(b.dataset.sp)); });
  if(!reduceMotion()) say.animate([{transform: 'scale(.97)', opacity: .5}, {transform: 'none', opacity: 1}], {duration: 200, easing: 'ease-out'});
}
const COMM_SOUND = {dog: 'wel.woof', cat: 'wel.meow', rabbit: 'wel.crunch', rodent: 'wel.squeak'};
let commSoundT = 0;
function commSpeak(sp){
  const again = CL.sp === sp; CL.sp = sp; clearTimeout(commSoundT);
  commHeroSay(); commHop(document.querySelector(`.cm-pet[data-sp="${sp}"] .sph`)); navigator.vibrate?.(8);
  const q = document.querySelector('.cm-say-q');
  if(again && q && COMM_SOUND[sp]){ q.textContent = t(COMM_SOUND[sp]); commSoundT = setTimeout(commHeroSay, 1200); }   // petted once more: it says its own word first
}

/* ---------- 2. small life ---------- */
function commHop(el){
  if(!el) return;
  el.classList.add('happy'); clearTimeout(el._happy); el._happy = setTimeout(() => el.classList.remove('happy'), 1100);
  if(!reduceMotion()) el.animate([{transform: 'none', easing: 'ease-out'}, {transform: 'translateY(-20%) rotate(-5deg)', offset: .38, easing: 'ease-in'}, {transform: 'translateY(3%) scale(1.04,.95)', offset: .74, easing: 'ease-out'}, {transform: 'none'}], {duration: 460});
}
let commLifeT = 0;
function commLife(){
  clearTimeout(commLifeT); if(reduceMotion() || !commShown()) return;
  commLifeT = setTimeout(() => { if(!document.hidden) commTwitch(); commLife(); }, 700 + Math.random() * 1500);
}
function commTwitch(){
  const seen = [...document.querySelectorAll(modalOpen() ? '#modal .sph' : '#main .sph')].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && !el.closest('.nap'); });
  const el = seen[Math.floor(Math.random() * seen.length)]; if(!el?.animate) return;
  const ears = el.querySelectorAll('.ear'), dice = Math.random();
  if(dice < .3 && ears.length){
    const left = Math.random() < .5, a = left ? -13 : 13;
    ears[left ? 0 : 1].animate([0, a, 0, a * .6, 0].map(d => ({transform: `rotate(${d}deg)`})), {duration: 420, easing: 'ease-in-out'});
  } else if(dice < .45 && el.closest('.cm-pet')){
    const a = Math.random() < .5 ? -8 : 8;
    el.animate([{transform: 'none'}, {transform: `rotate(${a}deg)`, offset: .2}, {transform: `rotate(${a}deg)`, offset: .75}, {transform: 'none'}], {duration: 1500, easing: 'ease-in-out'});
  } else el.querySelector('.eyes')?.animate([{transform: 'scaleY(1)'}, {transform: 'scaleY(.08)'}, {transform: 'scaleY(1)'}], {duration: 170, iterations: dice > .85 ? 2 : 1});
}
// on a computer the animals turn to the pointer, on a phone to the finger
let commLookT = 0, commLookP = null;
function commLook(x, y){
  if(view !== 'feed' || scrollY > 420 || reduceMotion()) return;
  commLookP = [x, y];
  commLookT ||= requestAnimationFrame(() => { commLookT = 0; const lim = v => Math.max(-1, Math.min(1, v));
    document.querySelectorAll('.cm-pet .lk').forEach(el => { const r = el.getBoundingClientRect();
      el.style.transform = `perspective(420px) rotateY(${(lim((commLookP[0] - r.left - r.width / 2) / 240) * 26).toFixed(1)}deg) rotateX(${(lim((r.top + r.height / 2 - commLookP[1]) / 240) * 14).toFixed(1)}deg)`; }); });
}
addEventListener('load', () => {
  document.addEventListener('pointerdown', e => { CL.ptr = e.pointerType; }, {passive: true, capture: true});
  document.addEventListener('pointermove', e => { if(e.pointerType !== 'touch') commLook(e.clientX, e.clientY); }, {passive: true});
  document.addEventListener('touchstart', e => { const f = e.touches[0]; if(f) commLook(f.clientX, f.clientY); }, {passive: true});
});

/* ---------- 3. answers to a touch ---------- */
// a layer over the page for things that fly and disappear
function commFx(x, y, html, ms){
  const box = document.createElement('div'); box.className = 'cm-fx'; box.setAttribute('aria-hidden', 'true');
  box.style.transform = `translate(${x}px,${y}px)`; box.innerHTML = html; document.body.appendChild(box); setTimeout(() => box.remove(), ms); return [...box.children];
}
function commBurst(x, y, n = 9, far = 54){   // small paws and paper triangles
  if(reduceMotion()) return;
  commFx(x, y, Array.from({length: n}, (_, i) => i % 3 ? '<i class="tri"></i>' : `<i>${pawSolid(15)}</i>`).join(''), 800).forEach((el, i) => {
    const a = (i + Math.random() * .7) / n * 2 * Math.PI, d = far * (.7 + Math.random() * .5), dx = Math.cos(a) * d, dy = Math.sin(a) * d - 10, turn = Math.random() * 200 - 100;
    el.animate([{transform: 'scale(.2)', opacity: 1}, {transform: `translate(${dx}px,${dy}px) rotate(${turn}deg)`, opacity: 1, offset: .55}, {transform: `translate(${dx * 1.15}px,${dy * 1.15 + 14}px) rotate(${turn * 1.4}deg) scale(.6)`, opacity: 0}], {duration: 520 + Math.random() * 200, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'forwards'});
  });
}
function commPawFx(btn){   // the paw button: the paw stamps, my pet's head joins the others
  navigator.vibrate?.(10); const paw = btn?.isConnected && btn.querySelector('svg'); if(!paw || reduceMotion()) return;
  const r = paw.getBoundingClientRect(); commBurst(r.left + r.width / 2, r.top + r.height / 2);
  paw.animate([{transform: 'scale(.5) rotate(-24deg)'}, {transform: 'scale(1.3) rotate(8deg)', offset: .5}, {transform: 'none'}], {duration: 360, easing: 'ease-out'});
  btn.querySelector('.fans i')?.animate([{transform: 'scale(0)'}, {transform: 'scale(1.25)', offset: .7}, {transform: 'none'}], {duration: 300, delay: 120, fill: 'backwards', easing: 'ease-out'});
}
// A tap on a card opens the post; two quick taps on the photo give a paw. Only a finger on a photo waits for the second tap.
let commTapT = 0, commTapAt = {id: '', time: 0};
function commTap(e, id){
  const r = e.currentTarget.parentElement.querySelector('.cp-photo')?.getBoundingClientRect();
  const finger = e.detail && (e.pointerType || CL.ptr) === 'touch';   // Safari's click does not say what it was made with, the keyboard's has no detail
  if(!finger || !r || e.clientY < r.top || e.clientY > r.bottom) return commGo(id);
  if(commTapT){ clearTimeout(commTapT); commTapT = 0; return commPawAt(id, e.clientX, e.clientY); }
  commTapT = setTimeout(() => { commTapT = 0; if(view === 'feed') commGo(id); }, 240);
}
function commTapFull(e, id){   // the photo of an open post: nothing else happens on a tap, so there is no waiting
  if(!e.target.closest('.cp-photo')) return;
  const twice = commTapAt.id === id && Date.now() - commTapAt.time < 320; commTapAt = {id, time: twice ? 0 : Date.now()};
  if(twice) commPawAt(id, e.clientX, e.clientY);
}
function commPawAt(id, x, y){
  const p = commFind(id); if(!p) return; if(!M.me) return commLike(id);
  if(!reduceMotion()) commFx(x, y, `<i class="big">${pawSolid(96)}</i>`, 900)[0].animate([{transform: 'translate(-50%,-50%) rotate(-14deg) scale(.4)', opacity: 0}, {transform: 'translate(-50%,-50%) rotate(-14deg) scale(1.12)', opacity: 1, offset: .25}, {transform: 'translate(-50%,-50%) rotate(-14deg)', opacity: 1, offset: .65}, {transform: 'translate(-50%,-62%) rotate(-14deg) scale(.95)', opacity: 0}], {duration: 850, easing: 'ease-out', fill: 'forwards'});
  if(p.liked){ navigator.vibrate?.(10); commBurst(x, y); } else commLike(id, document.querySelector(`[data-like="${id}"]`));
}
function commParty(id){   // a lost pet is home
  const card = document.querySelector(`.cp[data-post="${id}"]`); if(!card) return;
  commHop(card.querySelector('.cp-h .sph')); navigator.vibrate?.([12, 60, 12]); if(reduceMotion()) return;
  const r = card.getBoundingClientRect(), top = Math.max(r.top, 60);
  commFx(r.left, top, Array.from({length: 30}, () => '<i class="tri"></i>').join(''), 2100).forEach(el => {
    const x = Math.random() * r.width, dx = (Math.random() - .5) * 90, up = 40 + Math.random() * 70, down = Math.min(r.height, 420) * (.6 + Math.random() * .5), turn = Math.random() * 720 - 360;
    el.animate([{transform: `translate(${x}px,20px) scale(.3)`, opacity: 1, easing: 'ease-out'}, {transform: `translate(${x + dx * .5}px,${-up}px) rotate(${turn * .4}deg) scale(1.3)`, opacity: 1, offset: .28, easing: 'ease-in'}, {transform: `translate(${x + dx}px,${down * .8}px) rotate(${turn}deg) scale(1.2)`, opacity: 1, offset: .85}, {transform: `translate(${x + dx * 1.1}px,${down}px) rotate(${turn * 1.1}deg)`, opacity: 0}], {duration: 1300 + Math.random() * 700, fill: 'forwards'});
  });
}
// a cat asleep where there is nothing to read; a tap wakes it for a few seconds
const commNap = () => `<button class="cm-note-h nap up" onclick="commWake(this)" aria-label="${t('cm.wake')}">${speciesHead('cat')}<span class="cm-zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span></button>`;
function commWake(el){
  clearTimeout(el._nap); el.classList.remove('nap'); commHop(el.querySelector('.sph')); navigator.vibrate?.(8);
  el._nap = setTimeout(() => el.classList.add('nap'), 5000);
}
function commArrive(){   // my new post unfolds in the feed like a sheet of paper
  const el = CM.fresh && document.querySelector(`.cp.fresh`); if(!el) return;
  const free = innerHeight - 100 - el.offsetHeight;   // the menu at the bottom covers about 100px;  offsetHeight, because the sheet is still folded
  window.scrollTo({top: el.getBoundingClientRect().top + scrollY - Math.max(16, free / 2), behavior: reduceMotion() ? 'auto' : 'smooth'}); CM.up.add(CM.fresh); CM.fresh = '';
  setTimeout(() => { el.querySelector('.cp-h').classList.add('up'); commHop(el.querySelector('.cp-h .sph')); }, 700);
}

/* ---------- 4. a card opens into its post ---------- */
async function commMorph(id, change){
  const card = () => document.querySelector(`.cp[data-post="${CSS.escape(id)}"]`), from = card();
  if(!document.startViewTransition || !from || reduceMotion()) return change();
  from.style.viewTransitionName = 'cm-card';
  const tr = document.startViewTransition(async () => {
    change();   // then a moment for the photo and, if the network is quick, for the comments, so the new screen appears complete
    await Promise.race([Promise.all([card()?.querySelector('.cp-photo img')?.decode().catch(() => {}), CM.loading]), new Promise(ok => setTimeout(ok, 150))]);
    const to = card(); if(to) to.style.viewTransitionName = 'cm-card';
    CL.moving = tr.finished.catch(() => {});   // while it moves the card must not be replaced: commLoadPost waits
  });
  tr.ready.catch(() => {});   // skipped (the window was resized, the next tap came quickly): the new screen is simply there
  try { await tr.finished; } catch(e){} finally { CL.moving = null; const el = card(); if(el) el.style.viewTransitionName = ''; }
}
const commGo = id => commMorph(id, () => go('post', id));
const commBack = () => commMorph(postSel, () => { navBack(); scrollTo(0, navYs[navIdx] || 0); });
