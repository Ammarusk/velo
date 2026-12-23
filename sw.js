const C="velo-6.6";
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","version.json"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin) return;
  if(u.search.includes("velo-check")||u.search.includes("velo-update")) return; // update check always network
  if(u.pathname.endsWith(".ogg")||u.pathname.includes("/assets/")){
    e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r;}));
    return;
  }
  // page: cache first for instant open, refresh in background
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match("index.html");
    const net=fetch(e.request).then(r=>{if(r.ok)c.put("index.html",r.clone());return r;}).catch(()=>hit);
    return hit||net;
  }));
});
