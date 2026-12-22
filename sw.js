// Pawly service worker: makes the app open instantly and work offline.
// Strategy: serve from cache right away, then refresh the cache from the
// network in the background so the next launch gets the latest version.
const CACHE = 'pawly-v72';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './config.js',
  './errors.js',
  './vendor/sentry.min.js',
  './i18n.js',
  './species.js',
  './icons.js',
  './ask.js',
  './market.js',
  './sync.js',
  './shop.js',
  './swipe.js',
  './welcome.js',
  './community.js',
  './community-life.js',
  './app.js',
  './admin.js',
  './depth.js',
  './manifest.webmanifest',
  './data/places.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never installs stale files
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req, { cache: 'no-cache' }).then(res => {   // always revalidate with the server
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);
    if (cached) { e.waitUntil(fresh); return cached; }
    return fresh;
  }));
});

// push from the server (supabase/functions/send-reminders): show it even when Pawly is closed
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Pawly', { body: d.body || '', tag: d.tag || 'pawly', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }));
});
// tapping a notification opens Pawly (or brings the open window forward)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tag = e.notification.tag || '';
  const admin = tag.startsWith('pawly-a|'), reports = tag.startsWith('pawly-a|c|');   // new master application / community report → admin panel
  const post = tag.startsWith('pawly-c|') ? tag.split('|')[1] : '';               // new comment → that post
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope) && !c.url.includes('/partner/'));
    if (w) { if (admin) w.postMessage({ open: 'admin', tab: reports ? 'reports' : 'apps' }); else if (post) w.postMessage({ open: 'post', id: post }); return w.focus(); }
    return self.clients.openWindow(admin ? (reports ? './?admin=reports' : './?admin') : post ? './?post=' + encodeURIComponent(post) : './');
  }));
});
