const CACHE = 'nellis-auction-shell-v3';
const assets = ['./','index.html','manifest.json','icon-192.png','icon-512.png'];
const urls = assets.map(path => new URL(path,self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(urls.map(url => new Request(url,{cache:'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (/^nellis-(auction-shell-)?v\d+$/.test(key) && key !== CACHE) {
        const cache = await caches.open(key);
        for (const request of await cache.keys()) {
          if (request.url.startsWith(self.registration.scope)) await cache.delete(request);
        }
        if (!(await cache.keys()).length) await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  url.search = '';
  if (request.method !== 'GET' || !urls.includes(url.href)) return;
  const key = request.mode === 'navigate' ? urls[1] : url.href;
  const network = fetch(request,{cache:'no-cache'});
  event.waitUntil(network.then(response => {
    if (response.ok) {
      const copy = response.clone();
      return caches.open(CACHE).then(cache => cache.put(key,copy));
    }
  }).catch(() => {}));
  event.respondWith(network.catch(async () => (await caches.open(CACHE)).match(key)));
});
