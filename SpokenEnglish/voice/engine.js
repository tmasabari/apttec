/* Model-family inference, executed only in a dedicated worker. */
let getAsset,readStore,inputsFor,fingerprint;

const SAMPLE_RATE=24000,MAX_FRAMES=2400;
const pick=(assets,role)=>{const a=assets.find(a=>a.role===role);if(!a)throw Error('Missing voice '+role);return a;};
const bytes=async(assets,role)=>new Uint8Array(await getAsset(pick(assets,role)));
const json=async(assets,role)=>JSON.parse(new TextDecoder().decode(await getAsset(pick(assets,role))));
const i64=(ort,a,shape=[a.length])=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),shape);
const f32=(ort,a,shape)=>new ort.Tensor('float32',a instanceof Float32Array?a:Float32Array.from(a),shape);
const dispose=values=>Object.values(values).forEach(v=>v?.dispose?.());
const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;

export function regulate(logw,mu,channels,scale,multiple){
  const cumulative=[];let total=0;
  for(const w of logw){total+=Math.fround(Math.ceil(Math.exp(w))*scale);cumulative.push(Math.fround(total));}
  const frames=Math.max(1,Math.trunc(Math.fround(total))),pad=Math.ceil(frames/multiple)*multiple;
  if(!bounded(pad,1,MAX_FRAMES)||mu.length!==channels*logw.length)throw Error('Voice duration out of range');
  const out=new Float32Array(channels*pad),mask=new Float32Array(pad);
  for(let j=0,k=0;j<frames;j++){
    while(k<cumulative.length&&j>=cumulative[k])k++;
    if(k===cumulative.length)break;
    mask[j]=1;for(let c=0;c<channels;c++)out[c*pad+j]=mu[c*logw.length+k];
  }
  return {out,mask,frames,pad};
}
// One bounded reusable FFT plan; exact double-precision arithmetic retained.
let fftPlan;
function plan(n){
  if(fftPlan?.n===n)return fftPlan;
  const win=Float64Array.from({length:n},(_,i)=>(1-Math.cos(2*Math.PI*i/n))/2);
  const cos=Float64Array.from({length:n/2},(_,i)=>Math.cos(2*Math.PI*i/n)),sin=Float64Array.from({length:n/2},(_,i)=>Math.sin(2*Math.PI*i/n));
  const swaps=[];
  for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j)swaps.push(i,j);}
  return fftPlan={n,win,cos,sin,swaps};
}
export function istft(real,imag,frames,n,hop,padding){
  if(!Number.isInteger(n)||!Number.isInteger(frames)||!Number.isInteger(hop)||n<2||n>2048||(n&(n-1))||!bounded(frames,1,MAX_FRAMES)||!bounded(hop,1,n)||!['center','same'].includes(padding)||real.length!==(n/2+1)*frames||imag.length!==real.length)throw Error('Invalid spectrum');
  const length=n+hop*(frames-1),sum=new Float64Array(length),env=new Float64Array(length),r=new Float64Array(n),im=new Float64Array(n);
  const {win,cos,sin,swaps}=plan(n);
  for(let f=0;f<frames;f++){
    for(let k=0;k<=n/2;k++){r[k]=real[k*frames+f];im[k]=k===0||k===n/2?0:imag[k*frames+f];if(k&&k<n/2){r[n-k]=r[k];im[n-k]=-im[k];}}
    for(let k=0;k<swaps.length;k+=2){const i=swaps[k],j=swaps[k+1],a=r[i],b=im[i];r[i]=r[j];im[i]=im[j];r[j]=a;im[j]=b;}
    for(let width=2;width<=n;width*=2){const half=width/2,step=n/width;
      for(let i=0;i<n;i+=width)for(let j=0;j<half;j++){const a=i+j,b=a+half,k=j*step,tr=r[b]*cos[k]-im[b]*sin[k],ti=r[b]*sin[k]+im[b]*cos[k];r[b]=r[a]-tr;im[b]=im[a]-ti;r[a]+=tr;im[a]+=ti;}
    }
    const offset=f*hop;for(let i=0;i<n;i++){sum[offset+i]+=r[i]*win[i]/n;env[offset+i]+=win[i]*win[i];}
  }
  const trim=padding==='center'?n/2:Math.floor((n-hop)/2);
  return Float32Array.from(sum.subarray(trim,length-trim),(x,i)=>{const v=env[i+trim];if(v<1e-11)throw Error('Invalid overlap-add');return Math.max(-1,Math.min(1,x/v));});
}
function gaussian(length,temperature,seed){
  const x=new Float32Array(length);let s=seed>>>0||1;
  const random=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return ((s>>>0)+1)/4294967297;};
  for(let i=0;i<length;i+=2){const r=Math.sqrt(-2*Math.log(random()))*temperature,a=2*Math.PI*random();x[i]=r*Math.cos(a);if(i+1<length)x[i+1]=r*Math.sin(a);}return x;
}
async function run(session,feeds){try{return await session.run(feeds);}finally{dispose(feeds);}}
function join(chunks,pause=0){
  const n=chunks.reduce((s,a)=>s+a.length,0)+Math.max(0,chunks.length-1)*pause;
  if(!bounded(n,1,SAMPLE_RATE*60))throw Error('Invalid voice waveform length');
  const out=new Float32Array(n);let at=0;
  for(const chunk of chunks){if(!chunk.length||chunk.some(x=>!Number.isFinite(x)))throw Error('Invalid voice waveform ('+chunk.length+' samples, '+chunk.filter(x=>!Number.isFinite(x)).length+' nonfinite)');out.set(chunk,at);at+=chunk.length+pause;}
  return out;
}
async function indic(ort,sessions,cfg,chunks,speaker,seed,timing){
  const voice=cfg.voices[speaker],syn=cfg.synthesis,head=cfg.vocoder.head,c=cfg.model_cfg.n_feats;
  if(!voice||!bounded(c,1,256)||!bounded(syn.n_timesteps,1,16)||!bounded(syn.temperature,0,2))throw Error('Invalid Indic configuration');
  const pieces=[];
  for(const ids of chunks){
    let start=performance.now();
    const encoded=await run(sessions.encoder,{tokens:i64(ort,ids,[1,ids.length]),token_lengths:i64(ort,[ids.length]),language:i64(ort,[cfg.ids.language]),speaker:i64(ort,[cfg.ids.speakers[voice]]),style:i64(ort,[cfg.ids.styles[syn.style]])});
    let cond,regulated;
    try{regulated=regulate(encoded.logw.data,encoded.mu_x.data,c,syn.length_scale[voice]??1,cfg.frame_multiple);cond=new Float32Array(encoded.cond.data);}finally{dispose(encoded);}
    if(timing)timing.encoder+=performance.now()-start;
    const {out,mask,frames,pad}=regulated;start=performance.now();
    let x=gaussian(c*pad,syn.temperature,seed),dt=1/syn.n_timesteps;
    for(let step=0;step<syn.n_timesteps;step++){
      const result=await run(sessions.decoder,{x:f32(ort,x,[1,c,pad]),mask:f32(ort,mask,[1,1,pad]),mu:f32(ort,out,[1,c,pad]),t:f32(ort,[step*dt],[1]),cond:f32(ort,cond,[1,cond.length])});
      try{const v=result.v.data;if(v.length!==x.length)throw Error('Invalid decoder output');for(let i=0;i<x.length;i++)x[i]=Math.fround(x[i]+Math.fround(dt*v[i]));}finally{dispose(result);}
    }
    if(timing)timing.decoder+=performance.now()-start;start=performance.now();
    const mel=new Float32Array(c*frames);
    for(let k=0;k<c;k++)for(let j=0;j<frames;j++)mel[k*frames+j]=Math.fround(Math.fround(x[k*pad+j]*cfg.mel_stats[1])+cfg.mel_stats[0]);
    const spec=await run(sessions.vocoder,{mel:f32(ort,mel,[1,c,frames])});
    if(timing)timing.vocoder+=performance.now()-start;start=performance.now();
    try{pieces.push(istft(spec.real.data,spec.imag.data,spec.real.dims[2],head.n_fft,head.hop_length,head.padding));}finally{dispose(spec);}
    if(timing)timing.istft+=performance.now()-start;
  }
  return join(pieces,Math.round(syn.sentence_pause_s*SAMPLE_RATE));
}
let active,engine;
async function release(){if(active){for(const session of Object.values(active.sessions))await session.release();active=null;}}
async function loadEngine(runtime){
  if(engine?.id===runtime.id)return engine.ort;
  if(engine)throw Error('Runtime changed; restart worker');
  const urls=[];
  const makeURL=async role=>{const a=pick(runtime.assets,role),b=await getAsset(a);const url=URL.createObjectURL(new Blob([b],{type:a.mime}));urls.push(url);return url;};
  try{
    const js=await makeURL('js'),mjs=await makeURL('glue'),wasm=await makeURL('wasm');
    const ort=await import(js);
    // Dynamic import is resolved; no need to retain the JS Blob itself.
    URL.revokeObjectURL(js);urls.shift();
    ort.env.wasm.numThreads=globalThis.crossOriginIsolated?Math.min(runtime.threads??1,navigator.hardwareConcurrency||1):1;ort.env.wasm.simd=runtime.simd??'fixed';ort.env.wasm.proxy=false;ort.env.wasm.initTimeout=30000;ort.env.wasm.wasmPaths={mjs,wasm};
    ort.env.debug=false;ort.env.logLevel='warning';engine={id:runtime.id,ort,urls};return ort;
  }catch(e){urls.forEach(u=>URL.revokeObjectURL(u));throw e;}
}
async function prepare(model,runtime,target,timing){
  const signature=fingerprint(model,runtime);
  if(active?.signature===signature){
    if(active.inputs.targetId!==target.id||active.inputs.targetRevision!==target.revision)throw Error('Voice inputs do not match this curriculum');
    return active;
  }
  await release();
  let start=performance.now();
  const installation=await readStore('models',model.id);
  if(!installation||fingerprint(installation.model,installation.runtime)!==signature)throw Error('Compatible voice not installed; reinstall explicitly');
  if(!model.locales.includes(target.lang))throw Error('Incompatible voice');
  if(timing)timing.metadata=performance.now()-start;
  start=performance.now();
  const ort=await loadEngine(runtime),sessions={};
  if(timing)timing.runtime=performance.now()-start;
  try{
    start=performance.now();
    const inputs=await json(model.assets,'input'),cfg=await json(model.assets,'config');
    if(inputs.schemaVersion!==1||inputs.targetId!==target.id||inputs.targetRevision!==target.revision)throw Error('Voice inputs do not match this curriculum');
    for(const role of ['encoder','decoder','vocoder'])sessions[role]=await ort.InferenceSession.create(await bytes(model.assets,role),{executionProviders:['wasm'],graphOptimizationLevel:model.profile?.graph??'all',enableCpuMemArena:model.profile?.arena??true,enableMemPattern:model.profile?.pattern??true});
    // The single-thread runtime is initialized after its sessions are created.
    if(ort.env.wasm.numThreads===1){engine.urls.forEach(u=>URL.revokeObjectURL(u));engine.urls.length=0;}
    if(timing)timing.sessions=performance.now()-start;
    active={signature,ort,sessions,inputs,cfg,model};return active;
  }catch(e){for(const s of Object.values(sessions))await s.release();throw e;}
}
async function synthesize(target,card,speaker,seed=42,timing){
  if(!active||!active.model.locales.includes(target.lang)||!active.model.speakers.some(s=>s.id===speaker))throw Error('Compatible voice not prepared');
  const a=active,chunks=inputsFor(a.inputs,target,card);
  const audio=await indic(a.ort,a.sessions,a.cfg,chunks,speaker,seed,timing);
  if(!audio.some(v=>v!==0))throw Error('Silent voice waveform');
  return {audio,sampleRate:SAMPLE_RATE};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  let initialized,queue=Promise.resolve();
  self.onmessage=({data})=>{
    if(data.init){
      initialized=Promise.all([import(data.store),import(data.registry)]).then(([store,registry])=>{
        store.configureStore(data.scope);({getAsset,readStore}=store);({inputsFor,fingerprint}=registry);
      });
      initialized.catch(()=>{});return;
    }
    queue=queue.then(async()=>{
      try{
        if(!initialized)throw Error('Voice worker not initialized');await initialized;
        const timing=data.profile?{encoder:0,decoder:0,vocoder:0,istft:0}:undefined;
        if(data.type==='prepare'){
          await prepare(data.model,data.runtime,data.target,timing);
          self.postMessage({job:data.job,ready:true,timing});
        }else if(data.type==='synthesize'){
          const result=await synthesize(data.target,data.card,data.speaker,data.seed,timing);
          self.postMessage({job:data.job,...result,timing},[result.audio.buffer]);
        }else throw Error('Invalid worker request');
      }catch(e){self.postMessage({job:data.job,error:String(e.message||e)});}
    });
  };
}
