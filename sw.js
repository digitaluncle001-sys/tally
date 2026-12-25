// Lets Akosile open without internet. Fresh files are always tried first, so updates show straight away.
const C='akosile-8',CORE=['./','style.css','app.js','journal.js','manifest.webmanifest','icon-192.png','hanken.woff2','rethink.woff2','manrope.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  // Never keep sign-in routes or Google Drive answers
  const u=new URL(e.request.url);if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r})
    .catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./'):null)||Response.error()))});
