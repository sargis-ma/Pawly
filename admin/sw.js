// Pawly Admin service worker: installable app + push about new master applications.
// Network first (admin numbers must be fresh), cache only as an offline fallback.
const CACHE = 'pawly-admin-v1';
const SHELL = ['./', './index.html', './admin.css', './admin.js', './manifest.webmanifest', '../styles.css', '../config.js', '../errors.js', '../vendor/sentry.min.js', '../icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pawly-admin-') && k !== CACHE).map(k => caches.delete(k))))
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

// push from the server (supabase/admin.sql → send-reminders)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Pawly Admin', { body: d.body || '', tag: d.tag || 'pawly-admin', icon: '../icons/icon-192.png', badge: '../icons/icon-192.png' }));
});
// tapping it opens the «Заявки» tab
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.postMessage({ open: 'apps' }); return w.focus(); }
    return self.clients.openWindow('./?apps');
  }));
});
