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
    r.onsuccess=()=>resolve(r.result.filter(m=>!m.pending));r.onerror=()=>reject(r.error||Error('Voice storage read failed'));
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
// The v1 store remains readable. New multipart installs keep individual
// verified parts, not a second on-disk copy of the assembled graph.
async function cached(asset){
  const value=await readStore('files',asset.sha256);
  if(!value)return null;
  try{return await asBuffer(await verified(value,asset));}catch{return null;}
}
export async function getAsset(asset){
  const whole=await cached(asset);
  if(whole)return whole;
  if(!asset.parts)throw Error('Voice assets missing or corrupt; reinstall explicitly');
  const bytes=new Uint8Array(asset.bytes);let offset=0;
  for(const part of asset.parts){
    const value=await cached(part);
    if(!value)throw Error('Voice assets missing or corrupt; reinstall explicitly');
    bytes.set(new Uint8Array(value),offset);offset+=value.byteLength;
  }
  return verified(bytes.buffer,asset);
}
export function modelAssets(model,runtime){return [...runtime.assets,...model.assets];}
const partialKey=id=>'download:'+id;
const unique=assets=>[...new Map(assets.map(a=>[a.sha256,a])).values()];
export async function planInstall(model,runtime,checked=new Map()){
  const present=async a=>{if(!checked.has(a.sha256))checked.set(a.sha256,!!await cached(a));return checked.get(a.sha256);};
  const assets=unique(modelAssets(model,runtime)),missing=new Map(),refs=new Map();
  for(const asset of assets){
    // Retain existing full graphs from the earlier all-or-nothing installer.
    if(asset.parts&&await present(asset)){refs.set(asset.sha256,asset);continue;}
    for(const part of asset.parts??[asset]){
      if(refs.has(part.sha256))continue;
      refs.set(part.sha256,part);
      if(!await present(part))missing.set(part.sha256,part);
    }
  }
  const files=[...refs.values()],needed=[...missing.values()];
  return {assets,files,missing:needed,bytes:needed.reduce((n,a)=>n+(a.transfer?.bytes??a.bytes),0),storageBytes:needed.reduce((n,a)=>n+a.bytes,0),
    partial:!!await readStore('models',partialKey(model.id))};
}
const networkError=message=>Object.assign(Error(message),{retryable:true});
const checkSignal=signal=>signal?.throwIfAborted();
// Bound both transmitted and decoded sizes; hash each before committing raw bytes.
async function decodePart(buffer,asset,signal){
  if(!asset.transfer)return buffer;
  if(typeof DecompressionStream!=='function')throw Error('Compressed voice downloads require a newer browser; device voice remains available');
  const reader=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const result=new Uint8Array(asset.bytes);let offset=0;
  try{
    for(;;){checkSignal(signal);const {done,value}=await reader.read();if(done)break;
      if(offset+value.length>result.length)throw Error('Decoded voice part exceeds approved size');
      result.set(value,offset);offset+=value.length;
    }
    if(offset!==result.length)throw Error('Decoded voice part size mismatch');
    checkSignal(signal);return verified(result.buffer,asset);
  }finally{try{await reader.cancel();}catch{}}
}
async function downloadOnce(asset,signal){
  const transfer=asset.transfer??asset;
  checkSignal(signal);
  const controller=new AbortController(),cancel=()=>controller.abort(signal.reason);
  signal?.addEventListener('abort',cancel,{once:true});
  let timer,reader;
  const touch=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),60000);};
  touch();
  try{
    let response;
    try{response=await fetch(transfer.url,{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});}
    catch{checkSignal(signal);throw networkError('Voice download connection interrupted or timed out');}
    if(!response.ok){
      const message='Voice download failed (HTTP '+response.status+')';
      throw response.status===408||response.status===429||response.status>=500?networkError(message):Error(message);
    }
    if(!response.body)throw networkError('Voice download response missing');
    const bytes=new Uint8Array(transfer.bytes);
    reader=response.body.getReader();let received=0;
    for(;;){
      let next;
      try{next=await reader.read();}catch{checkSignal(signal);throw networkError('Voice download connection interrupted or timed out');}
      if(next.done)break;
      touch();
      if(received+next.value.length>transfer.bytes)throw Error('Voice asset exceeds approved size');
      bytes.set(next.value,received);received+=next.value.length;
    }
    checkSignal(signal);
    if(received!==transfer.bytes)throw networkError('Voice download ended before the part was complete');
    await verified(bytes.buffer,transfer);return await decodePart(bytes.buffer,asset,signal);
  }finally{
    clearTimeout(timer);signal?.removeEventListener('abort',cancel);
    if(reader)try{await reader.cancel();}catch{}
  }
}
export async function downloadPart(asset,signal){
  for(let attempt=0;;attempt++){
    try{return await downloadOnce(asset,signal);}
    catch(e){
      checkSignal(signal);
      if(!e.retryable||attempt===2)throw e;
      await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
      checkSignal(signal);
    }
  }
}
// The download record protects checkpoints from garbage collection, including
// from other tabs. It is never an installed model. A later attempt supersedes
// the token; explicit removal invalidates it. Only committed parts are reused.
async function mutate(stores,fn,signal){
  checkSignal(signal);
  const db=await openStore();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,'readwrite');
    let reason;
    const abort=e=>{reason=e;try{tx.abort();}catch{}};
    const cancel=()=>abort(signal.reason||Error('Voice download cancelled'));
    tx.oncomplete=()=>{signal?.removeEventListener('abort',cancel);resolve();};
    tx.onabort=()=>{signal?.removeEventListener('abort',cancel);reject(reason||tx.error||Error('Voice storage transaction aborted'));};
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted){cancel();return;}
    try{fn(tx,abort);}catch(e){abort(e);}
  });}finally{db.close();}
}
function withDownload(tx,key,token,abort,fn){
  const check=tx.objectStore('models').get(key);
  check.onsuccess=()=>{
    if(check.result?.token!==token){abort(Error('Voice download superseded or removed; reopen settings'));return;}
    try{fn();}catch(e){abort(e);}
  };
}
export async function installModel(model,runtime,{signal,onProgress=()=>{},storage=globalThis.navigator?.storage}={}){
  const {assets,files,missing,bytes,storageBytes}=await planInstall(model,runtime);
  checkSignal(signal);
  const estimate=await storage?.estimate?.().catch(()=>null);
  if(estimate?.quota!=null&&estimate?.usage!=null&&estimate.quota-estimate.usage<storageBytes)throw Error('Insufficient storage for voice');
  const key=partialKey(model.id),token=crypto.randomUUID();
  // Protect both legacy full graphs and parts, since a concurrent cleanup
  // may run between planning, downloading and final commit.
  const hashes=unique(assets.flatMap(a=>a.parts?[a,...a.parts]:[a])).map(a=>a.sha256);
  await mutate(['models'],tx=>tx.objectStore('models').put({id:model.id,pending:true,token,hashes},key),signal);
  let completed=0;
  onProgress(0,bytes);
  for(const part of missing){
    checkSignal(signal);
    const buffer=await cached(part)??await downloadPart(part,signal);
    await mutate(['files','models'],(tx,abort)=>withDownload(tx,key,token,abort,()=>tx.objectStore('files').put(buffer,part.sha256)),signal);
    completed+=part.transfer?.bytes??part.bytes;onProgress(completed,bytes);
  }
  // Verify aggregate SHA-256 one logical asset at a time (bounded memory),
  // never store duplicate full buffers. Strictly validate before publishing.
  for(const asset of assets){checkSignal(signal);await getAsset(asset);}
  await mutate(['files','models'],(tx,abort)=>withDownload(tx,key,token,abort,()=>{
    const store=tx.objectStore('files');
    for(const a of files){
      const r=store.getKey(a.sha256);
      r.onsuccess=()=>{if(r.result===undefined)abort(Error('Voice assets changed during installation; resume'));};
    }
    const models=tx.objectStore('models');
    models.put({id:model.id,model,runtime,hashes:files.map(a=>a.sha256)},model.id);
    models.delete(key);
  }),signal);
  await removeOrphans().catch(()=>{});
}
export async function removeOrphans(id){
  const db=await openStore();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction(['files','models'],'readwrite'),models=tx.objectStore('models'),files=tx.objectStore('files');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Voice storage transaction aborted'));tx.onerror=e=>reject(e.target?.error||tx.error||Error('Voice storage transaction failed'));
    if(id){models.delete(id);models.delete(partialKey(id));}
    const r=models.getAll();
    r.onsuccess=()=>{
      const keep=new Set(r.result.flatMap(m=>m.hashes));
      const cursor=files.openKeyCursor();
      cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;if(!String(c.key).startsWith('code:')&&!keep.has(c.key))files.delete(c.key);c.continue();};
    };
  });}finally{db.close();}
}
