/* 오프라인용 서비스 워커. build.py가 VER을 채워 sw.js로 쓴다.
   앱 파일은 네트워크를 먼저 시도하고(새 버전이 바로 들어오게), 안 되면 저장해 둔 것을 쓴다. 글꼴은 저장본을 먼저 쓴다 */
const VER='72b57cfe4e',C='capsule-'+VER,APP=['./','index.html','worklet.js','manifest.webmanifest','icons/icon180.png','icons/icon192.png','icons/icon512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(APP)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('capsule-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin){e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));}return res;}).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match('index.html'))));return;}
 if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open(C+'-f').then(c=>c.match(r).then(x=>x||fetch(r).then(res=>{c.put(r,res.clone());return res;}))));}});
