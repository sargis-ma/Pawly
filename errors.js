/* Pawly error tracking (Sentry). Used by both apps: Pawly (/) and Pawly Partner (/partner/) and Pawly Admin (/admin/).
 * Turned on by `sentryDsn` in config.js; empty → nothing is loaded or sent.
 * What is sent: the error text, where in the code it happened, browser/OS, which screen (no ?query or #hash).
 * What is NOT sent: names, e-mails, phones, pet data, IP address, login tokens, console text.
 * Noise is dropped: lost internet, browser extensions, permission prompts, known harmless browser messages.
 * Test: open the app with ?sentry-test at the end of the address → one test error goes to Sentry. */
(function(){
  const CFG = window.PAWLY_CONFIG || {};
  const dsn = CFG.sentryDsn;
  if(!dsn || location.protocol === 'file:') return;                    // off, or opened from a file
  const test = /[?&]sentry-test\b/.test(location.search);
  const local = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
  if(local && !test) return;                                            // don't report while developing on a computer

  const APP = /\/partner\//.test(location.pathname) ? 'partner' : /\/admin\//.test(location.pathname) ? 'admin' : 'pawly';
  const LIMIT = 20;                                                     // at most 20 reports per visit (protects the free quota)
  let sent = 0;

  // things that are not bugs in Pawly
  const IGNORE = [
    /ResizeObserver loop/i, /^Script error\.?$/i,
    /Failed to fetch/i, /Load failed/i, /NetworkError/i, /Network request failed/i, /network connection was lost/i,
    /Internet connection appears to be offline/i, /The request timed out/i, /ERR_INTERNET_DISCONNECTED/i, /fetch failed/i,
    /AbortError/i, /The (user aborted|operation was aborted)/i, /NotAllowedError/i,
    /^conflict$/,                                                       // normal: data changed on another device, sync retries
    // expected answers already shown to the person (wrong password, slot taken, out of stock…)
    /^(pendingExists|samePw|weakPw|clientsOnly|exists|badLogin|notConfirmed|rate|auth|state|dup|self|tooMany|unavailable|tooFar|slotTaken|closed|timePassed|stock|minOrder|own|gone)$/,
    /Invalid login credentials/i, /Email not confirmed/i, /User already registered/i, /rate limit/i,
    /Неверная почта|Почта не подтверждена|Подождите минуту/,
    /Loading chunk/i, /Importing a module script failed/i
  ];

  // remove anything that looks like personal data from a text
  const scrub = s => typeof s !== 'string' ? s : s
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\+?\d[\d\s()-]{7,}\d/g, '[number]');
  const cleanUrl = u => { if(typeof u !== 'string') return u; try { const x = new URL(u, location.href); return x.origin + x.pathname; } catch(e){ return u.split(/[?#]/)[0]; } };

  function beforeSend(ev){
    if(sent >= LIMIT) return null;
    delete ev.user; delete ev.server_name; delete ev.extra;
    if(ev.request){ ev.request = { url: cleanUrl(ev.request.url), headers: { 'User-Agent': (ev.request.headers || {})['User-Agent'] } }; }
    ev.message = scrub(ev.message);
    if(ev.logentry) ev.logentry.message = scrub(ev.logentry.message);
    (ev.exception?.values || []).forEach(x => {
      x.value = scrub(x.value);
      (x.stacktrace?.frames || []).forEach(f => { f.abs_path = cleanUrl(f.abs_path); f.filename = cleanUrl(f.filename); delete f.vars; });
    });
    const all = [ev.message, ...(ev.exception?.values || []).map(x => x.value)].filter(Boolean).join(' ');
    if(IGNORE.some(r => r.test(all))) return null;
    sent++;
    return ev;
  }
  function beforeBreadcrumb(b){
    if(b.category === 'console') return null;                           // console text may hold personal data
    if(b.data){
      ['url', 'from', 'to'].forEach(k => { if(b.data[k]) b.data[k] = cleanUrl(b.data[k]); });
    }
    b.message = scrub(b.message);
    return b;
  }

  // catch errors that happen while the library is still loading, then hand them over
  const early = [];
  const onErr = e => early.push(e.error || e.message);
  const onRej = e => early.push(e.reason);
  addEventListener('error', onErr); addEventListener('unhandledrejection', onRej);

  // problems the app already catches and logs (console.error / console.warn with an Error) are reported too
  const asError = a => a instanceof Error ? a : (a && typeof a === 'object' && typeof a.message === 'string' ? Object.assign(new Error(a.message), { name: a.name || 'ServerError' }) : null);
  ['error', 'warn'].forEach(level => {
    const orig = console[level];
    console[level] = function(...args){
      try {
        const err = args.map(asError).find(Boolean);
        if(err){
          const where = args.find(a => typeof a === 'string');
          if(window.Sentry?.captureException) window.Sentry.captureException(err, { level: level === 'warn' ? 'warning' : 'error', tags: { handled: 'yes' }, contexts: where ? { pawly: { where: scrub(where) } } : undefined });
          else early.push(err);
        }
      } catch(e){}
      return orig.apply(this, args);
    };
  });

  const me = document.currentScript && document.currentScript.src || location.href;
  const s = document.createElement('script');
  s.src = new URL('vendor/sentry.min.js?v=11.24.0', me).href;
  s.async = true;
  s.onload = () => {
    const S = window.Sentry; if(!S) return;
    S.init({
      dsn,
      environment: local ? 'test' : 'production',
      sendDefaultPii: false,
      maxBreadcrumbs: 30,
      allowUrls: [location.origin, /cdn\.jsdelivr\.net\/npm\/@supabase/],     // only Pawly's own files (+ Supabase library), not extensions
      ignoreErrors: IGNORE,
      integrations: def => def.filter(i => i.name !== 'Breadcrumbs').concat(S.breadcrumbsIntegration({ console: false })),
      beforeSend, beforeBreadcrumb
    });
    S.setTag('app', APP);
    S.setTag('lang', (document.documentElement.lang || '').slice(0, 2));
    removeEventListener('error', onErr); removeEventListener('unhandledrejection', onRej);
    early.splice(0).forEach(e => S.captureException(e instanceof Error ? e : new Error(scrub(String(e)))));
    if(test) setTimeout(() => { throw new Error(`Pawly test error (${APP}) — Sentry works`); }, 300);
  };
  document.head.appendChild(s);
})();
