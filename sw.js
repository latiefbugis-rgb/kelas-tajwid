// Service worker: aplikasi bisa dipasang di HP dan tetap terbuka saat offline.
// Alamat github.io dipakai bersama aplikasi lain, jadi hanya simpanan berawalan 'tajwid-' yang dibersihkan.
const CACHE = 'tajwid-v3';
const FILES = ['./', './index.html', './app.js', './format.js', './contoh.js', './config.js', './manifest.json', './icon-192.png', './icon-512.png', './amiri-400.woff2', './amiri-700.woff2', './outfit.woff2', './latar.jpg'];
const SDK = 'https://www.gstatic.com/firebasejs/';
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tajwid-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  const simpan = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(x => x.put(q, c)); } return r; };
  // Huruf dan pustaka Firebase tidak berubah: pakai simpanan dahulu
  if (q.url.startsWith(SDK) || u.pathname.endsWith('.woff2')) return e.respondWith(caches.match(q).then(r => r || fetch(q).then(simpan)));
  if (u.origin !== location.origin) return;
  // Selain itu: versi terbaru dari internet, simpanan bila offline
  e.respondWith(fetch(new Request(q.url, { cache: 'no-cache' })).then(simpan).catch(() => caches.open(CACHE).then(c => c.match(q, { ignoreSearch: true }))));
});
