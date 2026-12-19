const CACHE_NAME = "audiologia-shell-v7";
const APP_SHELL = [
  "./",
  "./index.html",
  "./audiogram.html",
  "./manifest.webmanifest",
  "./assets/audiologia-icon.svg",
  "./js/audiology-core.js",
  "./js/session-quality.js",
  "./js/audiogram-classification.js",
  "./js/audiometric-staircase.js",
  "./js/clinical-readiness.js",
  "./js/session-history.js",
  "./js/ambient-noise.js",
  "./js/report-builder.js",
  "./js/whatsapp-share.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          const cacheKey = url.pathname.endsWith("audiogram.html") ? "./audiogram.html" : "./index.html";
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
        }
        return response;
      }).catch(() => {
        const fallback = url.pathname.endsWith("audiogram.html") ? "./audiogram.html" : "./index.html";
        return caches.match(request).then((cached) => cached || caches.match(fallback));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
