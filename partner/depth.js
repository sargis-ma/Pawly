/* Pawly Partner — 3D moments, kept calm for a work tool:
 *  1. Sign-in: the card leans toward the mouse, the logo turns slowly in 3D.
 *  2. A new booking arrives: its row folds down into the list (and the alert flips in, see partner.css).
 *  3. A status changes (confirmed, declined, done…): the pill turns over like a card.
 *  4. Statistics: tiles and cards rise into place, bars grow; tiles lean toward the mouse.
 * Only transform/opacity, nothing with prefers-reduced-motion. Loaded after partner.js. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const off = () => RM.matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const replay = (el, cls) => { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); };

  /* ---------- 1 + 4: lean toward the mouse ---------- */
  const TILT = '.login-card,.kpi,.sx-card';
  let cur = null, pt = null, raf = 0;
  const maxDeg = el => el.matches('.login-card') ? 4 : el.matches('.kpi') ? 6 : 2.5;
  function paint(){
    raf = 0; if(!cur || !pt || !cur.isConnected) return;
    const r = cur.getBoundingClientRect(); if(!r.width) return;
    const x = clamp((pt.x - r.left) / r.width - .5, -.5, .5), y = clamp((pt.y - r.top) / r.height - .5, -.5, .5), m = maxDeg(cur);
    cur.style.transition = 'transform .15s ease-out';
    cur.style.transform = `perspective(900px) rotateX(${(-y * m).toFixed(2)}deg) rotateY(${(x * m).toFixed(2)}deg)`;
  }
  function release(el){
    if(!el) return;
    el.style.transition = 'transform .5s cubic-bezier(.2,.9,.25,1.15)'; el.style.transform = '';
    setTimeout(() => { if(el !== cur) el.style.transition = ''; }, 520);
  }
  document.addEventListener('pointermove', e => {
    if(off() || e.pointerType !== 'mouse') return;
    const el = e.target.closest?.(TILT) || null;
    if(el !== cur){ release(cur); cur = el; }
    if(!el) return;
    pt = {x: e.clientX, y: e.clientY}; raf ||= requestAnimationFrame(paint);
  }, {passive: true});
  document.addEventListener('mouseleave', () => { release(cur); cur = null; });

  /* ---------- 2 + 3 + 4: react to what each render changed ---------- */
  const status = new Map();   // booking id → last status seen in the data
  const fold = new Set(), turn = new Set();   // waiting for their row / pill to be on screen
  let loaded = false, hadStats = false;
  function scan(){
    const app = document.getElementById('app'); if(!app) return;
    const list = typeof P === 'object' && Array.isArray(P.bookings) ? P.bookings : null;
    if(list){
      for(const b of list){
        const before = status.get(b.id);
        if(loaded && before === undefined) fold.add(b.id);
        else if(before !== undefined && before !== b.status) turn.add(b.id);
        status.set(b.id, b.status);
      }
      loaded = true;
    }
    if(!off()){
      app.querySelectorAll('.row[data-bid]').forEach(el => { if(fold.delete(el.dataset.bid)) replay(el, 'd3-fold'); });
      app.querySelectorAll('.pill[data-bid]').forEach(el => { if(turn.has(el.dataset.bid)) replay(el, 'd3-turn'); });
      turn.clear();
    } else { fold.clear(); turn.clear(); }
    // statistics: rise in once, when the tab is opened
    const stats = app.querySelector('.kpis');
    if(stats && !hadStats && !off()){
      app.querySelectorAll('.kpi,.sx-card').forEach((el, i) => { el.style.setProperty('--d3i', i); replay(el, 'd3-rise'); });
      app.querySelectorAll('.bars .bar i').forEach((el, i) => { el.style.setProperty('--d3i', i); replay(el, 'd3-grow'); });
    }
    hadStats = !!stats;
  }
  const mo = new MutationObserver(() => scan());
  const start = () => { const app = document.getElementById('app'); if(!app) return; scan(); mo.observe(app, {childList: true, subtree: true}); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
