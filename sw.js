/* The Living Library: keeps the library's own files on the device so it opens fast, even on a weak connection.
   It only handles the library's files at the top of the site. The books' own folders are left alone. */
const CACHE = 'living-library-v15';
const CORE = ['./', 'index.html', 'app.js', 'scene.js', 'sound.js', 'books.js', 'wisdom.js', 'firebase-config.js', 'manifest.webmanifest', 'vendor/three.module.min.js', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
const ROOT = new URL('./', self.location).pathname;
const MINE = p => p === ROOT || /^[^/]+\.(html|js|json|webmanifest|jpg|png)$/.test(p.slice(ROOT.length)) || /^(vendor|fonts|icons|guide)\//.test(p.slice(ROOT.length));
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(ROOT) || !MINE(u.pathname) || u.pathname.endsWith('sw.js')) return;
  const page = e.request.mode === 'navigate' || u.pathname === ROOT || u.pathname.endsWith('.html');
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: page });
    const net = fetch(e.request).then(r => { if (r.ok && r.type === 'basic') c.put(e.request, r.clone()); return r; });
    if (page) return net.catch(() => hit || c.match('index.html'));
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
