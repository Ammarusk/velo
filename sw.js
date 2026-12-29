const C="velo-7.5";
const KEEP=[C,"velo-offline-v1"]; // offline level downloads must survive updates
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","version.json"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>KEEP.indexOf(k)<0).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin) return;
  if(u.search.includes("velo-check")) return; // update check always network
  if(u.search.includes("velo-update")){
    // explicit update: network first AND write the fresh page to cache,
    // so the next plain open does not fall back to the old version
    e.respondWith(fetch(e.request).then(r=>{
      if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put("index.html",copy));}
      return r;
    }).catch(()=>caches.open(C).then(c=>c.match("index.html"))));
    return;
  }
  if(u.pathname.endsWith(".ogg")||u.pathname.includes("/assets/")){
    if(e.request.headers.has("range")) return; // 206 partials cannot be cached
    e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;const r=await fetch(e.request);if(r.ok&&r.status===200)c.put(e.request,r.clone());return r;}));
    return;
  }
  // page: cache first for instant open, refresh in background
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match("index.html");
    const net=fetch(e.request).then(r=>{if(r.ok)c.put("index.html",r.clone());return r;}).catch(()=>hit);
    return hit||net;
  }));
});
