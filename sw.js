/* jlpt words. — 오프라인 캐시 */
const V='jlpt-v12',FONT='jlpt-fonts-v1';
const SHELL=['./','index.html','css/app.css','js/data.js','js/app.js','fonts/kr.woff2','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];

self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==FONT).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.hostname==='api.github.com'||u.hostname.endsWith('githubusercontent.com'))return;
  // 웹폰트(BIZ UDMincho): 캐시 우선, 없으면 받아서 저장
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open(FONT).then(async c=>{
      const hit=await c.match(r);if(hit)return hit;
      const res=await fetch(r);if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}));
    return}
  if(u.origin!==location.origin)return;
  // 앱 파일: 네트워크 우선(최신 반영), 실패 시 캐시
  // HTTP 캐시를 거치지 않고 항상 서버에 새 버전 확인
  e.respondWith(fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))))});
