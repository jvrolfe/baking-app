// Service worker: lets the app open with no signal (e.g. in the supermarket).
// Strategy: try the network first so you always get the latest version when online,
// and fall back to the last copy we saved when offline.
// Recipes themselves live in IndexedDB on the device, so they're there either way.

const CACHE = "baking-app-v1";

self.addEventListener("install", (event) => {
  // Save the app shell straight away so the very first offline open works.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(["./", "./index.html"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Tidy up caches from older versions of this file.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Keep a copy of everything we load (pages, scripts, styles, icons).
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached ?? caches.match("./index.html")),
      ),
  );
});
