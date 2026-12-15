// 허브 화면만 캐시합니다. 각 앱(체크리스트·리미테이션·RKSS)은 자기 폴더의 sw.js가 캐시합니다.
const CACHE='sunny-hub-v4';
const FILES=['./','index.html','manifest.webmanifest','logo.png','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('sunny-hub-')&&k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r;})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});

// 인공강우 계획 변경 알림 (맥북 스크립트가 보냄)
self.addEventListener('push',e=>{
  let d={title:'써니앱',body:''};
  try{d=Object.assign(d,e.data.json());}catch(_){try{d.body=e.data.text();}catch(__){}}
  e.waitUntil(self.registration.showNotification(d.title,{body:d.body,icon:'icon-192.png',badge:'icon-192.png',data:{tab:d.tab||'seed'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL('./?tab='+(e.notification.data&&e.notification.data.tab||'seed'),self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){ if(c.url.startsWith(self.registration.scope)){ c.postMessage({tab:'seed'}); return c.focus(); } }
    return clients.openWindow(url);
  }));
});
