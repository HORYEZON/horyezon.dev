/*
 * public/sw.js — horyezon.dev's service worker (registered by
 * components/pwa/PwaRegister.tsx, production only). Ported from kalamari.arts.
 *
 * What it does, and only this:
 *   - Pages (navigations): network first. Online, a visitor always gets the
 *     page fresh from the server, so an admin's change shows exactly as it
 *     does without the app. A copy is kept so a page they've opened before
 *     still opens offline; a page they haven't gets /offline.html.
 *   - /_next/static/*: cache first. Those files are content-hashed and never
 *     change under the same name, so serving them from the cache is always
 *     right, and it's what lets a kept page run offline.
 * Everything else (the API, the admin, sign-in, uploads, other sites' files
 * such as R2 media) goes straight to the network, untouched.
 *
 * Bump VERSION to drop every kept copy on the next visit.
 */
const VERSION = "v1";
const PREFIX = "hz-";
const STATIC_CACHE = `${PREFIX}static-${VERSION}`;
const PAGE_CACHE = `${PREFIX}pages-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const MAX_PAGES = 40;
const MAX_STATIC = 400;

// Pages never kept: the admin and its sign-in. Offline they get the offline page.
const PRIVATE_PAGES = [/^\/admin(\/|$)/];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [STATIC_CACHE, PAGE_CACHE];
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && !keep.includes(key)) await caches.delete(key);
      }
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === "navigate") {
    const keep = !PRIVATE_PAGES.some((re) => re.test(url.pathname));
    event.respondWith(networkFirstPage(event, keep));
  }
});

async function networkFirstPage(event, keep) {
  const request = event.request;
  try {
    const response = (await event.preloadResponse) || (await fetch(request));
    if (keep && response.ok && response.type === "basic" && !response.redirected) {
      const copy = response.clone();
      event.waitUntil(putAndTrim(PAGE_CACHE, request, copy, MAX_PAGES));
    }
    return response;
  } catch (error) {
    if (keep) {
      const cached = await caches.match(request, { cacheName: PAGE_CACHE });
      if (cached) return cached;
    }
    const offline = await caches.match(OFFLINE_URL, { cacheName: STATIC_CACHE });
    if (offline) return offline;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    putAndTrim(STATIC_CACHE, request, response.clone(), MAX_STATIC).catch(() => {});
  }
  return response;
}

/** Store a copy, then let go of the oldest entries past `max` (keys come oldest first). */
async function putAndTrim(cacheName, request, response, max) {
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) {
    // Never trim the offline page itself.
    if (new URL(keys[i].url).pathname === OFFLINE_URL) continue;
    await cache.delete(keys[i]);
  }
}
