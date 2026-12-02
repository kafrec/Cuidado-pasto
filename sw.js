/* Service worker: la app funciona sin conexión.
   Si cambias algún archivo, sube también el número de VERSION. */
const VERSION = 'riego-pasto-v7';
const FUENTES = ['fonts.googleapis.com', 'fonts.gstatic.com']; // Poppins: se guarda para uso sin conexión
const ARCHIVOS = [
  './',
  'index.html',
  'styles.css',
  'tema.css',
  'app.js',
  'detalle.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'GET' && FUENTES.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const red = fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copia = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copia)).catch(() => {});
          }
          return res;
        }).catch(() => hit);
        return hit || red;
      })
    );
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Primero la red (siempre la versión más nueva si hay internet); sin conexión
  // o con red muy lenta (más de 4 s), se usa lo guardado.
  const desdeCache = () => caches.match(req, { ignoreSearch: true })
    .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
  const red = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res && res.ok) {
      const copia = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copia)).catch(() => {});
    }
    return res;
  });
  const lento = new Promise((_, rechazar) => setTimeout(rechazar, 4000));
  e.respondWith(Promise.race([red, lento]).catch(desdeCache));
});
