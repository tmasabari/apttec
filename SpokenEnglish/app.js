import {dueCards,today} from './progress.js';
import {loadCatalog,packDictionary} from './packs.js';
import {pathProgress,pathPrefs,ratePath,setPathPreference,LEGACY_PATH} from './state-v2.js';
import {emptyDevice,readDevice,updateDevice,replaceDevice,validateDevice,persistence} from './device-storage.js';
const doc=document,$=id=>doc.getElementById(id),main=$('main'),status=$('offlineStatus'),tts=window.speechSynthesis,voicePanel=$('voicePanel');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let tamil={};
let paths,pack,target,ids,state,prefs,saved,blocked=false,route='',shown=null,exercise='',session=null,queue=[],toastId;
const t=s=>saved?.global.uiLocale==='ta-IN'?(tamil[s]??s):s;
const locale=x=>`lang="${x.lang}" dir="${x.dir}"`;
const btn=(id,label,cls='',attrs='')=>`<button id=${id} class="${cls}" data-ui="${label}" ${attrs}>${t(label)}</button>`;
const on=(id,fn,event='click')=>$(id)?.addEventListener(event,fn),aria=(e,k,v)=>e.setAttribute('aria-'+k,v);
function notify(message){const toast=$('toast');toast.textContent=message;toast.hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>toast.hidden=true,4200);}
function sync(){state=pathProgress(saved,pack.id);prefs=pathPrefs(saved,pack);}
let writes=0,epoch=0;
async function persist(change,restore=false){
writes++;epoch++;
try{if(blocked&&!restore)throw Error();const next=await (restore?replaceDevice(change):updateDevice(change)),before=prefs;saved=next;blocked=false;sync();if(!restore)try{applyPrefs(before);}catch{}return true;}
catch{notify('Not saved: storage unavailable. Export a backup if possible.');return false;}finally{writes--;}
}
async function refreshData(){
try{if(!writes&&pack){const e=epoch,next=await readDevice();if(!writes&&e===epoch&&(blocked||JSON.stringify(saved)!==JSON.stringify(next))){const before=prefs;saved=next;blocked=false;sync();applyPrefs(before,true);}}}catch{}
}
function choose(id){
const path=paths.find(p=>p.id===id);if(!path)return false;
if(path!==pack){dispose();neural?.leave(target?.id===path.target.id);voicePanel.replaceChildren();pack=path;target=pack.target;ids=new Set(path.topics.flatMap(t=>t.cards.map(c=>c.id)));route='';session=null;queue=[];sync();prefsUI();}
return true;
}
let player,loading;
const stop=()=>player?.stop(),media=()=>player?.media();
function loadMedia(){
return loading??=import('./lesson-media.js').then(m=>player=m.createMedia({$,t,aria,getTarget:()=>target,getNeural:()=>neural,voices,opted,main,btn,on,esc,locale,reveal,getExercise:()=>exercise,getPrefs:()=>prefs})).catch(e=>{loading=null;throw e;});
}
function dispose(){stop();player?.endMic();}
let neural;const voices=()=>import('./voice/manager.js').then(m=>neural=m),opted=async()=>!!(await readDevice()).voices[target.id];
function go(hash){const dest='#/'+pack.id+hash;if(location.hash!==dest)location.hash=dest;else render();}
function topicFor(id){return pack.topics.find(t=>t.id===id);}
function begin(id){session={id,rated:new Set(),seen:new Set()};queue=id==='review'?dueCards(pack.topics,state):[];}
function render(){
let hash;try{hash=decodeURIComponent(location.hash.slice(1)||'/');}catch{hash='/invalid';}
if(hash==='main')return;
const scoped=hash.match(/^\/([A-Za-z0-9_-]+--[A-Za-z0-9_-]+)(\/.*)$/);
if(scoped){if(!choose(scoped[1]))return go('/');hash=scoped[2];}
else if(/^\/(topic|review|summary)\//.test(hash))choose(LEGACY_PATH);
const pathId=pack.id;if(saved.activePath!==pathId)persist(s=>({...s,activePath:pathId}));
if(hash===route)return;
const m=hash.match(/^\/(topic|review|summary)\/([A-Za-z0-9_-]+)(?:\/(\d+))?$/);
let topic,index,review=false;
if(hash==='/'){session=null;queue=[];}
else if(m?.[1]==='topic'&&m[3]!==undefined){topic=topicFor(m[2]);index=+m[3];if(!topic||!topic.cards[index])return go('/');if(session?.id!==topic.id)begin(topic.id);}
else if(m?.[1]==='review'&&m[3]===undefined&&/^\d+$/.test(m[2])){review=true;if(session?.id!=='review')begin('review');const p=queue[+m[2]];if(!p)return go('/');topic=topicFor(p.topicId);index=topic.cards.findIndex(c=>c.id===p.id);}
else if(!(m?.[1]==='summary'&&m[3]===undefined&&session?.id===m[2]&&session.seen.size))return go('/');
dispose();shown=null;exercise='';route=hash;
if(topic)cardUI(topic,index,review,review?+m[2]:index);else if(hash==='/')homeUI();else summary(m[2]);
const h=main.querySelector('h1');h.tabIndex=-1;h.focus();
if(topic)opted().then(ok=>ok&&voices().then(m=>{if(pack.id===pathId&&route===hash&&(!player||player.mic==='idle'))m.warm(target,undefined,shown);})).catch(()=>{});
}
function homeUI(){
const due=dueCards(pack.topics,state),done=Object.keys(state.ratings).filter(id=>ids.has(id)).length;
main.innerHTML=`<h1>${t('Choose a topic')}</h1><div class=path-select><label>${t('Source language')}<select id=sourceLang></select></label><label>${t('Target language')}<select id=targetLang></select></label></div>
<p class=fine id=betaNotice lang=en-IN>Beta: unreviewed lessons. Device voices by default.</p>
<section class=stats>${[[done+'/'+ids.size,'Practised'],[due.length,'Due'],[state.streak,'Streak']].map(([v,l])=>`<div class=stat><b>${v}</b><span>${t(l)}</span></div>`).join('')}</section>
<div class=toolbar><span class=fine>5–8 cards</span><button id=reviewBtn class=primary ${due.length?'':'disabled'}>${t('Review Due')} (${due.length})</button></div>
<div class=panel><table class=topic-table><thead><tr>${['Topic','Progress','Practice'].map(x=>`<th>${t(x)}</th>`).join('')}</tr></thead><tbody>${pack.topics.map(topic=>{const n=topic.cards.filter(c=>state.ratings[c.id]).length;return `<tr><td class=topic-title><span ${locale(target)}>${esc(topic.title)}</span><small ${locale(pack.source)}>${esc(topic.sourceTitle)}</small></td><td class=fine>${n}/${topic.cards.length}<br>${due.filter(x=>x.topicId===topic.id).length} ${t('Due')}</td><td><button class=small data-topic="${topic.id}" aria-label="${esc(t(n?'Continue':'Start')+' '+topic.title)}">${t(n?'Continue':'Start')} →</button></td></tr>`;}).join('')}</tbody></table></div>
<section class=backup>${btn('exportBtn','Export progress','small')}${btn('importBtn','Import progress','small')}<input id=fileImport type=file accept="application/json,.json" hidden></section>`;
const source=$('sourceLang'),menu=$('targetLang');
const options=(el,values,chosen)=>el.replaceChildren(...values.map(([id,label])=>new Option(label,id,false,id===chosen)));
options(source,[...new Map(paths.map(p=>[p.source.lang,p.source.label]))],pack.source.lang);
const update=()=>options(menu,paths.filter(p=>p.source.lang===source.value).map(p=>[p.id,p.target.label]),pack.id);
const select=()=>{if(choose(menu.value))go('/');};
update();source.onchange=()=>{update();select();};menu.onchange=select;
on('reviewBtn',()=>{begin('review');go('/review/0');});
main.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>enter(b.dataset.topic));
on('exportBtn',exportBackup);on('importBtn',()=>$('fileImport').click());on('fileImport',importBackup,'change');
}
function enter(id){const topic=topicFor(id);begin(id);go('/topic/'+id+'/'+Math.max(0,topic.cards.findIndex(c=>!state.ratings[c.id])));}
function cardUI(topic,index,review,pos){
const card=shown=topic.cards[index],total=review?queue.length:topic.cards.length,base=review?'/review/':'/topic/'+topic.id+'/',end='/summary/'+(review?'review':topic.id),rated=session.rated.has(card.id);
player?.shuffle(card);session.seen.add(card.id);
main.innerHTML=`<article class=lesson><div class=lesson-toolbar>${btn('homeBtn','Topics','linkish')}<h1 class=lesson-label>${review?t('Review'):`<span ${locale(target)}>${esc(topic.title)}</span>`} · ${pos+1}/${total}</h1></div>
<div class=progress role=progressbar aria-label=Progress aria-valuenow="${pos+1}" aria-valuemax="${total}"><div style="width:${(pos+1)/total*100}%"></div></div>
<section class=cue ${locale(pack.source)}><div class=context>${esc(card.source.situation)}</div><div class=tamil>${esc(card.source.cue)}</div>${readings(card.source.readings,pack.sourceTracks,'source')}</section>
<section class=answer><div class=answer-head><span lang=en-IN>${esc(target.label)}</span>${btn('answerBtn','Reveal','linkish','aria-expanded=false aria-controls=answerWords')}</div><div id=answerWords class=answer-words ${locale(target)} hidden></div><div id=targetReadings hidden></div><p id=lookupHint class=fine lang=en-IN hidden></p></section>
<div class=activities>${btn('listenBtn','Listen','activity primary','aria-pressed=false')}${btn('recordBtn','Record','activity','aria-pressed=false')}${btn('buildBtn','Build','activity','data-ex=build aria-pressed=false')}</div>
${btn('playUser','My voice','my-voice','aria-pressed=false hidden')}<div id=audioMsg class="fine audio-msg" role=status lang=en-IN></div><section id=exercisePanel></section>
<details class=grammar id=grammar ${card.source.nudge?'':'hidden'}><summary data-ui="Why this works">${t('Why this works')}</summary><p ${locale(pack.source)}>${esc(card.source.nudge??'')}</p></details>
${topic.id==='health'?'<p lang=en-IN class=fine>Language practice, not medical advice.</p>':''}<section class=assessment><p data-ui="Remembered?">${t('Remembered?')}</p><div class=button-row>${btn('retryBtn','Retry','danger',rated?'disabled':'')}${btn('gotBtn','Got it','success',rated?'disabled':'')}</div><div id=ratingNote class=fine role=status lang=en-IN>${rated?'Rated in this session.':'Set review date.'}</div></section>
<nav class=bottom-nav>${btn('prevBtn','Previous','',pos===0?'disabled':'')}${btn('nextBtn',pos===total-1?'Summary':'Next')}</nav>${btn('finishBtn','Finish session','small finish')}</article>`;
reveal(card,prefs.showAnswer);media();
if(!player){$('listenBtn').disabled=$('recordBtn').disabled=$('buildBtn').disabled=true;loadMedia().then(m=>{if(shown===card)m.shuffle(card);media();},()=>notify('Media unavailable; reopen online.'));}
on('homeBtn',()=>go('/'));on('answerBtn',()=>reveal(card,$('answerWords').hidden));
on('grammar',()=>{if($('grammar')?.open&&shown===card)reveal(card,true);},'toggle');
on('listenBtn',()=>player.mode==='target'?stop():player.listen(card,prefs.speechRate));
on('recordBtn',()=>player.mic==='recording'?player.stopMic():player.mic==='pending'?player.cancelMic():player.startMic());
on('playUser',()=>player.mode==='user'?stop():player.playOwn());
on('buildBtn',()=>{exercise=exercise?'':'build';player.buildUI(card);});
on('retryBtn',()=>assess(card,false));on('gotBtn',()=>assess(card,true));
on('prevBtn',()=>go(base+(pos-1)));on('nextBtn',()=>go(pos===total-1?end:base+(pos+1)));on('finishBtn',()=>go(end));
}
function readings(values,tracks,side){return tracks.filter(t=>values?.[t.id]).map(t=>`<p class=translit data-reading="${side}-${t.id}" lang="${t.lang}" dir=auto ${prefs.readings[side+'-'+t.id]?'':'hidden'}>${esc(values[t.id])}</p>`).join('');}
function reveal(card,show){
const words=$('answerWords'),track=$('targetReadings'),hint=$('lookupHint'),button=$('answerBtn');
aria(button,'expanded',show);button.textContent=t(show?'Hide':'Reveal');words.hidden=track.hidden=hint.hidden=!show;
if(!show){words.textContent=track.textContent='';return;}
const provider=prefs.dictionary,name=provider==='google'?'Google':'Cambridge';
words.innerHTML=card.segments.map(s=>{if(typeof s==='string')return esc(s);const url=packDictionary(s.lookup===undefined?(s.tile??s.text):s.lookup,provider,target);return url?`<a href="${esc(url)}" target=_blank rel="noopener noreferrer" referrerpolicy=no-referrer>${esc(s.text)}</a>`:esc(s.text);}).join('');
track.innerHTML=readings(card.readings,target.readingTracks,'target');hint.textContent='Tap a word for '+name+' lookup (online)';
}
async function assess(card,pass){
const current=session,path=pack.id,day=today();
if(current.rated.has(card.id)||$('gotBtn').disabled)return;
$('retryBtn').disabled=$('gotBtn').disabled=true;
const nav=['prevBtn','nextBtn','finishBtn','homeBtn'].map($).filter(b=>!b.disabled);nav.forEach(b=>b.disabled=true);
const ok=await persist(s=>ratePath(s,path,card.id,pass,day));nav.forEach(b=>b.disabled=false);
if(ok)current.rated.add(card.id);
if(current!==session||shown!==card)return;
if(!ok){$('retryBtn').disabled=$('gotBtn').disabled=false;return;}
const r=state.ratings[card.id];$('ratingNote').textContent=`Saved · Box ${r.box} · Next review: ${r.due}`;$('nextBtn').focus();
}
function summary(id){
const topic=topicFor(id),next=topic&&pack.topics[pack.topics.indexOf(topic)+1];
main.innerHTML=`<section class=summary-card><h1>${t('Session complete')}</h1><p lang=en-IN>Rated <strong>${session.rated.size} of ${session.seen.size}</strong> cards visited.</p><div class=button-row>${btn('summaryHome','All topics')}${topic?btn('summaryContinue','Continue topic'):''}${next?`<button id=summaryNext class=primary>${t('Next topic')}: <span ${locale(target)}>${esc(next.title)}</span></button>`:''}</div></section>`;
on('summaryHome',()=>go('/'));on('summaryContinue',()=>enter(id));on('summaryNext',()=>enter(next.id));
}
async function exportBackup(){if(blocked){notify('Original data retained; export unavailable.');return;}let data;try{data=await readDevice();}catch{notify('Storage unavailable.');return;}const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=doc.createElement('a');a.href=url;a.download=`spoken-languages-progress-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function importBackup(ev){const file=ev.target.files?.[0];ev.target.value='';if(!file)return;if(file.size>1000000){notify('Backup too large.');return;}
try{const raw=JSON.parse(await file.text()),proposed=validateDevice(raw);if(busy())return notify('Finish current activity first.');if(!confirm('Replace all progress with this backup? Unavailable records are retained.'))return;if(!await (raw.version!==3&&!blocked?persist(s=>({...proposed,voices:s.voices,consents:s.consents})):persist(proposed,true)))return;neural?.leave();voicePanel.replaceChildren();choose(proposed.activePath)||choose(LEGACY_PATH);session=null;queue=[];prefsUI();notify('Backup restored successfully.');route='';go('/');}catch(e){notify(`Import rejected: ${e.message}`);}}
const retry=$('retryOffline'),settings=$('settingsPanel');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function within(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timeout')),ms);})]).finally(()=>clearTimeout(timer));}
const sw=navigator.serviceWorker;
let checking=false,reg,changed=false,hadSW=!!sw?.controller;
const busy=()=>writes||player?.busy||voicePanel.dataset.installing;
function updateUI(){if(changed||reg?.waiting&&hadSW){retry.hidden=false;retry.textContent=retry.dataset.ui=changed?'Reload app':'Update app';}}
function checkSW(){updateUI();if(hadSW&&!doc.hidden&&navigator.onLine&&!reg?.waiting)reg?.update().then(updateUI,()=>{});}
async function offline(again=false,reset=false){
if(checking)return;checking=true;retry.hidden=true;status.textContent='Checking offline…';status.classList.remove('ready');
try{
if(!sw)throw Error();
if(!reg||again&&!reg.active){
reg=await within(sw.register('./sw.js',{updateViaCache:'none'}),8000);
const watch=()=>{if(reg.installing)reg.installing.onstatechange=updateUI;};
reg.onupdatefound=watch;watch();checkSW();
}
if(again)await within(reg.update(),8000).catch(()=>{});
await within(sw.ready,12000);
for(let i=0;!sw.controller&&i<30;i++)await delay(100);
const worker=sw.controller;if(!worker)throw Error();
const c=new MessageChannel();let ok;
try{const result=new Promise(resolve=>c.port1.onmessage=e=>resolve(e.data?.ready));worker.postMessage({type:reset?'RESET_CACHE':again?'RETRY_CACHE':'CACHE_STATUS'},[c.port2]);ok=await within(result,12000);}finally{c.port1.close();}
status.textContent=ok?'● Offline ready':'Offline incomplete';status.classList.toggle('ready',!!ok);retry.hidden=!!ok;
}catch{status.textContent='Offline setup incomplete';retry.hidden=false;}finally{checking=false;updateUI();}
}
retry.onclick=()=>{
if(changed||reg?.waiting&&hadSW){
if(busy()){notify('Finish recording/download first.');return;}
if(changed)location.reload();else reg.waiting.postMessage({type:'ACTIVATE_UPDATE'});return;
}
offline(true);
};
if(sw){
sw.addEventListener('controllerchange',()=>{
if(hadSW){changed=true;if(!busy())location.reload();else updateUI();}
else{hadSW=true;if(!checking)offline();}
});
doc.addEventListener('visibilitychange',checkSW);
addEventListener('online',checkSW);
setInterval(checkSW,300000);
}
function prefsUI(){
const p=prefs;$('showEnglish').checked=p.showAnswer;$('speechRate').value=p.speechRate*100;$('speedValue').textContent=$('speechRate').value+'%';
$('dictionary').replaceChildren(...target.dictionaryIds.map(id=>new Option(id==='google'?'Google':'Cambridge',id,false,id===p.dictionary)));
$('uiLocale').value=p.uiLocale;doc.documentElement.lang=main.lang=p.uiLocale;
doc.querySelectorAll('[data-ui]').forEach(e=>e.textContent=t(e.dataset.ui));
$('readingSettings').innerHTML=[['source',pack.sourceTracks],['target',target.readingTracks]].flatMap(([side,tracks])=>tracks.map(t=>`<label class=switch-label><input type=checkbox role=switch data-track="${side}-${t.id}" ${p.readings[side+'-'+t.id]?'checked':''}>${esc(t.label)}</label>`)).join('');
$('readingSettings').querySelectorAll('[data-track]').forEach(e=>e.onchange=()=>pref(e.dataset.track,e.checked));
}
async function pref(key,value){
const path=pack.id,targetId=target.id;
const ok=await persist(next=>{
if(key==='speechRate'||key==='uiLocale')next={...next,global:{...next.global,[key]:value}};
else if(key==='dictionary')next={...next,dictionaries:{...next.dictionaries,[targetId]:value}};
else next=setPathPreference(next,path,key,value);return next;});
if(!ok&&path===pack.id)applyPrefs(prefs,true);
}
function applyPrefs(before,refresh=false){
if(refresh||before.uiLocale!==prefs.uiLocale){prefsUI();if(route==='/')homeUI();else if(route.startsWith('/summary/'))summary(session.id);}
if(shown&&$('answerWords')){
const toggle=before.showAnswer!==prefs.showAnswer,show=toggle?prefs.showAnswer&&!exercise:!$('answerWords').hidden;
if(toggle||before.dictionary!==prefs.dictionary)reveal(shown,show);
$('answerBtn').textContent=t(show?'Hide':'Reveal');media();
main.querySelectorAll('[data-reading]').forEach(e=>e.hidden=!prefs.readings[e.dataset.reading]);
}
}
async function start(){try{tts?.getVoices();}catch{}
try{[paths,tamil]=await Promise.all([loadCatalog(),fetch('./packs/ui/ta-IN.json').then(r=>{if(!r.ok)throw Error('Missing UI locale');return r.json();})]);
try{saved=await readDevice();}catch{saved=emptyDevice();blocked=true;notify('Saved progress unavailable. Import a backup.');}
choose(saved.activePath)||choose(LEGACY_PATH)||choose(paths[0].id);
on('voiceBtn',async()=>{const p=voicePanel,path=pack;if(p.dataset.installing)return;try{const [m,media]=await Promise.all([voices(),loadMedia()]);if(pack===path)m.settings(p,target,()=>media.listen(path.topics[0].cards[0],prefs.speechRate),stop);}catch{p.textContent='Voice settings unavailable. Reopen online or update app.';checkSW();}});
on('settingsBtn',()=>{settings.hidden=!settings.hidden;aria($('settingsBtn'),'expanded',!settings.hidden);});
async function storageStatus(request=false){$('storageStatus').textContent=await persistence(request);}
on('persistStorage',()=>storageStatus(true));storageStatus();
on('resetCache',()=>{if(!navigator.onLine)return notify('Go online to rebuild the app cache.');offline(true,true);});
on('resetData',async()=>{if(busy())return notify('Finish current activity first.');if(!confirm('Delete all learning progress and preferences on this device? Installed voice files will remain. Export a backup first.'))return;if(await persist(emptyDevice(),true)){neural?.leave();location.hash='';location.reload();}});
addEventListener('focus',refreshData);
on('showEnglish',e=>pref('showAnswer',e.target.checked),'change');
on('speechRate',e=>{$('speedValue').textContent=e.target.value+'%';pref('speechRate',+e.target.value/100);},'input');
on('dictionary',e=>pref('dictionary',e.target.value),'change');on('uiLocale',e=>pref('uiLocale',e.target.value),'change');
doc.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus();};addEventListener('hashchange',render);render();$('settingsBtn').disabled=false;offline();
}catch(e){main.innerHTML=`<h1>Lessons unavailable</h1><p>${esc(e.message)}</p><button onclick="location.reload()">Try again</button>`;}}
addEventListener('pagehide',()=>{dispose();neural?.leave();});addEventListener('pageshow',e=>{if(e.persisted)media();});start();
