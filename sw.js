const CACHE_NAME = 'shayawatch-v4';
const FILES_TO_CACHE = ['/', '/index.html', '/manifest.json', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_CACHE)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => { if(k!==CACHE_NAME) return caches.delete(k); }))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if(e.request.url.includes('/api/')){ e.respondWith(fetch(e.request)); return; }
  if(e.request.url.endsWith('/') || e.request.url.endsWith('/index.html')){
    e.respondWith(fetch(e.request).then((res)=>{ const copy=res.clone(); caches.open(CACHE_NAME).then((c)=>c.put(e.request,copy)); return res; }).catch(()=>caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((cached)=>cached||fetch(e.request)));
});
