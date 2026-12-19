// Pawly Partner service worker: installable app that opens instantly.
// Network first (a reception screen must show fresh data), cache as offline fallback.
const CACHE = 'pawly-partner-v20';
const SHELL = ['./', './index.html', './partner.css', './i18n.js', './partner.js', './depth.js', '../config.js', '../errors.js', '../species.js', '../icons.js', '../ask.js', '../vendor/sentry.min.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pawly-partner-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});

// push from the server (supabase/partner_push.sql → send-reminders): a new or cancelled booking, also when Partner is closed
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Pawly Partner', { body: d.body || '', tag: d.tag || 'pawly-partner', icon: 'icon-192.png', badge: 'icon-192.png', renotify: true }));
});

// clicking a booking notification opens Partner on that booking (tags: 'booking-<id>' local, 'pawly-p|<id>|new' from the server)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tag = e.notification.tag || '';
  const id = tag.startsWith('pawly-p|') ? tag.split('|')[1] : tag.startsWith('booking-') ? tag.slice(8) : '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.includes('/partner/'));
    if (w) { if (id) w.postMessage({ open: id }); return w.focus(); }
    return self.clients.openWindow(id ? './?b=' + encodeURIComponent(id) : './');
  }));
});
