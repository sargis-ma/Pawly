/* Pawly — 3D moments. Small touches of depth that make the app feel physical:
 *  1. Tilt: cards lean toward the mouse (hover) or press in under the finger (touch); their icon floats a little.
 *  2. Pet carousel: while you swipe, the origami head turns and drifts like a page in a book.
 *  3. Pet page: the origami head turns to follow the pointer; tap it and it spins.
 *  4. A new pet "unfolds" like origami the first time its head appears.
 *  5. Welcome mascot looks at the pointer / at the name field; a new species swings in (see welcome.js).
 *  6. d3Flip(el, fn): a card flips away before fn runs (used when a reminder is marked done).
 * Only transform/opacity, one rAF per frame, nothing runs with prefers-reduced-motion. Loaded after app.js. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const off = () => RM.matches;
  const TILT = '.pcard,.gl,.prod,.placecard,.mcard,.tile,.slide,.pethero';
  const FLOAT = '.gl-ic,.pc-media>span,.ti,.pimg>svg';
  const SPRING = 'transform .45s cubic-bezier(.2,.9,.25,1.2)';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- 1. tilt ---------- */
  let cur = null, pt = null, raf = 0;
  const maxDeg = el => el.matches('.slide,.pethero') ? 3 : el.matches('.tile') ? 12 : 7;
  function paint(){
    raf = 0; if(!cur || !pt || !cur.isConnected) return;
    const r = cur.getBoundingClientRect(); if(!r.width) return;
    const x = clamp((pt.x - r.left) / r.width - .5, -.5, .5), y = clamp((pt.y - r.top) / r.height - .5, -.5, .5), m = maxDeg(cur);
    cur.style.transition = 'transform .12s ease-out';
    cur.style.transform = `perspective(800px) rotateX(${(-y * m).toFixed(2)}deg) rotateY(${(x * m).toFixed(2)}deg)${pt.press ? ' scale(.97)' : cur.matches('.slide,.pethero') ? '' : ' translateY(-2px)'}`;
    const f = cur.querySelector(FLOAT);
    if(f){ f.style.transition = 'transform .12s ease-out'; f.style.transform = `translate(${(x * 8).toFixed(1)}px,${(y * 8).toFixed(1)}px)`; }
  }
  function release(el){
    if(!el) return;
    const f = el.querySelector(FLOAT);
    for(const n of [el, f]) if(n){ n.style.transition = SPRING; n.style.transform = ''; }
    setTimeout(() => { if(el !== cur){ el.style.transition = ''; if(f) f.style.transition = ''; } }, 460);
  }
  function aim(el, e, press){
    if(el !== cur){ release(cur); cur = el; }
    if(!el){ pt = null; return; }
    pt = {x: e.clientX, y: e.clientY, press};
    raf ||= requestAnimationFrame(paint);
  }
  document.addEventListener('pointermove', e => {
    if(off() || e.pointerType === 'touch') return;
    aim(e.target.closest?.(TILT) || null, e, e.buttons === 1);
  }, {passive: true});
  document.addEventListener('pointerdown', e => {
    if(off()) return;
    const el = e.target.closest?.(TILT);
    if(el && !e.target.closest('input,select,textarea')) aim(el, e, true);
  }, {passive: true});
  const up = e => { if(e.pointerType === 'touch' || e.type !== 'pointerup'){ release(cur); cur = null; pt = null; } else if(cur && pt){ pt.press = false; raf ||= requestAnimationFrame(paint); } };
  document.addEventListener('pointerup', up, {passive: true});
  document.addEventListener('pointercancel', up, {passive: true});
  document.addEventListener('mouseleave', up);
  addEventListener('blur', up);

  /* ---------- 2. carousel: heads turn while swiping ---------- */
  let carRaf = 0;
  function carPaint(){
    carRaf = 0;
    const car = document.getElementById('petCar'); if(!car || !car.clientWidth) return;
    for(const s of car.children){
      const d = clamp((s.offsetLeft - car.scrollLeft) / car.clientWidth, -1, 1);
      const head = s.querySelector('.slide-emoji'), info = s.querySelector('.slide-info');
      if(head) head.style.transform = d ? `perspective(700px) translateX(${(d * -22).toFixed(1)}%) rotateY(${(d * -50).toFixed(1)}deg) scale(${(1 - Math.abs(d) * .15).toFixed(3)})` : '';
      if(info) info.style.transform = d ? `translateX(${(d * -18).toFixed(1)}%)` : '';
    }
  }
  document.addEventListener('scroll', e => { if(!off() && e.target.id === 'petCar') carRaf ||= requestAnimationFrame(carPaint); }, {capture: true, passive: true});

  /* ---------- 3. pet page head follows the pointer, tap = spin ---------- */
  let headRaf = 0, headPt = null;
  function headPaint(){
    headRaf = 0;
    const h = document.querySelector('.pethero .hero-emoji'); if(!h || !headPt) return;
    const r = h.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const x = clamp((headPt.x - cx) / (innerWidth / 2), -1, 1), y = clamp((headPt.y - cy) / (innerHeight / 2), -1, 1);
    h.style.transform = `perspective(600px) rotateY(${(x * 22).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg)`;
  }
  document.addEventListener('pointermove', e => {
    if(off() || e.pointerType === 'touch') return;
    headPt = {x: e.clientX, y: e.clientY};
    if(document.querySelector('.pethero .hero-emoji')) headRaf ||= requestAnimationFrame(headPaint);
    welLook(e.clientX, e.clientY);
  }, {passive: true});
  document.addEventListener('click', e => {
    const h = e.target.closest?.('.pethero .hero-emoji'); if(!h || off()) return;
    const ic = h.querySelector('.sp-ic'); if(!ic) return;
    ic.classList.remove('d3-spin'); void ic.getBoundingClientRect(); ic.classList.add('d3-spin');
    navigator.vibrate?.(6);
  });

  /* ---------- 4. a new pet unfolds like origami ---------- */
  const known = new Set();
  let ready = false;
  function seenPets(){
    if(typeof S === 'undefined' || !S || !Array.isArray(S.pets)) return;
    const ids = S.pets.map(p => p.id);
    if(!ready){ ids.forEach(i => known.add(i)); ready = true; return; }
    for(const id of ids) if(!known.has(id)){
      const ic = document.querySelector(`[data-pet="${CSS.escape(id)}"] .sp-ic`);
      if(!ic) continue;  // not on screen yet: try again on the next render
      known.add(id);
      if(!off()){ ic.classList.remove('d3-unfold'); void ic.getBoundingClientRect(); ic.classList.add('d3-unfold'); }
    }
  }
  /* ---------- 5. welcome mascot looks at you ---------- */
  let welRaf = 0, welPt = null;
  function welLook(x, y){ welPt = {x, y}; if(document.getElementById('welMascot')) welRaf ||= requestAnimationFrame(welPaint); }
  function welPaint(){
    welRaf = 0;
    const m = document.getElementById('welMascot'); if(!m || !welPt || off()) return;
    const r = m.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const x = clamp((welPt.x - cx) / 260, -1, 1), y = clamp((welPt.y - cy) / 260, -1, 1);
    m.style.transform = `perspective(500px) rotateY(${(x * 20).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg)`;
  }
  document.addEventListener('focusin', e => {
    if(e.target.id !== 'welName') return;
    const r = e.target.getBoundingClientRect(); welLook(r.left + r.width / 2, r.top + r.height / 2);
  });
  document.addEventListener('touchstart', e => { const t0 = e.touches[0]; if(t0 && e.target.closest?.('.wel-hero')) welLook(t0.clientX, t0.clientY); }, {passive: true});

  /* re-apply after every render (main is replaced wholesale) */
  const mo = new MutationObserver(() => { seenPets(); if(!off()) carRaf ||= requestAnimationFrame(carPaint); });
  const start = () => { const main = document.querySelector('main') || document.body; seenPets(); mo.observe(main, {childList: true, subtree: true}); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();

  /* ---------- 6. flip a card away, then act ---------- */
  window.d3Flip = (el, fn) => {
    if(!el || off()) return fn();
    el.classList.add('d3-flip'); navigator.vibrate?.(8);
    setTimeout(fn, 380);
  };
})();
