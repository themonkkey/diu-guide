const V = 'diuguide-v1', TILES = 'diuguide-tiles';
const CORE = ["./", "index.html", "style.css", "ui.js", "data.js", "geo.js", "routes.js", "planner.js", "map-art.js", "scene.js", "count.js", "lib/leaflet.js", "lib/leaflet.css", "lib/marcellus.woff2", "lib/hanken.woff2", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async ks => {
    const old = ks.filter(k => k.startsWith('diuguide-') && k !== V && k !== TILES);   // other apps share this address: never touch their caches
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // an older version is on screen: reload it once so the new one shows (not awaited, or it would block itself)
    if (old.length) self.clients.matchAll({type: 'window'}).then(cs => cs.forEach(c => c.navigate(c.url).catch(() => {})));
  }));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname.endsWith('tile.openstreetmap.org')) {
    // map tiles: cache as you browse, so map works offline later
    e.respondWith(caches.open(TILES).then(c => c.match(e.request).then(hit => hit ||
      fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // app shell: cached copy first (fast on weak signal), refresh in background
  const fresh = fetch(e.request.url, {cache: 'no-cache'}).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(V).then(c => c.match(e.request, {ignoreSearch: true})).then(hit => hit || fresh));
});
