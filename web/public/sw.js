// Service worker de la aplicación instalada. Solo guarda la página "sin conexión": nunca datos ni pantallas,
// así nadie ve un brochure o una ficha vieja. Al cambiar este archivo, subir VERSION.
const VERSION = "v1";
const CACHE = `lanuit-${VERSION}`;
const OFFLINE = "/sin-conexion.html";
const OFFLINE_FILES = [OFFLINE, "/app/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(OFFLINE_FILES.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("lanuit-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // El ícono de la página sin conexión.
  if (url.pathname === "/app/icon-192.png") {
    event.respondWith(fetch(request).catch(() => caches.match(request)));
    return;
  }
  // Solo las pantallas de la plataforma. El link del cliente, la vista de impresión y la API van directo a la red.
  if (request.mode !== "navigate" || /^\/(b|print|api)\//.test(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
});
