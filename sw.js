// Service worker: lets the app be installed on a phone and keeps working offline.
// Pages and this site's own files are fetched from the network first, so an online user
// always gets the latest version; the cached copy is only used when the network fails
// or takes more than a few seconds. Requests to other sites are left alone.
const CACHE_PREFIX = 'sedation-form-';
const CACHE = CACHE_PREFIX + 'v3';
// The form does not work without these: if any fails to load, the install fails, the last
// working version is kept, and the browser tries again on the next visit.
const SHELL = [
  "./",
  "index.html",
  "tailwind.bundle.css",
  "fonts/inter.css",
  "style.css",
  "script.js"
];
const OPTIONAL = [
  "sw-register.js",
  "fonts/inter-latin.woff2",
  "fonts/inter-latin-ext.woff2",
  "images/emevidence-logo.png",
  "images/Mallampati.jpg",
  "images/upperlipbitetest.png",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png"
];
const NETWORK_TIMEOUT_MS = 4000;

const fresh = (url) => new Request(url, { cache: 'no-cache' });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map(fresh))
        .then(() => Promise.all(OPTIONAL.map((url) => cache.add(fresh(url)).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

// Other tools can share this address, so only this form's own old caches are removed.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(event) {
  const request = event.request;
  const network = fetch(request);
  // Keep the cached copy up to date whenever the network answers.
  event.waitUntil(network.then((response) => {
    if (response && response.ok) {
      const copy = response.clone();
      return caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
  }).catch(() => {}));
  const cached = () => caches.match(request, { ignoreSearch: request.mode === 'navigate' })
    .then((hit) => hit || (request.mode === 'navigate' ? caches.match('./') : undefined));
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => { if (!settled) { settled = true; fn(value); } };
    const timer = setTimeout(() => {
      cached().then((hit) => { if (hit) finish(resolve, hit); });
    }, NETWORK_TIMEOUT_MS);
    network.then((response) => {
      clearTimeout(timer);
      finish(resolve, response);
    }, () => {
      clearTimeout(timer);
      cached().then((hit) => (hit ? finish(resolve, hit) : finish(reject, new Error('offline'))));
    });
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  if (url.origin === self.location.origin) {
    if (/^\/(\.netlify|api|__)\//.test(url.pathname)) return;
    event.respondWith(networkFirst(event));
  }
});
