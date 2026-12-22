// Service worker: guarda la app al instalar y responde desde la caché (funciona sin conexión).
// Para publicar una versión nueva: cambia VERSION, sube los archivos y toca "Actualizar" en la app.
const VERSION = 'entreno-2.0.0';
const ARCHIVOS = ['./', 'index.html', 'css/app.css', 'js/datos.js', 'js/reglas.js', 'js/app.js', 'data/dibujos.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('entreno-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
