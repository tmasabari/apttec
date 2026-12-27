/* Precache complete content-addressed releases; activation waits for old clients. */
const RELEASE='a59a4be4f9d2aeccbcd5996675cdbb2a9be0e903cd59ebba5ad92508eeca1a19';
const ASSETS={"app.js":"d7586d5dc0ab4ec3bcc0f7aea6812675b8002bb17df787844fc8b8eff2a883a2","core.js":"4a380c46fd189fa4078f7e10fb0628e72271d88682b15895b8ce7d48ed27fa0e","data/lessons.json":"df20099c6efd880c865487a6017b5b70431b6e1927621e082d2490ec2096a62e","icons/icon-192.png":"d7781572a3d74f7bd9e075679e7473cc492ae0a4dc0bfab07aeba7ec5666cf4f","icons/icon-512.png":"cb9c11fa808b17bfac34f37c17ffc0164d5670213519fc73d0aa69b478b53b34","icons/icon.svg":"a5fbbc7277663f79c73c8c9223585137ba65b8d9fe2bb036a8e7719d33a4e2d2","index.html":"1066775d931725b4dcf19f492b0d2b876674442c6815bba97f1719b921903b6a","manifest.webmanifest":"110c8e30f87dbeafc04af29291f2f6856b2d00d5decede7739ffa801c10e532e","styles.css":"7724e16fd15de08b9c7d03dfa8a6de981926e1ced50f5c00f0408e6d859fea61"};
const PREFIX='spoken-en-'+self.registration.scope+'-';
const CACHE=PREFIX+RELEASE;
const url=path=>new URL(path,self.registration.scope).href;
const clips=data=>data.topics.flatMap(t=>t.cards.filter(c=>c.audio).map(c=>[c.audio,c.audioSha256]));
async function complete(cache){
  if(!cache||!(await Promise.all([...Object.keys(ASSETS),''].map(p=>cache.match(url(p))))).every(Boolean))return false;
  const data=await (await cache.match(url('data/lessons.json'))).json();
  return (await Promise.all(clips(data).map(([p])=>cache.match(url(p))))).every(Boolean);
}
async function cacheRelease(){
  const existing=await caches.open(CACHE);if(await complete(existing))return true;
  // Verify every response before writing anything. A failed update cannot delete the active release.
  const checked=async ([path,hex])=>{
    const response=await fetch(url(path),{cache:'reload'});
    if(!response.ok||response.redirected)throw new Error('Precache failed: '+path);
    const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
    if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')!==hex)throw new Error('Integrity mismatch: '+path);
    return [path,response];
  };
  const entries=await Promise.all(Object.entries(ASSETS).map(checked));
  const data=await entries.find(([p])=>p==='data/lessons.json')[1].clone().json();
  // Limit parallel audio fetches on mobile; keep all verified responses before writing.
  const audio=clips(data);
  for(let i=0;i<audio.length;i+=12)entries.push(...await Promise.all(audio.slice(i,i+12).map(checked)));
  const index=entries.find(([p])=>p==='index.html')[1].clone();
  await Promise.all([...entries,['',index]].map(([path,response])=>existing.put(url(path),response)));
  return complete(existing);
}
async function isComplete(){return complete(await caches.open(CACHE));}
self.addEventListener('install',event=>event.waitUntil(cacheRelease().then(ok=>{if(!ok)throw new Error('Incomplete release');})));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  if(!await isComplete())throw new Error('Incomplete release');
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const requested=new URL(event.request.url);if(event.request.method!=='GET'||!requested.href.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE),cached=await cache.match(event.request);if(cached)return cached;
    try{return await fetch(event.request);}catch{return new Response('Offline: resource unavailable',{status:503,headers:{'Content-Type':'text/plain'}});}
  })());
});
self.addEventListener('message',event=>{
  if(!['CACHE_STATUS','RETRY_CACHE'].includes(event.data?.type))return;
  event.waitUntil((event.data.type==='RETRY_CACHE'?cacheRelease():isComplete()).then(ready=>event.ports[0]?.postMessage({ready})).catch(()=>event.ports[0]?.postMessage({ready:false})));
});
