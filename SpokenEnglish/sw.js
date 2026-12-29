const RELEASE='4ea029ed187229c01d46685fe1470300f2b5a774d14695f30cf7cf3391e24169';
const ASSETS={"app.js":"eqZTb0XdLrH0HY6gp0ooUD+unyMNtQEJGuf7CpDxhgY=","credits.html":"pIAf8Q4vaBTErShEVvznXlANOpRX/acyTuFMKhZD1lA=","icons/icon-192.png":"13gVcqPXT3vZ4HVnnnRzzEkq4KTcC/qweuun7FZmz08=","icons/icon-512.png":"y5wR+oCLF7+sNPN8F//AFk1WcCE1Gfxz0KpptHi1OzQ=","icons/icon.svg":"pfu8cndmP3nHPIySI1hRN7pluNn+K7A2qOdxnTOk4tI=","index.html":"hgWtHsymL0QGIC7LYJ6QLbLJJAQuVIhksNF68rnRF1E=","manifest.webmanifest":"b6bd4CrBzPFE4r6ky8XSakta0B0g8JtI+JL1R0JJuUM=","packs.js":"s/5Msxow/X8Qay8KpMak6tfUfO7oDURMQ2Jq/SIEUnA=","packs/catalog.json":"CR20vvfdV7Z0POl3T9fTOoc5ZfMZMunQxtJy7sGpdro=","packs/overlays/en-IN--zh-Hans-CN.json":"WIqDNjPhQ5dk3iYwSYN5kp92TdC6KYystp2MfRifNZ0=","packs/overlays/ta-IN--en-IN.json":"77JW6Qwp5ljPFRl7Dy1eo7zRQeVJWvG0nGQbk5go2QA=","packs/targets/en-IN.json":"8hzwUoudkPkvTQIpHkQjow6qQPMuoVQii6ob+/pMKGQ=","packs/targets/zh-Hans-CN.json":"16M9vf35WB/HDGa04UJwfVDWk7Rd+wKVuHRlgAqWTh8=","packs/ui/ta-IN.json":"Nu1guaWk34e5LDbr3Nx29+BqbkU158wvDdd2L9VdN9g=","progress.js":"qWE5KTI64NBgRymPj+Njyzo794WcAg9Gy694NdH0PMg=","state-v2.js":"fBzrx2jh25T/M9S3HzMZuvFpZvPc3y0rijj3XwVHvog=","styles.css":"UU0TVfZ7AcG/ZKHhRMuVHOJiNHo8oW3X0FB4BGAl2Hg="};
const OPTIONAL={"voice/manager.js":"/ZK9qfmRiAHNmwrEePS+TUeLaWf4/LuYfzCcaDLzM5s=","voice/store.js":"nVjTkmabUK1AFtSqV3ACYZeuWpPcjAbaXG1o+8ZHitg=","voice/registry.js":"L6evrgrpKBCCL8NBakhReZYeL0jpprBoXOkoeYLxI14=","voice/engine.js":"nfJthmjrB1PDecZvW0Y0z1JjSBFrQ08CRCtwXNGvpuI=","voice/registry.json":"ld43mvoun2qxHsb6C0O+tUwZgcxX/e6/ujSk4m9okAc=","voice/notices.txt":"Ucmc0ad3V+I5Ur9saAzTsFHzDZfYLccRCAWhYL2C/Zw="};
const scope=self.registration.scope,PREFIX='spoken-en-'+scope+'-',CACHE=PREFIX+RELEASE,VOICES='spoken-voice-'+scope;
const url=p=>new URL(p,scope).href,paths=Object.keys(ASSETS);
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
try{for(const p of [...paths,'',...(await clips(p=>cache.match(url(p)))).map(a=>a[0])])if(!await cache.match(url(p)))return false;return true;
}catch{return false;}
}
async function checked([p,hex]){
const r=await fetch(url(p),{cache:'reload',redirect:'error'});
if(!r.ok||r.redirected)throw Error('Precache failed: '+p);
const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
const b=new Uint8Array(digest);if((hex.length===64?Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''):btoa(String.fromCharCode(...b)))!==hex)throw Error('Integrity mismatch: '+p);
return [p,r];
}
async function optional(p){
const c=await caches.open(VOICES),key=url(p)+'?v='+OPTIONAL[p];
const cached=await c.match(key);if(cached)return cached;
const [,r]=await checked([p,OPTIONAL[p]]);await c.put(key,r.clone());return r;
}
let pending;
async function install(){
if(await caches.has(VOICES)&&(await (await caches.open(VOICES)).keys()).some(r=>r.url.includes('/voice/engine.js?')))await Promise.all(Object.keys(OPTIONAL).map(optional));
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
const {method,url:href}=e.request;if(method!=='GET'||!href.startsWith(scope))return;
const p=href.slice(scope.length);
if(Object.hasOwn(OPTIONAL,p)){e.respondWith(optional(p).catch(()=>new Response('Voice unavailable',{status:503})));return;}
if(/^voice-assets\/[a-f0-9]{64}$/.test(p))return;
e.respondWith((async()=>{const cache=await caches.open(CACHE),r=await cache.match(e.request);if(r)return r;
return new Response('Offline',{status:503});
})());
});
self.addEventListener('message',e=>{
if(e.data?.type==='ACTIVATE_UPDATE'){e.waitUntil(cacheRelease().then(ok=>ok&&self.skipWaiting()));return;}
const type=e.data?.type;if(!['CACHE_STATUS','RETRY_CACHE'].includes(type))return;
e.waitUntil((type==='RETRY_CACHE'?cacheRelease():ready()).then(ok=>e.ports[0]?.postMessage({ready:ok})).catch(()=>e.ports[0]?.postMessage({ready:false})));
});
