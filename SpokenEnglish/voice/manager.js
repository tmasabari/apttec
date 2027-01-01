import {compatible,registry,fingerprint,precisionLabel} from './registry.js';
import {installModel,listModels,planInstall,removeOrphans} from './store.js';

import {readDevice,updateDevice} from '../device-storage.js';
async function selected(target){return (await readDevice()).voices[target.id];}
async function select(target,value){await updateDevice(s=>{if(value)s.voices[target.id]=value;else delete s.voices[target.id];return s;});}
let workerResources,pending,job=0,active,request=0,lifecycle=0,control,url,idleTimer,catalogPromise;
const CACHE_LIMIT=1048576,cache=new Map();
let cachedBytes=0;
function clearCache(){cache.clear();cachedBytes=0;}
function cached(key){const v=cache.get(key);if(v){cache.delete(key);cache.set(key,v);}return v;}
function remember(key,value){
  const size=value.audio.byteLength;if(size>CACHE_LIMIT)return;
  if(cache.has(key)){cachedBytes-=cache.get(key).audio.byteLength;cache.delete(key);}
  while(cache.size>=4||cachedBytes+size>CACHE_LIMIT){
    const k=cache.keys().next().value;cachedBytes-=cache.get(k).audio.byteLength;cache.delete(k);
  }
  cache.set(key,value);cachedBytes+=size;
}
function touch(){clearTimeout(idleTimer);idleTimer=setTimeout(release,90000);}
const catalog=()=>catalogPromise??=registry().catch(e=>{catalogPromise=null;throw e;});
export function clearAudio(){if(url)URL.revokeObjectURL(url);url=null;}
export function audioURL(result){clearAudio();return url=URL.createObjectURL(wavBlob(result));}
// Fetch release-verified modules through the controlled page. Blob module URLs
// avoid browser-dependent network handling of offline dedicated-worker imports.
export async function createVoiceWorker(signal){
  const urls=[];
  try{
    for(const name of ['engine','store','registry']){
      const r=await fetch(new URL('./'+name+'.js',import.meta.url),{signal});
      if(!r.ok)throw Error('Voice controller unavailable');
      urls.push(URL.createObjectURL(new Blob([await r.arrayBuffer()],{type:'text/javascript'})));
    }
    signal?.throwIfAborted();
    const w=new Worker(urls[0],{type:'module'});
    w.postMessage({init:true,store:urls[1],registry:urls[2],scope:new URL('../',import.meta.url).href});
    return {worker:w,dispose(){w.terminate();urls.forEach(u=>URL.revokeObjectURL(u));}};
  }catch(e){urls.forEach(u=>URL.revokeObjectURL(u));throw e;}
}
function reset(){
  active?.controller.abort();active=null;clearTimeout(idleTimer);clearCache();
  workerResources?.dispose();workerResources=null;
  if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(Error('Voice cancelled'));}
}
export function release(){request++;lifecycle++;reset();}
export function cancel(){request++;if(pending?.type==='synthesize')release();}
export function leave(keep=false){control?.abort();control=null;if(!keep)release();}
function send(resource,data){
  if(pending)throw Error('Voice worker busy');
  const w=resource.worker,id=++job;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(release,60000);
    pending={reject,timer,type:data.type};
    const finish=(error,result)=>{
      if(workerResources!==resource||job!==id||!pending)return;
      clearTimeout(timer);pending=null;
      if(error){release();reject(Error(error));}else{touch();resolve(result);}
    };
    w.onmessage=({data})=>{if(data.job===id)finish(data.error,data);};
    w.onerror=()=>finish('Voice worker unavailable');
    try{w.postMessage({job:id,...data});}catch(e){finish(e.message);}
  });
}
async function ensure(target){
  if(document.hidden)throw Error('Voice paused while hidden');
  const epoch=lifecycle,value=await selected(target);if(!value||lifecycle!==epoch)return null;
  const reg=await catalog();
  if(lifecycle!==epoch)throw Error('Voice cancelled');
  const model=compatible(reg,target).find(m=>m.id===value.id&&m.approved&&m.speakers.some(s=>s.id===value.speaker));
  if(!model)throw Error('Voice no longer approved');
  if(JSON.stringify(await selected(target))!==JSON.stringify(value)||document.hidden||lifecycle!==epoch)throw Error('Voice cancelled');
  const runtime=reg.runtimes.get(model.runtime),signature=JSON.stringify([fingerprint(model,runtime),target.id,target.revision]);
  // One single-flight setup shared by selection, Preview and Listen.
  if(active?.signature!==signature){
    reset();
    const session={signature,controller:new AbortController()};active=session;
    session.ready=(async()=>{
      const r=await createVoiceWorker(session.controller.signal);
      if(active!==session){r.dispose();throw Error('Voice cancelled');}
      workerResources=r;
      await send(r,{type:'prepare',model,runtime,target:{id:target.id,lang:target.lang,revision:target.revision}});
    })().catch(e=>{if(active===session)release();throw e;});
  }
  const session=active;
  await session.ready;
  if(JSON.stringify(await selected(target))!==JSON.stringify(value)||active!==session||document.hidden)throw Error('Voice cancelled');
  touch();return {session,value};
}
export async function warm(target,report=()=>{},card){
  if(document.hidden)return;
  const ticket=request;
  report('Preparing voice…');
  try{
    const prepared=await ensure(target);if(!prepared)return;
    report('Voice ready.');
    // Only the displayed lesson, never arbitrary or next-card synthesis.
    // A foreground Listen during preparation wins; otherwise join its PCM job.
    if(card&&request===ticket&&prepared.session===active&&!document.hidden)await produce(prepared,target,card);
  }catch{report('Voice unavailable; device fallback.');}
}
function produce({session,value},target,card){
  const cacheKey=JSON.stringify([value.speaker,card.id,card.answer,42]);
  const previous=cached(cacheKey);if(previous)return Promise.resolve(previous);
  if(session.inflight?.key===cacheKey)return session.inflight.promise;
  if(pending)throw Error('Voice worker busy');
  const promise=send(workerResources,{type:'synthesize',target:{id:target.id,lang:target.lang,revision:target.revision},card:{id:card.id,answer:card.answer},speaker:value.speaker,seed:42})
    .then(result=>{if(session!==active)throw Error('Voice cancelled');remember(cacheKey,result);return result;})
    .finally(()=>{session.inflight=null;});
  session.inflight={key:cacheKey,promise};return promise;
}
export async function synthesize(target,card){
  const ticket=++request,value=await selected(target);if(!value||ticket!==request)return null;
  const prepared=await ensure(target);
  if(!prepared||JSON.stringify(await selected(target))!==JSON.stringify(value)||prepared.session!==active||document.hidden||request!==ticket)throw Error('Voice cancelled');
  const result=await produce(prepared,target,card);
  if(request!==ticket||prepared.session!==active)throw Error('Voice cancelled');
  return result;
}
if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  navigator.serviceWorker?.addEventListener('controllerchange',()=>{catalogPromise=null;release();});
}
export function wavBlob({audio,sampleRate}){
  if(!(audio instanceof Float32Array)||!audio.length||!Number.isSafeInteger(sampleRate)||sampleRate<8000||sampleRate>48000||audio.some(v=>!Number.isFinite(v)))throw Error('Invalid audio');
  const buffer=new ArrayBuffer(44+audio.length*2),view=new DataView(buffer);
  for(const [offset,text] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));
  view.setUint32(4,buffer.byteLength-8,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);view.setUint32(40,audio.length*2,true);
  for(let i=0;i<audio.length;i++)view.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,audio[i]))*32767),true);
  return new Blob([buffer],{type:'audio/wav'});
}
function element(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
function button(text,fn){const b=element('button',text);b.type='button';b.className='small';b.onclick=fn;return b;}
const size=n=>(n/1e6).toFixed(1)+' MB';
export async function settings(panel,target,preview,stop,notice){
  control?.abort();delete panel.dataset.installing;const scope=control=new AbortController();
  panel.replaceChildren();
  const status=element('p','Loading voice catalog…');status.setAttribute('role','status');status.className='fine';panel.append(status);
  try{
    const reg=await catalog();if(scope.signal.aborted)return;
    const models=compatible(reg,target),installed=await listModels();if(scope.signal.aborted)return;
    const current=await selected(target),checked=new Map();if(scope.signal.aborted)return;status.textContent='Speech for '+target.label;
    const device=button('Use device voice',async()=>{if(panel.dataset.installing)return;try{stop();release();await select(target,null);renderStatus('Device voice selected.');}catch(e){renderStatus((e?.message||'Voice operation failed'));}});
    const renderStatus=text=>{if(!scope.signal.aborted)status.textContent=text;};
    panel.append(device);
    for(const model of models){
      const row=element('div');row.className='voice-row';row.append(element('p',model.label+' · '+model.license));
      if(model.precision)row.append(element('p',precisionLabel(model.precision)));
      if(!model.approved){row.append(element('p','Pending model and pronunciation approval; installation unavailable.'));panel.append(row);continue;}
      if(model.releaseTier==='experimental-beta')row.append(element('p','Experimental voice: physical phone testing pending. Playback or performance may vary; you can switch back to device voice.'));
      if(model.ownerOverride)row.append(element('p','Owner-authorized preview: pronunciation, speaker-rights and browser/performance reviews are incomplete. See Credits & licenses.'));
      const runtime=reg.runtimes.get(model.runtime),existing=installed.find(x=>x.id===model.id);
      const choices=element('select');choices.setAttribute('aria-label',model.label+' '+precisionLabel(model.precision)+' voice');
      for(const s of model.speakers)choices.add(new Option(s.label,s.id));
      if(current?.id===model.id&&model.speakers.some(s=>s.id===current.speaker))choices.value=current.speaker;
      row.append(choices);
      const plan=await planInstall(model,runtime,checked),ready=existing&&fingerprint(existing.model,existing.runtime)===fingerprint(model,runtime)&&plan.bytes===0;if(scope.signal.aborted)return;
      row.append(element('p',ready?'Installed · '+size(plan.assets.reduce((n,a)=>n+a.bytes,0)):size(plan.bytes)+' download'+(plan.partial?' remaining':'')+' · '+size(plan.storageBytes)+' additional storage'));
      const action=button(ready?'Select voice':existing?'Repair / update voice':plan.partial?'Resume download':'Install voice',async()=>{
        if(scope.signal.aborted||panel.dataset.installing)return;
        panel.dataset.installing="1";const disabled=[...panel.querySelectorAll('button:not(:disabled),select:not(:disabled)')];disabled.forEach(e=>e.disabled=true);const controller=new AbortController(),abort=()=>controller.abort();scope.signal.addEventListener('abort',abort,{once:true});action.disabled=true;cancelButton.hidden=false;cancelButton.disabled=false;
        cancelButton.onclick=abort;
        try{
          stop();
          if(!ready){
            release();
            // Install the small, hash-checked adapter with the model so the
            // very first Listen works offline, even without online Preview.
            const code=await fetch(new URL('./engine.js',import.meta.url),{signal:controller.signal});
            if(!code.ok)throw Error('Voice controller unavailable');
            await code.arrayBuffer();
            const persistent=await navigator.storage?.persist?.().catch(()=>false);
            renderStatus(persistent?'Persistent storage granted. Downloading…':'Persistent storage not granted. Downloading…');
            await installModel(model,runtime,{signal:controller.signal,onProgress:(n,total)=>renderStatus('Downloading '+size(n)+' / '+size(total))});
          }
          if(scope.signal.aborted||controller.signal.aborted)return;
          await select(target,{id:model.id,speaker:choices.value});
          if(!scope.signal.aborted)await settings(panel,target,preview,stop);
        }catch(e){if(!scope.signal.aborted)await settings(panel,target,preview,stop,(controller.signal.aborted?'Voice installation cancelled.':(e?.name==='QuotaExceededError'?'Voice storage quota exceeded; free device space and resume.':e?.message||'Voice operation failed'))+' Verified parts are retained.');}
        finally{if(control===scope)delete panel.dataset.installing;disabled.forEach(e=>e.disabled=false);action.disabled=false;cancelButton.hidden=true;scope.signal.removeEventListener('abort',abort);}
      });
      const cancelButton=button('Cancel download',()=>{});cancelButton.hidden=true;
      row.append(action,cancelButton);
      if(ready)row.append(button('Preview',async()=>{if(panel.dataset.installing)return;try{stop();await select(target,{id:model.id,speaker:choices.value});if(scope.signal.aborted)return;preview();renderStatus('Preview requested: '+model.label+' · '+precisionLabel(model.precision));}catch(e){renderStatus((e?.message||'Voice operation failed'));}}),button('Stop preview',()=>{stop();renderStatus('Preview stopped.');}));
      if(existing||plan.partial)row.append(button(existing?'Remove':'Discard partial download',async()=>{if(panel.dataset.installing)return;try{stop();release();await removeOrphans(model.id);await updateDevice(s=>{if(s.voices[target.id]?.id===model.id)delete s.voices[target.id];return s;});if(!scope.signal.aborted)await settings(panel,target,preview,stop);}catch(e){renderStatus((e?.message||'Voice operation failed'));}}));
      panel.append(row);
    }
    if(!models.length)panel.append(element('p','No approved voice models for this target.'));
    const persistent=await navigator.storage?.persisted?.().catch(()=>false);
    if(!scope.signal.aborted)status.textContent=notice??((current?'Selected: '+(models.find(m=>m.id===current.id)?.label??'Unavailable voice')+' · '+precisionLabel(models.find(m=>m.id===current.id)?.precision??''):'Device voice selected')+' · '+(persistent?'Persistent storage':'Browser-managed storage'));
    if(!scope.signal.aborted&&current&&!notice)void warm(target,text=>renderStatus(text+' · '+precisionLabel(models.find(m=>m.id===current.id)?.precision??'')+' · '+(persistent?'Persistent storage':'Browser-managed storage')));
  }catch(e){if(!scope.signal.aborted)status.textContent='Voice settings unavailable: '+(e?.message||'Voice operation failed');}
}
