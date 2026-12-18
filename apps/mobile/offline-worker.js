// The release script injects the exact public files for this build.
const prefix = "sizy-food-shell-";
const cacheName = prefix + RELEASE;
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        ASSETS.map(
          (path) => new Request(path, { cache: "reload", credentials: "omit" }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName)
          await caches.delete(name);
      }
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Never intercept authentication, callbacks, APIs or requests with credentials in the URL.
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    req.headers.has("Authorization") ||
    !ASSETS.includes(url.pathname)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(url.pathname);
      if (url.pathname === "/" && cached) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const response = await fetch(req, { cache: "no-store", signal: controller.signal });
          return response.ok ? response : cached;
        } catch {
          return cached;
        } finally {
          clearTimeout(timer);
        }
      }
      return cached || fetch(req);
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data !== "FOOD_VERSION") return;
  const path = ASSETS.find(asset => asset.startsWith("/_expo/static/js/web/index-"));
  if (path) event.source?.postMessage({
    type: "FOOD_VERSION",
    bundle: new URL(path, self.location.origin).href,
  });
});
