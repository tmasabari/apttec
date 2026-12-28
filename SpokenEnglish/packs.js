import {object,id,check} from './progress.js';
const str=x=>typeof x==='string'&&!!x.trim(),array=Array.isArray,unique=a=>new Set(a).size===a.length;
const lang=x=>typeof x==='string'&&/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(x);
const fields=(x,names)=>object(x)&&Object.keys(x).every(k=>names.split(' ').includes(k));
const locale=x=>object(x)&&lang(x.lang)&&str(x.label)&&['ltr','rtl'].includes(x.dir);
const revision=x=>Number.isSafeInteger(x)&&x>0;
const list=(a,fn)=>array(a)&&a.length>0&&a.every(fn);
const tracks=a=>array(a)&&a.every(t=>fields(t,'id label lang defaultVisible')&&id(t.id)&&str(t.label)&&lang(t.lang)&&typeof t.defaultVisible==='boolean')&&unique(a.map(t=>t.id));
const readings=(r,ts)=>r===undefined||(object(r)&&Object.entries(r).every(([k,v])=>str(v)&&ts.some(t=>t.id===k)));
const covers=(m,ids)=>object(m)&&Object.keys(m).length===ids.length&&ids.every(k=>Object.hasOwn(m,k));
const version=x=>x.schemaVersion===2&&id(x.id)&&revision(x.revision);
export function normalizePackToken(s,m){
s=s.normalize('NFC');if(m.normalizeApostrophes)s=s.replace(/[‘’]/gu,"'");
if(m.ignoreTerminalPunctuation)s=s.replace(/[.!?;,]+$/u,'');
return m.caseFold?s.toLowerCase():s;
}
export const targetTokens=c=>c.segments.filter(object).map(s=>s.tile??s.text);
export const targetText=c=>c.segments.map(s=>typeof s==='string'?s:s.text).join('');
const norm=(a,m)=>a.map(s=>normalizePackToken(s,m)),equal=(a,b)=>a.length===b.length&&a.every((s,i)=>s===b[i]);
export function matchTiles(chosen,c,m){return [targetTokens(c),...(c.aliases??[])].some(a=>equal(norm(chosen,m),norm(a,m)));}
const segment=s=>typeof s==='string'?/^[\p{P}\p{Z}\s]+$/u.test(s):fields(s,'text tile lookup')&&str(s.text)&&(s.tile===undefined||str(s.tile))&&(s.lookup==null||str(s.lookup));
const audio=a=>fields(a,'path sha256')&&typeof a.path==='string'&&/^audio\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.opus$/.test(a.path)&&typeof a.sha256==='string'&&/^[a-f0-9]{64}$/.test(a.sha256);
export function validateTarget(t){
check(fields(t,'schemaVersion id revision lang label dir voiceLocales tileJoiner match dictionaryIds readingTracks topics audioRef')&&version(t)&&locale(t),'Invalid target');
const voice=x=>t.lang.startsWith('zh-')?/^(?:zh|cmn)(?:-Hans)?-(?:CN|SG)$/.test(x):x==='en-*'?t.lang.startsWith('en-'):lang(x)&&x.split('-')[0]===t.lang.split('-')[0];
check(t.audioRef===undefined||t.audioRef==='audio/'+t.id+'.json','Invalid audio index');
check(list(t.voiceLocales,voice)&&unique(t.voiceLocales),'Invalid voice locales');
const m=t.match;check(['',' '].includes(t.tileJoiner)&&fields(m,'caseFold normalizeApostrophes ignoreTerminalPunctuation')&&Object.keys(m).length===3&&Object.values(m).every(v=>typeof v==='boolean'),'Invalid matching rules');
check(list(t.dictionaryIds,d=>d==='google'||d==='cambridge'&&t.lang.startsWith('en-'))&&unique(t.dictionaryIds)&&tracks(t.readingTracks)&&array(t.topics)&&t.topics.length,'Invalid target configuration');
const topics=[],cards=[],clips=[];
for(const topic of t.topics){
check(fields(topic,'id title cards')&&id(topic.id)&&str(topic.title)&&array(topic.cards)&&topic.cards.length,'Invalid topic');
topics.push(topic.id);let difficulty=1;
for(const c of topic.cards){
check(fields(c,'id difficulty segments aliases readings audio')&&id(c.id)&&Number.isInteger(c.difficulty)&&c.difficulty>=difficulty&&c.difficulty<=3&&list(c.segments,segment),'Invalid card '+c?.id);
cards.push(c.id);difficulty=c.difficulty;
const tokens=targetTokens(c),sorted=norm(tokens,m).sort();
check(tokens.length&&tokens.every(x=>!/[\r\n\t]/u.test(x))&&str(targetText(c))&&readings(c.readings,t.readingTracks),'Invalid tokens/readings '+c.id);
check(c.aliases===undefined||array(c.aliases)&&c.aliases.every(a=>list(a,str)&&equal(norm(a,m).sort(),sorted)),'Unconstructible alias '+c.id);
if(c.audio!==undefined){check(audio(c.audio),'Invalid audio '+c.id);clips.push(c.audio.path);}
}
}
check([topics,cards,clips].every(unique),'Duplicate target IDs/audio');
return t;
}
export function attachAudio(t,index){
check(fields(index,'targetId targetRevision clips')&&index.targetId===t.id&&index.targetRevision===t.revision&&object(index.clips),'Invalid audio index');
const cards=new Map(t.topics.flatMap(x=>x.cards.map(c=>[c.id,c])));
for(const [k,a] of Object.entries(index.clips))check(cards.has(k)&&audio(a)&&!cards.get(k).audio,'Invalid indexed clip');
return {...t,topics:t.topics.map(x=>({...x,cards:x.cards.map(c=>Object.hasOwn(index.clips,c.id)?{...c,audio:index.clips[c.id]}:c)}))};
}
export function compose(target,o){
validateTarget(target);
check(fields(o,'schemaVersion id revision targetId targetRevision source readingTracks topics cards')&&version(o)&&o.targetId===target.id&&o.targetRevision===target.revision&&locale(o.source)&&fields(o.source,'lang label dir')&&o.id===o.source.lang+'--'+target.lang&&tracks(o.readingTracks),'Invalid overlay metadata/revision');
check(covers(o.topics,target.topics.map(t=>t.id))&&covers(o.cards,target.topics.flatMap(t=>t.cards.map(c=>c.id))),'Overlay coverage mismatch');
return {id:o.id,target,source:o.source,sourceTracks:o.readingTracks,topics:target.topics.map(t=>{
const title=o.topics[t.id];check(fields(title,'title')&&str(title.title),'Invalid overlay topic '+t.id);
return {id:t.id,title:t.title,sourceTitle:title.title,cards:t.cards.map(c=>{
const s=o.cards[c.id];check(fields(s,'situation cue nudge readings')&&str(s.situation)&&str(s.cue)&&(s.nudge===undefined||str(s.nudge))&&readings(s.readings,o.readingTracks),'Invalid overlay card '+c.id);
return {...c,answer:targetText(c),tokens:targetTokens(c),source:s};
})};
})};
}
export function validateCatalog(c){
check(fields(c,'schemaVersion paths')&&c.schemaVersion===2&&list(c.paths,p=>fields(p,'id sourceLang targetLang targetRef overlayRef')&&lang(p.sourceLang)&&lang(p.targetLang)&&id(p.id)&&p.id===p.sourceLang+'--'+p.targetLang&&typeof p.targetRef==='string'&&/^packs\/targets\/[A-Za-z0-9][A-Za-z0-9_-]*\.json$/.test(p.targetRef)&&p.overlayRef==='packs/overlays/'+p.id+'.json')&&unique(c.paths.map(p=>p.id)),'Invalid catalog');
return c;
}
// JSON.parse alone silently overwrites duplicate keys.
export function parsePack(raw){
const tokens=raw.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\]:,]|[^\s{}\[\]:,"]+/gu)??[],stack=[];
for(let i=0;i<tokens.length;i++){
const x=tokens[i];if(x==='{')stack.push(new Set());else if(x==='[')stack.push(null);
else if(x==='}'||x===']')stack.pop();
else if(x.startsWith('"')&&tokens[i+1]===':'&&stack.at(-1) instanceof Set){const k=JSON.parse(x),set=stack.at(-1);check(!set.has(k),'Duplicate JSON key '+k);set.add(k);}
}
return JSON.parse(raw);
}
export async function loadCatalog(fetcher=fetch){
const read=async p=>{const r=await fetcher('./'+p,{redirect:'error'});check(r.ok,'Pack unavailable: '+p);return parsePack(await r.text());};
const c=validateCatalog(await read('packs/catalog.json')),targets=new Map();
return Promise.all(c.paths.map(async p=>{
if(!targets.has(p.targetRef))targets.set(p.targetRef,read(p.targetRef).then(async t=>{validateTarget(t);return t.audioRef?attachAudio(t,await read(t.audioRef)):t;}));
const [t,o]=await Promise.all([targets.get(p.targetRef),read(p.overlayRef)]);
check(p.targetRef==='packs/targets/'+t.id+'.json'&&t.lang===p.targetLang&&o.id===p.id,'Catalog identity mismatch');
return compose(t,o);
}));
}
export function selectPackVoice(voices,target){
const local=voices.filter(v=>v.localService===true&&typeof v.lang==='string'),normalize=s=>s.replaceAll('_','-').toLowerCase();
for(const locale of target.voiceLocales){const l=normalize(locale),v=local.find(v=>l.endsWith('-*')?normalize(v.lang).startsWith(l.slice(0,-1)):normalize(v.lang)===l);if(v)return v;}
}
export function packDictionary(term,provider,target){
check(target.dictionaryIds.includes(provider),'Incompatible dictionary');
const word=term?.normalize('NFC').replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu,'');if(!word)return null;
if(provider==='cambridge')return 'https://dictionary.cambridge.org/search/english/direct/?q='+encodeURIComponent(word.replace(/[‘’]/gu,"'"));
check(provider==='google','Invalid dictionary');return 'https://www.google.com/search?q='+encodeURIComponent('define '+word);
}
