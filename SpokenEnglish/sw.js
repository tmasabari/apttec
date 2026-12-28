const RELEASE='3b14b6f1ebc7a70abdd286e82bc6ebea5d0c5e1f1507ae6545315c62f005b8e6';
const ASSETS={"app.js":"/08BPav6NcwEMv0Da3P1aVIBgmcSgEaHcuXNdJbnsZI=","icons/icon-192.png":"13gVcqPXT3vZ4HVnnnRzzEkq4KTcC/qweuun7FZmz08=","icons/icon-512.png":"y5wR+oCLF7+sNPN8F//AFk1WcCE1Gfxz0KpptHi1OzQ=","icons/icon.svg":"pfu8cndmP3nHPIySI1hRN7pluNn+K7A2qOdxnTOk4tI=","index.html":"fK/Mnr8gb0Ae97JZOhZQUf6TYYgoKsHj5XZLGZnqNnU=","manifest.webmanifest":"b6bd4CrBzPFE4r6ky8XSakta0B0g8JtI+JL1R0JJuUM=","packs.js":"sprfEYMQayXdpHDcK00OHew1Pa0QTKQi+szfP4imkqs=","packs/catalog.json":"CR20vvfdV7Z0POl3T9fTOoc5ZfMZMunQxtJy7sGpdro=","packs/overlays/en-IN--zh-Hans-CN.json":"WIqDNjPhQ5dk3iYwSYN5kp92TdC6KYystp2MfRifNZ0=","packs/overlays/ta-IN--en-IN.json":"77JW6Qwp5ljPFRl7Dy1eo7zRQeVJWvG0nGQbk5go2QA=","packs/targets/en-IN.json":"8hzwUoudkPkvTQIpHkQjow6qQPMuoVQii6ob+/pMKGQ=","packs/targets/zh-Hans-CN.json":"16M9vf35WB/HDGa04UJwfVDWk7Rd+wKVuHRlgAqWTh8=","progress.js":"qWE5KTI64NBgRymPj+Njyzo794WcAg9Gy694NdH0PMg=","state-v2.js":"fBzrx2jh25T/M9S3HzMZuvFpZvPc3y0rijj3XwVHvog=","styles.css":"qIV9+fbLxMhaVUV9CgEsbEzcbXvOvxkHV7tMfOcQPac="};
const PREFIX='spoken-en-'+self.registration.scope+'-',CACHE=PREFIX+RELEASE;
const url=p=>new URL(p,self.registration.scope).href,paths=Object.keys(ASSETS);
const clips=async read=>{
const audio=new Map();
for(const p of paths.filter(p=>p.startsWith('packs/targets/'))){
const target=await (await read(p)).json();
for(const t of target.topics)for(const c of t.cards)if(c.audio)audio.set(c.audio.path,c.audio.sha256);
}
for(const p of paths.filter(p=>/^audio\/[^/]+\.json$/.test(p)))for(const a of Object.values((await (await read(p)).json()).clips))audio.set(a.path,a.sha256);
return [...audio];
};
async function complete(cache){
try{for(const p of [...paths,''])if(!await cache.match(url(p)))return false;
for(const [p] of await clips(p=>cache.match(url(p))))if(!await cache.match(url(p)))return false;return true;
}catch{return false;}
}
async function checked([p,hex]){
const r=await fetch(url(p),{cache:'reload',redirect:'error'});
if(!r.ok||r.redirected)throw Error('Precache failed: '+p);
const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
const b=new Uint8Array(digest);if((hex.length===64?Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''):btoa(String.fromCharCode(...b)))!==hex)throw Error('Integrity mismatch: '+p);
return [p,r];
}
let pending;
async function install(){
const cache=await caches.open(CACHE);if(await complete(cache))return true;
const entries=new Map(await Promise.all(Object.entries(ASSETS).map(checked)));
const audio=await clips(p=>entries.get(p).clone());
for(let i=0;i<audio.length;i+=12)for(const [p,r] of await Promise.all(audio.slice(i,i+12).map(checked)))entries.set(p,r);
entries.set('',entries.get('index.html').clone());
await Promise.all([...entries].map(([p,r])=>cache.put(url(p),r)));
return complete(cache);
}
function cacheRelease(){return pending??=(install().finally(()=>pending=null));}
const ready=async()=>complete(await caches.open(CACHE));
self.addEventListener('install',e=>e.waitUntil(cacheRelease().then(ok=>{if(!ok)throw Error('Incomplete release');})));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
if(!await ready())throw Error('Incomplete release');
for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
e.respondWith((async()=>{const cache=await caches.open(CACHE),r=await cache.match(e.request);if(r)return r;
return new Response('Offline: resource unavailable',{status:503});
})());
});
self.addEventListener('message',e=>{
if(!['CACHE_STATUS','RETRY_CACHE'].includes(e.data?.type))return;
e.waitUntil((e.data.type==='RETRY_CACHE'?cacheRelease():ready()).then(ok=>e.ports[0]?.postMessage({ready:ok})).catch(()=>e.ports[0]?.postMessage({ready:false})));
});
