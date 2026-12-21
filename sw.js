// تیم قهرمان: حافظه‌ی آفلاین. صفحه همیشه از شبکه (اگر بود) تا نسخه‌ی تازه برسد؛ مدل‌ها، بافت‌ها و کدها از حافظه، و در پس‌زمینه تازه می‌شوند
const C = 'tg-e70d77e-12212208';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));   // نسخه‌ی تازه: حافظه‌ی کهنه پاک
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin || r.url.includes('version.json')) return;
  const page = r.mode === 'navigate' || r.url.endsWith('/') || r.url.endsWith('.html') || r.url.includes('/src/') || r.url.endsWith('.webmanifest');   // کد و صفحه: اول شبکه
  if (page) { e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(C).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r))); return; }
  e.respondWith(caches.open(C).then(async x => {
    const hit = await x.match(r);
    const net = fetch(r).then(res => { if (res.ok) x.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
