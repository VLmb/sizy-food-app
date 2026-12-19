// The release script injects the exact public files for this build.
const prefix = "sizy-food-shell-";
const cacheName = prefix + RELEASE;
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        ASSETS.map(
          (path) =>
            new Request(path, {
              cache:
                path.startsWith("/_expo/") || path.startsWith("/assets/")
                  ? "force-cache"
                  : "reload",
              credentials: "omit",
            }),
        ),
      );
      // A deploy between fetching sw.js and "/" must not activate a mixed shell.
      const page = await cache.match("/", { ignoreVary: true });
      const bundle = ASSETS.find((path) =>
        path.startsWith("/_expo/static/js/web/index-"),
      );
      if (
        !page ||
        !bundle ||
        !(await page.text()).includes('src="' + bundle + '"')
      )
        throw Error("Inconsistent offline release");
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
      // Always launch the HTML paired with this worker’s precached script.
      // The app checks for a new worker on launch and resume.
      try {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(url.pathname, { ignoreVary: true });
        if (cached) return cached;
      } catch {
        // Cache Storage may be temporarily unavailable on iOS.
      }
      return fetch(req, { cache: "no-store" });
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data !== "FOOD_VERSION") return;
  const path = ASSETS.find((asset) =>
    asset.startsWith("/_expo/static/js/web/index-"),
  );
  if (path)
    event.source?.postMessage({
      type: "FOOD_VERSION",
      bundle: new URL(path, self.location.origin).href,
    });
});
