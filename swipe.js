/* Swipe navigation: drag a finger to the right to go back (left = forward, only if the app allows it; Pawly does not).
   Shared by Pawly and Pawly Partner (no app-specific code here).
   SwipeNav.init({ canBack(), canForward(), back(), forward() })
   Rules that keep normal use safe:
   - only one finger, and only a clearly horizontal drag (vertical scrolling is never touched);
   - not on inputs, sliders, maps, or anything marked data-noswipe;
   - a row that scrolls sideways (pet carousel, chips, tiles) keeps the swipe while it can still scroll that way,
     so the swipe only navigates once the row is at its end;
   - in iPhone Safari (not the installed app) the screen edges stay for Safari's own back/forward gesture. */
(function(){
  const STEP = 12;          // px before deciding horizontal vs vertical
  const ARM = 0.22;         // share of screen width (max 110px) needed to navigate
  const FLICK = 0.55;       // px/ms: a fast short flick also counts
  const ua = navigator.userAgent, iOS = /iP(hone|ad|od)/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const SKIP = 'input,textarea,select,[contenteditable=""],[contenteditable="true"],.leaflet-container,[data-noswipe]';
  let api = null, s = null, tip = null;

  function scrollsX(el, dir){   // can el scroll further in the finger's direction? dir>0: finger moves right
    for(; el && el !== document.body && el !== document.documentElement; el = el.parentElement){
      if(el.scrollWidth <= el.clientWidth + 1) continue;
      const ox = getComputedStyle(el).overflowX;
      if(ox !== 'auto' && ox !== 'scroll') continue;
      if(dir > 0 ? el.scrollLeft > 1 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1) return true;
    }
    return false;
  }
  function chip(){
    if(tip) return tip;
    tip = document.createElement('div'); tip.className = 'swipe-tip'; tip.setAttribute('aria-hidden', 'true');
    tip.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
    document.body.appendChild(tip); return tip;
  }
  function hide(){ if(tip){ tip.classList.remove('show', 'armed'); tip.style.transform = ''; } }

  function start(e){
    s = null;
    if(!api || e.touches.length !== 1) return;
    const t = e.touches[0], w = innerWidth;
    if(e.target.closest && e.target.closest(SKIP)) return;
    if(iOS && !standalone && (t.clientX < 24 || t.clientX > w - 24)) return;   // Safari's own edge swipe
    s = {x: t.clientX, y: t.clientY, t: e.timeStamp, target: e.target, dir: 0, dx: 0};
  }
  function move(e){
    if(!s || e.touches.length !== 1){ cancel(); return; }
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if(!s.dir){
      if(Math.abs(dx) < STEP && Math.abs(dy) < STEP) return;
      const dir = dx > 0 ? 1 : -1;
      if(Math.abs(dx) < Math.abs(dy) * 1.6 || scrollsX(s.target, dir) || String(getSelection()) || !(dir > 0 ? api.canBack() : api.canForward())){ s = null; return; }
      s.dir = dir; s.x0 = t.clientX;
      const c = chip(); c.classList.toggle('fwd', dir < 0); c.style.top = Math.min(Math.max(t.clientY, 60), innerHeight - 60) + 'px';
    }
    s.dx = dx;
    const need = Math.min(innerWidth * ARM, 110), p = Math.max(0, Math.min(1, (dx * s.dir) / need));
    tip.classList.add('show'); tip.classList.toggle('armed', p >= 1);
    tip.style.transform = `translateX(${s.dir * (p * 64 - 8)}px) scale(${0.7 + p * 0.3})`;
  }
  function end(e){
    if(!s || !s.dir){ s = null; return; }
    const d = s.dx * s.dir, need = Math.min(innerWidth * ARM, 110), v = d / Math.max(1, e.timeStamp - s.t), dir = s.dir;
    s = null; hide();
    if(d >= need || (d > 50 && v > FLICK)){
      document.documentElement.dataset.swipe = dir > 0 ? 'back' : 'fwd';   // lets CSS slide the new screen in from the right side
      setTimeout(() => { delete document.documentElement.dataset.swipe; }, 320);
      dir > 0 ? api.back() : api.forward();
    }
  }
  function cancel(){ s = null; hide(); }

  window.SwipeNav = {
    init(o){
      api = o;
      addEventListener('touchstart', start, {passive: true});
      addEventListener('touchmove', move, {passive: true});
      addEventListener('touchend', end, {passive: true});
      addEventListener('touchcancel', cancel, {passive: true});
    }
  };
})();
