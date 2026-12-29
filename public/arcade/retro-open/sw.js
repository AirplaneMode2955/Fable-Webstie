/* Retro Open, offline. Only looks after this folder. The shared board (/api) always goes to the network.
   The page itself is fetched fresh whenever there is signal, so a new version shows up without touching this file. */
const CACHE = 'retro-open-1';
const PAGE = new URL('index.html', self.registration.scope).href;
const FILES = ['index.html', 'manifest.webmanifest', 'fonts/press-start-2p.woff2', 'fonts/vt323.woff2', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('retro-open-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* fresh page if it arrives within three seconds, otherwise the saved one. A slow answer still updates the saved copy. */
async function page(req, e) {
  const cache = await caches.open(CACHE);
  const net = fetch(req, { cache: 'no-cache' }).then(async r => {
    if (r.ok && !r.redirected) await cache.put(PAGE, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const slow = new Promise(go => setTimeout(go, 3000));
  const first = await Promise.race([net.catch(() => null), slow]);
  if (first && first.ok) return first;
  return (await cache.match(PAGE)) || net;
}
async function file(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  if (u.origin + u.pathname === PAGE) e.respondWith(page(e.request, e));
  else e.respondWith(file(e.request));
});
