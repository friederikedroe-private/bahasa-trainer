/*
  Bahasa Trainer service worker — makes the app work with no network at all.

  Strategy, and why:

  * The page itself is NETWORK-FIRST. When you have signal you always get the
    newest code, so "edit index.html, republish, refresh the phone" keeps working
    exactly as it does over Wi-Fi. When you have no signal you get the cached copy.
    A cache-first worker would be faster by a few hundred milliseconds and would
    also be the classic way to end up staring at last week's app wondering why
    your changes never arrived. Not worth it.

  * Icons and the manifest are CACHE-FIRST. They never really change, and when
    they do, CACHE_VERSION below changes with them.

  * skipWaiting + clients.claim, so a new version takes over on the next load
    instead of waiting for every tab to be closed first.

  Your progress is NOT here. It lives in localStorage under 'bahasaTrainer.v1',
  which no cache eviction and no update to this file can touch.
*/

const CACHE_VERSION = 'bahasa-trainer-v1';   /* distinctive: the origin is shared with other Pages sites */
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      /* one miss must not fail the whole install, so add them individually */
      .then(cache => Promise.all(SHELL.map(url =>
        cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isHtml(request) {
  return request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');
}

self.addEventListener('fetch', event => {
  const request = event.request;

  /* only ever touch our own GET traffic */
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  if (isHtml(request)) {
    /* network first: freshest code when online, cached copy when not */
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then(c => c.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request)
          .then(hit => hit || caches.match('./index.html'))
          .then(hit => hit || new Response(
            '<h1>Offline</h1><p>Open the app once while online, then it works without a connection.</p>',
            { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } }
          )))
    );
    return;
  }

  /* everything else (icons, manifest): cache first, refill in the background */
  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_VERSION).then(c => c.put(request, copy)).catch(() => {});
      }
      return response;
    }))
  );
});
