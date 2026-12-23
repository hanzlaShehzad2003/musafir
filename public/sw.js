// Keeps the app opening without a connection. Pages come from the network first; built files never change, so cache wins.
const CACHE = 'musafir-1'
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add('/')))
  self.skipWaiting()
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return
  const save = (r) => {
    if (r.ok) {
      const copy = r.clone()
      e.waitUntil(
        caches.open(CACHE).then((c) => c.put(e.request.mode === 'navigate' ? '/' : e.request, copy)),
      )
    }
    return r
  }
  if (e.request.mode === 'navigate')
    e.respondWith(
      fetch(e.request)
        .then(save)
        .catch(() => caches.match('/')),
    )
  else e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(save)))
})
