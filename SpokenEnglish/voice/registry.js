const ID=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/;
const HASH=/^[a-f0-9]{64}$/;
const rank={int8:0,fp32:1,int4:2};
export const precisionLabel=p=>({int8:'INT8 (recommended)',fp32:'FP32 (original)',int4:'INT4 (legacy)'})[p]??p;
const validId=x=>typeof x==='string'&&ID.test(x);
const mime={js:'text/javascript',glue:'text/javascript',wasm:'application/wasm',input:'application/json',config:'application/json',encoder:'application/octet-stream',decoder:'application/octet-stream',vocoder:'application/octet-stream'};
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
export function validateRegistry(data,base=new URL('../',import.meta.url)){
  req(data?.schemaVersion===1&&Array.isArray(data.models)&&Array.isArray(data.runtimes),'Invalid voice registry');
  const seen=new Set(),runtimes=new Map(),sizes=new Map(),loopback=['localhost','127.0.0.1'].includes(new URL(base).hostname);
  function remember(a){const previous=sizes.get(a.sha256);req(previous===undefined||previous===a.bytes,'Conflicting voice asset length');sizes.set(a.sha256,a.bytes);}
  function assets(raw,roles){
    req(Array.isArray(raw)&&raw.length===roles.length,'Invalid voice assets');
    return raw.map(a=>{
      req(roles.includes(a.role)&&HASH.test(a.sha256)&&Number.isSafeInteger(a.bytes)&&a.bytes>0&&a.bytes<=400_000_000,'Invalid voice asset');
      remember(a);const role=a.role;
      req(a.mime===mime[role],'Invalid voice MIME');
      const location=part=>{
        req(part&&HASH.test(part.sha256)&&Number.isSafeInteger(part.bytes)&&part.bytes>0&&part.bytes<=64_000_000,'Invalid voice part');
        remember(part);const url=new URL(part.url,base);
        req(url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname),'Unsafe voice URL');
        req(url.href===new URL('voice-assets/'+part.sha256,base).href,'Voice URL must be content-addressed and app scoped');
        if(part.transfer!==undefined){
          const t=part.transfer;req(t&&t.encoding==='gzip'&&HASH.test(t.sha256)&&Number.isSafeInteger(t.bytes)&&t.bytes>0&&t.bytes<part.bytes,'Invalid compressed voice part');
          remember(t);const u=new URL(t.url,base);req(u.href===new URL('voice-assets/'+t.sha256,base).href,'Invalid compressed voice URL');
          return {...part,url:url.href,transfer:{...t,url:u.href}};
        }
        return {...part,url:url.href};
      };
      if(a.parts!==undefined){
        req(!a.url&&!a.transfer&&Array.isArray(a.parts)&&a.parts.length>1&&a.parts.length<=32,'Invalid voice parts');
        const parts=a.parts.map(location);req(parts.reduce((n,p)=>n+p.bytes,0)===a.bytes,'Voice part size mismatch');
        return {...a,parts};
      }
      if(loopback&&a.bytes>64_000_000){
        // Older local evaluation packages may contain unsplit graphs; never release them.
        const url=new URL(a.url,base);req(url.href===new URL('voice-assets/'+a.sha256,base).href,'Voice URL must be content-addressed and app scoped');return {...a,url:url.href};
      }
      return location(a);
    });
  }
  for(const r of data.runtimes){
    req(validId(r.id)&&!runtimes.has(r.id)&&typeof r.version==='string'&&r.version.length>0&&r.license==='MIT','Invalid voice runtime');
    req(r.threads===undefined||[1,2,4].includes(r.threads),'Invalid WASM threads');
    req(r.simd===undefined||['fixed','relaxed'].includes(r.simd),'Invalid SIMD profile');
    const a=assets(r.assets,['js','glue','wasm']);req(new Set(a.map(x=>x.role)).size===3,'Duplicate runtime role');
    runtimes.set(r.id,{...r,assets:a});
  }
  const models=data.models.map(m=>{
    req(validId(m.id)&&!seen.has(m.id)&&m.family==='indic'&&Array.isArray(m.locales)&&m.locales.length&&new Set(m.locales).size===m.locales.length&&m.locales.every(x=>typeof x==='string'&&/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})+$/.test(x))&&typeof m.label==='string'&&typeof m.license==='string'&&typeof m.approved==='boolean','Invalid model');
    seen.add(m.id);
    req(m.releaseTier===undefined||m.releaseTier==='production'||m.releaseTier==='experimental-beta'&&['indic-en-IN','indic-en-IN-int8','indic-en-IN-fp32'].includes(m.id)&&m.locales.length===1&&m.locales[0]==='en-IN','Invalid voice release tier');
    req(m.ownerOverride===undefined||m.ownerOverride===true&&m.approved&&m.releaseTier==='experimental-beta','Invalid owner override');
    req(m.precision===undefined||Object.hasOwn(rank,m.precision),'Invalid voice precision');
    if(!m.approved)return {...m,assets:[]};
    if(m.id==='indic-en-IN-int8'||m.id==='indic-en-IN-fp32')req(m.precision===m.id.split('-').at(-1)&&m.locales.length===1&&m.locales[0]==='en-IN','Invalid English precision variant');
    req(!m.review?.startsWith('EVALUATION ONLY')||loopback,'Evaluation voices cannot be released');
    req(loopback||m.releaseTier==='production'||m.releaseTier==='experimental-beta','Unapproved release tier');
    req(runtimes.has(m.runtime)&&validId(m.version)&&['fp32','int8','int4'].includes(m.precision)&&Array.isArray(m.speakers)&&m.speakers.length&&m.speakers.every(s=>validId(s.id)&&typeof s.label==='string')&&new Set(m.speakers.map(s=>s.id)).size===m.speakers.length&&typeof m.review==='string'&&m.review.trim(),'Unapproved or invalid model');
    if(m.profile!==undefined)req(m.profile&&['all','basic','extended','disabled'].includes(m.profile.graph)&&typeof m.profile.arena==='boolean'&&typeof m.profile.pattern==='boolean','Invalid session profile');
    const roles=['input','config','encoder','decoder','vocoder'];
    const a=assets(m.assets,roles);req(new Set(a.map(x=>x.role)).size===roles.length,'Duplicate model role');
    return {...m,assets:a};
  });
  return {models,runtimes};
}
export function compatible(registry,target){return registry.models.filter(m=>m.locales.includes(target.lang)).sort((a,b)=>Number(b.approved)-Number(a.approved)||(rank[a.precision]??3)-(rank[b.precision]??3));}
export async function registry(){
  const response=await fetch(new URL('./registry.json',import.meta.url));
  if(!response.ok)throw Error('Voice catalog unavailable');
  return validateRegistry(await response.json());
}
export function inputsFor(data,target,card){
  if(data?.schemaVersion!==1||data.targetId!==target.id||data.targetRevision!==target.revision||!Object.hasOwn(data.cards,card.id))throw Error('Voice inputs do not match this curriculum');
  const value=data.cards[card.id];
  if(value.text!==card.answer||!Array.isArray(value.chunks)||!value.chunks.length||value.chunks.some(a=>!Array.isArray(a)||!a.length||a.length>2048||a.some(n=>!Number.isInteger(n)||n<0||n>65535)))throw Error('Invalid voice input');
  return value.chunks;
}

export function fingerprint(model,runtime){
  return JSON.stringify([model.id,model.version,model.family,model.precision,model.locales,model.speakers.map(s=>s.id),
    model.profile??null,runtime.id,runtime.version,runtime.threads??1,runtime.simd??'fixed',
    [...model.assets,...runtime.assets].map(a=>[a.role,a.sha256,a.bytes])]);
}
