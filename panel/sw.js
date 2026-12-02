// Service worker del panel: guarda el armazón para abrirlo sin conexión.
// Nunca toca la API de GitHub: los datos siempre vienen de la red.

const CACHE = 'sd-panel-v23';
const ASSETS = [
  './',
  './index.html',
  './panel.css',
  './panel.js',
  './plan.css',
  './ver-plan.html',
  './ver-plan.js',
  './crypto.js',
  './almacen.js',
  './github.js',
  './config.js',
  './manifest.webmanifest',
  '../assets/js/tema.js',
  '../assets/img/logo-simbolo.png',
  '../assets/img/favicon.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  const url = new URL(peticion.url);

  // Los datos del panel van cifrados por HTTPS a GitHub; no se cachean.
  if (url.hostname === 'api.github.com' || peticion.method !== 'GET') return;

  if (peticion.mode === 'navigate') {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(CACHE).then((cache) => cache.put(peticion, copia)).catch(() => {});
          return respuesta;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  evento.respondWith(
    caches.match(peticion).then((guardada) => guardada || fetch(peticion)),
  );
});
