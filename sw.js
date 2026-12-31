const C="velo-10.4";
const OFF="velo-offline-v1"; // sprites survive updates in here
const KEEP=[C,OFF];
const PRECACHE=["./","index.html","version.json","assets/app-icon.jpg",
 "assets/fonts/plex-ar-400-arabic.woff2","assets/fonts/plex-ar-400-latin.woff2",
 "assets/fonts/plex-ar-500-arabic.woff2","assets/fonts/plex-ar-500-latin.woff2",
 "assets/fonts/plex-ar-600-arabic.woff2","assets/fonts/plex-ar-600-latin.woff2",
 "assets/fonts/plex-ar-700-arabic.woff2","assets/fonts/plex-ar-700-latin.woff2",
 "assets/firebase/firebase-app-compat.js","assets/firebase/firebase-auth-compat.js",
 "assets/firebase/firebase-firestore-compat.js"];
self.addEventListener("install",e=>{e.waitUntil(
  caches.open(C).then(c=>Promise.allSettled(PRECACHE.map(u=>c.add(u))))
  .then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys()
  .then(ks=>Promise.all(ks.filter(k=>KEEP.indexOf(k)<0).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin) return;
  if(u.search.includes("velo-check")) return; // update check always network
  if(u.search.includes("velo-update")){
    e.respondWith(fetch(e.request).then(r=>{
      if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put("index.html",copy));}
      return r;
    }).catch(()=>caches.open(C).then(c=>c.match("index.html"))));
    return;
  }
  if(u.pathname.endsWith(".ogg")){
    /* 1.035 offline audio: audio elements send Range requests, and the
       old worker let every range request straight through to the network
       without caching, so no sprite was ever stored and offline playback
       on the web failed silently. Now the full sprite is cached once in
       the offline cache (which survives app updates) and range requests
       are answered with a 206 slice of the cached file. */
    e.respondWith((async()=>{
      const cache=await caches.open(OFF);
      let hit=await cache.match(u.pathname);
      if(!hit){
        const r=await fetch(u.pathname);
        if(!(r.ok&&r.status===200)) return r;
        await cache.put(u.pathname,r.clone());
        hit=await cache.match(u.pathname);
      }
      const range=e.request.headers.get("range");
      if(!range) return hit;
      const buf=await hit.arrayBuffer();
      const m=/bytes=(\d*)-(\d*)/.exec(range);
      let start=m&&m[1]?parseInt(m[1],10):0;
      let end=m&&m[2]?parseInt(m[2],10):buf.byteLength-1;
      if(m&&!m[1]&&m[2]){start=Math.max(0,buf.byteLength-parseInt(m[2],10));end=buf.byteLength-1;}
      end=Math.min(end,buf.byteLength-1);
      if(start>end||start>=buf.byteLength)
        return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+buf.byteLength}});
      return new Response(buf.slice(start,end+1),{status:206,headers:{
        "Content-Type":"audio/ogg","Accept-Ranges":"bytes",
        "Content-Range":"bytes "+start+"-"+end+"/"+buf.byteLength,
        "Content-Length":String(end-start+1)}});
    })());
    return;
  }
  if(u.pathname.includes("/assets/")){
    if(e.request.headers.has("range")) return;
    e.respondWith(caches.open(C).then(async c=>{
      const hit=await c.match(e.request,{ignoreSearch:true});
      if(hit)return hit;
      const r=await fetch(e.request);
      if(r.ok&&r.status===200)c.put(e.request,r.clone());
      return r;}));
    return;
  }
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match("index.html");
    const net=fetch(e.request).then(r=>{if(r.ok)c.put("index.html",r.clone());return r;}).catch(()=>hit);
    return hit||net;
  }));
});
