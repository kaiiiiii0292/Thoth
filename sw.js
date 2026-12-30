const CACHE_NAME = "offline-vision-shell-v4";
const TRANSFORMERS_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
const APP_SHELL = ["./", "./index.html", "./manifest.json", "./thoth-logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);

    try {
      const response = await fetch(TRANSFORMERS_URL, { mode: "cors" });
      if (response.ok) await cache.put(TRANSFORMERS_URL, response);
    } catch (error) {
      console.warn("Transformers.js CDN entry was not cached during installation.", error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith("offline-vision-shell-") && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const requestUrl = new URL(event.request.url);
  const isAppShellRequest = requestUrl.origin === self.location.origin;
  const isTransformersEntry = event.request.url === TRANSFORMERS_URL;

  if (!isAppShellRequest && !isTransformersEntry) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    if (isAppShellRequest) {
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone());
        return response;
      } catch (error) {
        const cachedResponse = await cache.match(event.request);
        if (cachedResponse) return cachedResponse;
        throw error;
      }
    }

    const cachedResponse = await cache.match(event.request);
    if (cachedResponse) return cachedResponse;

    const response = await fetch(event.request);
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  })());
});
