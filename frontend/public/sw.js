/* Keeps the app's own screens (never data, never logins) so it still opens with no internet. */
const VERSION = 'pos-shell-v1';

async function precache() {
  const cache = await caches.open(VERSION);
  const res = await fetch('/index.html', { cache: 'no-store' });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put('/index.html', res);
  const urls = Array.from(html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|png|svg|ico|json|woff2?))"/g), (m) => m[1]);
  // Every screen is its own file, only downloaded when first opened: keep them all, so any screen opens with no internet.
  try {
    const manifest = await (await fetch('/asset-manifest.json', { cache: 'no-store' })).json();
    for (const file of Object.values(manifest.files || {})) if (typeof file === 'string' && /\.(js|css)$/.test(file)) urls.push(file);
  } catch { /* the entry files above are still kept */ }
  await Promise.all(Array.from(new Set(urls)).map((u) => cache.add(u).catch(() => undefined)));
}

self.addEventListener('install', (event) => { event.waitUntil(precache().catch(() => undefined).then(() => self.skipWaiting())); });

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function remember(req, res) {
  if (res && res.ok) { const copy = res.clone(); const cache = await caches.open(VERSION); await cache.put(req, copy); }
  return res;
}

/* Leak Guard alerts for a closed app (web push). A screen that is open already shows the alert, so nothing is shown twice. */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.some((w) => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(data.title || 'Leak Guard', { body: data.body || '', tag: data.tag || 'leak-alert', renotify: true });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.length) return windows[0].focus();
    return self.clients.openWindow('/');
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io')) return; // data is never kept here

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => ((res.headers.get('content-type') || '').includes('text/html') ? remember('/index.html', res) : res)).catch(() => caches.match('/index.html').then((hit) => hit || Response.error())),
    );
    return;
  }
  if (url.pathname.startsWith('/static/')) { // file names change with every build, so a saved copy is always right
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => remember(req, res))));
    return;
  }
  event.respondWith(fetch(req).then((res) => remember(req, res)).catch(() => caches.match(req).then((hit) => hit || Response.error())));
});
