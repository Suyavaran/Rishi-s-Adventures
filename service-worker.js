/* Rishi's Adventure service worker.
 * This file is a TEMPLATE: `vite build` writes dist/service-worker.js with the
 * cache version and the precache list filled in (see vite.config.js).
 * Strategy: precache everything at install, cache-first at runtime, old caches
 * removed on activate. Save games live in IndexedDB and are never touched here.
 */
const CACHE_VERSION = '__CACHE_VERSION__';
const PRECACHE = '__PRECACHE_MANIFEST__';
const CACHE_PREFIX = 'rishis-adventure-';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const opts = { ignoreSearch: true, ignoreVary: true };
        const cached = (await cache.match('./index.html', opts)) || (await cache.match('./', opts));
        if (cached) return cached;
        return fetch(req);
      }),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      // ignoreVary: module scripts and crossorigin stylesheets carry an Origin
      // header that the precache request did not, and servers often answer
      // with "Vary: Origin" - without this the precached copy would not match.
      const cached = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
      if (cached) return cached;
      let res;
      try {
        res = await fetch(req);
      } catch (err) {
        const fallback = await cache.match(url.href, { ignoreSearch: true, ignoreVary: true });
        if (fallback) return fallback;
        throw err;
      }
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }),
  );
});

async function precacheStatus() {
  const cache = await caches.open(CACHE_NAME);
  let missing = 0;
  for (const url of PRECACHE) {
    if (!(await cache.match(url, { ignoreVary: true }))) missing++;
  }
  return { type: 'precache-status', version: CACHE_VERSION, total: PRECACHE.length, missing, ready: missing === 0 };
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'precache-status') {
    event.waitUntil(precacheStatus().then((status) => event.source && event.source.postMessage(status)));
  }
});
