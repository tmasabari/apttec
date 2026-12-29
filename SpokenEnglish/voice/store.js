/* IndexedDB is separate from release CacheStorage; all mutations are transactional. */
export let dbName=import.meta.url.startsWith('blob:')?null:new URL('../',import.meta.url).href+'voices-v1';
export function configureStore(scope){dbName=new URL(scope).href+'voices-v1';}
export function openStore(factory=globalThis.indexedDB){
  return new Promise((resolve,reject)=>{
    if(!dbName){reject(Error('Voice storage scope missing'));return;}
    const request=factory.open(dbName,1);
    request.onupgradeneeded=()=>{for(const name of ['files','models'])request.result.createObjectStore(name);};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||Error('Voice storage unavailable'));request.onblocked=()=>reject(Error('Voice storage blocked'));
  });
}
export async function readStore(store,key){
  const db=await openStore();
  try{return await new Promise((resolve,reject)=>{
    const r=db.transaction(store).objectStore(store).get(key);
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Voice storage read failed'));
  });}finally{db.close();}
}
export async function listModels(){
  const db=await openStore();
  try{return await new Promise((resolve,reject)=>{
    const r=db.transaction('models').objectStore('models').getAll();
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Voice storage read failed'));
  });}finally{db.close();}
}
// Store plain binary buffers; WebKit can reject persisted Blob records in
// automation/private contexts. Accept legacy Blob records, if present.
const length=value=>value instanceof ArrayBuffer?value.byteLength:value?.size;
const asBuffer=value=>value instanceof ArrayBuffer?value:value.arrayBuffer();
export async function sha256(value){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await asBuffer(value))),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function verified(value,asset){
  if(!(value instanceof Blob||value instanceof ArrayBuffer)||length(value)!==asset.bytes||await sha256(value)!==asset.sha256)throw Error('Voice asset integrity mismatch');
  return value;
}
export async function getAsset(asset){
  const value=await readStore('files',asset.sha256);
  if(!value)throw Error('Voice assets missing; reinstall explicitly');
  return asBuffer(await verified(value,asset));
}
export function modelAssets(model,runtime){return [...runtime.assets,...model.assets];}
export async function planInstall(model,runtime){
  const assets=[...new Map(modelAssets(model,runtime).map(a=>[a.sha256,a])).values()];
  const missing=[];
  for(const asset of assets){
    const value=await readStore('files',asset.sha256);
    if(!(value instanceof ArrayBuffer||value instanceof Blob)||length(value)!==asset.bytes||await sha256(value)!==asset.sha256)missing.push(asset);
  }
  return {assets,missing,bytes:missing.reduce((n,a)=>n+a.bytes,0)};
}
async function download(asset,signal,onProgress){
  if(asset.parts){const parts=[];let done=0;for(const part of asset.parts){parts.push(await download({...part,mime:asset.mime},signal,n=>onProgress(done+n)));done+=part.bytes;}return verified(await new Blob(parts,{type:asset.mime}).arrayBuffer(),asset);}
  const response=await fetch(asset.url,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(!response.ok||!response.body)throw Error('Voice download failed');
  const reader=response.body.getReader(),parts=[];let received=0;
  try{
    for(;;){const {value,done}=await reader.read();if(done)break;received+=value.length;if(received>asset.bytes)throw Error('Voice asset exceeds approved size');parts.push(value);onProgress(received);}
  }finally{await reader.cancel().catch(()=>{});}
  return verified(await new Blob(parts,{type:asset.mime}).arrayBuffer(),asset);
}
// No incomplete install is published; old model and deduplicated engine stay intact.
export async function installModel(model,runtime,{signal,onProgress=()=>{},storage=navigator.storage}={}){
  const {assets,missing,bytes}=await planInstall(model,runtime);
  signal?.throwIfAborted();
  const estimate=await storage?.estimate?.();
  if(estimate?.quota!=null&&estimate?.usage!=null&&estimate.quota-estimate.usage<bytes)throw Error('Insufficient storage for voice');
  const staged=new Map();let completed=0;
  for(const asset of missing){
    signal?.throwIfAborted();
    staged.set(asset.sha256,await download(asset,signal,n=>onProgress(completed+n,bytes)));completed+=asset.bytes;
  }
  signal?.throwIfAborted();
  const db=await openStore();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction(['files','models'],'readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Voice install cancelled'));tx.onerror=e=>reject(e.target?.error||tx.error||Error('Voice storage transaction failed'));
    const cancel=()=>{try{tx.abort();}catch{}};
    signal?.addEventListener('abort',cancel,{once:true});
    tx.addEventListener('complete',()=>signal?.removeEventListener('abort',cancel));
    tx.addEventListener('abort',()=>signal?.removeEventListener('abort',cancel));
    if(signal?.aborted){cancel();return;}
    const files=tx.objectStore('files');
    for(const [key,buffer] of staged)files.put(buffer,key);
    // A concurrent removal must not leave a committed incomplete installation.
    for(const a of assets)if(!staged.has(a.sha256)){const r=files.get(a.sha256);r.onsuccess=()=>{if(!r.result||length(r.result)!==a.bytes)cancel();};}
    tx.objectStore('models').put({id:model.id,model,runtime,hashes:assets.map(a=>a.sha256)},model.id);
  });}finally{db.close();}
  await removeOrphans().catch(()=>{});
}
export async function removeOrphans(id){
  const db=await openStore();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction(['files','models'],'readwrite'),models=tx.objectStore('models'),files=tx.objectStore('files');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Voice storage transaction aborted'));tx.onerror=e=>reject(e.target?.error||tx.error||Error('Voice storage transaction failed'));
    if(id)models.delete(id);
    const r=models.getAll();
    r.onsuccess=()=>{
      const keep=new Set(r.result.flatMap(m=>m.hashes));
      const cursor=files.openKeyCursor();
      cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;if(!String(c.key).startsWith('code:')&&!keep.has(c.key))files.delete(c.key);c.continue();};
    };
  });}finally{db.close();}
}
