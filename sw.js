const CACHE = 'nellis-auction-shell-v12';
const assets = ['./','index.html','manifest.json','icon-192.png','icon-512.png'];
const urls = assets.map(path => new URL(path,self.registration.scope).href);

const shell=urls[1];
async function currentApp(requestUrl) {
  const url=new URL(requestUrl);
  url.pathname=new URL(shell).pathname;
  url.searchParams.set('release','scanner10-12');
  const response=await fetch(url.href,{cache:'no-store'});
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
    throw Error('App unavailable');
  }
  const html=await response.clone().text();
  const version=html.match(/name="nellis-scanner" content="(\d+)"/);
  if (!version || Number(version[1])<10) throw Error('Outdated scanner');
  return response;
}

self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const app=await currentApp(shell);
    const cache=await caches.open(CACHE);
    await cache.addAll(urls.slice(2).map(url=>new Request(url,{cache:'reload'})));
    await cache.put(shell,app);
    await self.skipWaiting();
  })());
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
  const isApp = url.href===urls[0] || url.href===shell;
  const key = isApp ? shell : url.href;
  const network = isApp ? currentApp(request.url) : fetch(request,{cache:'reload'});
  event.waitUntil(network.then(response => {
    if (response.ok) {
      const copy = response.clone();
      return caches.open(CACHE).then(cache => cache.put(key,copy));
    }
  }).catch(() => {}));
  event.respondWith(network.catch(async () => (await caches.open(CACHE)).match(key)));
});
