const C = 'yawmiyati-1.8', CORE = ["./","index.html","manifest.webmanifest","studio.html","ai.js","app.js","cfgxlsx.js","defaults.js","docx-preview.min.js","docx.iife.js","emblem.jpg","hdr-ar.jpg","hdr-en.jpg","icon-180.png","icon-192.png","icon-512.png","jszip.min.js","xlsx.mini.min.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    if (res.ok && u.pathname.includes('/ai/')) { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return res; })));
});
