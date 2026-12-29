import {dueCards,today} from './progress.js';
import {loadCatalog,matchTiles,selectPackVoice,packDictionary} from './packs.js';
import {emptyV2,readV2,saveV2,validateBackup,pathProgress,pathPrefs,ratePath,setPathPreference,LEGACY_PATH} from './state-v2.js';
const doc=document,$=id=>doc.getElementById(id),main=$('main'),status=$('offlineStatus'),tts=window.speechSynthesis,voicePanel=$('voicePanel');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let tamil={};
let paths,pack,target,ids,state,prefs,saved,blocked=false,route='',shown=null,selected=[],tiles=[],exercise='',session=null,queue=[],sound=null,rec=null,micIn=null,micUrl=null,toastId,micId=0,playId=0,mode='',mic='idle';
const t=s=>saved?.global.uiLocale==='ta-IN'?(tamil[s]??s):s;
const locale=x=>`lang="${x.lang}" dir="${x.dir}"`;
const btn=(id,label,cls='',attrs='')=>`<button id=${id} class="${cls}" data-ui="${label}" ${attrs}>${t(label)}</button>`;
const on=(id,fn,event='click')=>$(id)?.addEventListener(event,fn),aria=(e,k,v)=>e.setAttribute('aria-'+k,v);
function notify(message){const toast=$('toast');toast.textContent=message;toast.hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>toast.hidden=true,4200);}
function sync(){state=pathProgress(saved,pack.id);prefs=pathPrefs(saved,pack);}
function persist(next,restore=false){try{if(blocked&&!restore)throw Error();saveV2(localStorage,next);saved=next;blocked=false;sync();return true;}catch{notify('Not saved: storage unavailable.');return false;}}
function choose(id){
const path=paths.find(p=>p.id===id);if(!path)return false;
if(path!==pack){dispose();neural?.leave(target?.id===path.target.id);voicePanel.replaceChildren();pack=path;target=pack.target;ids=new Set(path.topics.flatMap(t=>t.cards.map(c=>c.id)));route='';session=null;queue=[];sync();prefsUI();}
return true;
}
function dispose(){stop();endMic();}
let neural;const voices=()=>import('./voice/manager.js').then(m=>neural=m),opted=()=>localStorage.getItem('spoken-voice:'+target.id);
function go(hash){const dest='#/'+pack.id+hash;if(location.hash!==dest)location.hash=dest;else render();}
function topicFor(id){return pack.topics.find(t=>t.id===id);}
function begin(id){session={id,rated:new Set(),seen:new Set()};queue=id==='review'?dueCards(pack.topics,state):[];}
function render(){
let hash;try{hash=decodeURIComponent(location.hash.slice(1)||'/');}catch{hash='/invalid';}
if(hash==='main')return;
const scoped=hash.match(/^\/([A-Za-z0-9_-]+--[A-Za-z0-9_-]+)(\/.*)$/);
if(scoped){if(!choose(scoped[1]))return go('/');hash=scoped[2];}
else if(/^\/(topic|review|summary)\//.test(hash))choose(LEGACY_PATH);
if(saved.activePath!==pack.id)persist({...saved,activePath:pack.id});
if(hash===route)return;
const m=hash.match(/^\/(topic|review|summary)\/([A-Za-z0-9_-]+)(?:\/(\d+))?$/);
let topic,index,review=false;
if(hash==='/'){session=null;queue=[];}
else if(m?.[1]==='topic'&&m[3]!==undefined){topic=topicFor(m[2]);index=+m[3];if(!topic||!topic.cards[index])return go('/');if(session?.id!==topic.id)begin(topic.id);}
else if(m?.[1]==='review'&&m[3]===undefined&&/^\d+$/.test(m[2])){review=true;if(session?.id!=='review')begin('review');const p=queue[+m[2]];if(!p)return go('/');topic=topicFor(p.topicId);index=topic.cards.findIndex(c=>c.id===p.id);}
else if(!(m?.[1]==='summary'&&m[3]===undefined&&session?.id===m[2]&&session.seen.size))return go('/');
dispose();shown=null;selected=[];tiles=[];exercise='';route=hash;
if(topic)cardUI(topic,index,review,review?+m[2]:index);else if(hash==='/')homeUI();else summary(m[2]);
const h=main.querySelector('h1');h.tabIndex=-1;h.focus();
if(topic)try{if(opted())voices().then(m=>{if(route===hash&&mic==='idle')m.warm(target,undefined,shown);}).catch(()=>{});}catch{}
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
const select=()=>{if(choose(menu.value)){persist({...saved,activePath:pack.id});go('/');}};
update();source.onchange=()=>{update();select();};menu.onchange=select;
on('reviewBtn',()=>{begin('review');go('/review/0');});
main.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>enter(b.dataset.topic));
on('exportBtn',exportBackup);on('importBtn',()=>$('fileImport').click());on('fileImport',importBackup,'change');
}
function enter(id){const topic=topicFor(id);begin(id);go('/topic/'+id+'/'+Math.max(0,topic.cards.findIndex(c=>!state.ratings[c.id])));}
function cardUI(topic,index,review,pos){
const card=shown=topic.cards[index],total=review?queue.length:topic.cards.length,base=review?'/review/':'/topic/'+topic.id+'/',end='/summary/'+(review?'review':topic.id),rated=session.rated.has(card.id);
shuffle(card);session.seen.add(card.id);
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
on('homeBtn',()=>go('/'));on('answerBtn',()=>reveal(card,$('answerWords').hidden));
on('grammar',()=>{if($('grammar')?.open&&shown===card)reveal(card,true);},'toggle');
on('listenBtn',()=>mode==='target'?stop():listen(card,prefs.speechRate));
on('recordBtn',()=>mic==='recording'?stopMic():mic==='pending'?cancelMic():startMic());
on('playUser',()=>mode==='user'?stop():playOwn());
on('buildBtn',()=>{exercise=exercise?'':'build';buildUI(card);});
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
function shuffle(card){selected=[];tiles=card.tokens.map((value,id)=>({value,id}));for(let i=tiles.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}}
function buildUI(card){
aria($('buildBtn'),'pressed',!!exercise);const panel=$('exercisePanel');
if(!exercise){panel.innerHTML='';reveal(card,prefs.showAnswer);return;}
$('grammar').open=false;reveal(card,false);
panel.innerHTML=`<div class=exercise><h3 data-ui="Build the sentence">${t('Build the sentence')}</h3><div id=chosenWords class=tiles-target aria-label="Selected words" ${locale(target)}></div><div id=tileBank class=tile-bank aria-label="Available words" ${locale(target)}></div><div class=exercise-actions>${btn('checkTiles','Check answer','primary')}${btn('resetTiles','Reset')}</div><div id=tileFeedback role=status lang=en-IN></div></div>`;
drawTiles();on('resetTiles',()=>{shuffle(card);drawTiles();});
on('checkTiles',()=>{const ok=matchTiles(selected.map(x=>x.value),card,target.match),msg=$('tileFeedback');msg.className='note '+(ok?'ok':'err');msg.textContent=ok?'Correct! Well done.':'Not quite. Try again.';if(ok)reveal(card,true);});
}
function drawTiles(){
const draw=(id,items,other,attr,otherAttr)=>{
const el=$(id);el.innerHTML=items.map(x=>`<button class="tile ${attr==='selected'?'selected':''}" data-${attr}="${x.id}" aria-label="${attr==='selected'?'Remove':'Add'} ${esc(x.value)}">${esc(x.value)}</button>`).join('');
for(const b of el.children)b.onclick=()=>{const i=items.findIndex(x=>x.id===+b.dataset[attr]);other.push(items.splice(i,1)[0]);drawTiles();main.querySelector(`[data-${otherAttr}="${b.dataset[attr]}"]`)?.focus();};
};
draw('chosenWords',selected,tiles,'selected','tile');draw('tileBank',tiles,selected,'tile','selected');$('tileFeedback').textContent='';$('checkTiles').disabled=!selected.length;
}
function assess(card,pass){
if(session.rated.has(card.id)||!persist(ratePath(saved,pack.id,card.id,pass)))return;
session.rated.add(card.id);$('retryBtn').disabled=$('gotBtn').disabled=true;const r=state.ratings[card.id];$('ratingNote').textContent=`Saved · Box ${r.box} · Next review: ${r.due}`;$('nextBtn').focus();
}
function summary(id){
const topic=topicFor(id),next=topic&&pack.topics[pack.topics.indexOf(topic)+1];
main.innerHTML=`<section class=summary-card><h1>${t('Session complete')}</h1><p lang=en-IN>Rated <strong>${session.rated.size} of ${session.seen.size}</strong> cards visited.</p><div class=button-row>${btn('summaryHome','All topics')}${topic?btn('summaryContinue','Continue topic'):''}${next?`<button id=summaryNext class=primary>${t('Next topic')}: <span ${locale(target)}>${esc(next.title)}</span></button>`:''}</div></section>`;
on('summaryHome',()=>go('/'));on('summaryContinue',()=>enter(id));on('summaryNext',()=>enter(next.id));
}
function msg(text){const el=$('audioMsg');if(el)el.textContent=text;}
function media(){
if(!$('listenBtn'))return;
const busy=mic!=='idle',playing=mode==='target',own=mode==='user';
const control=(id,label,a,pressed,disabled)=>{const b=$(id);b.textContent=t(label);aria(b,'label',a);aria(b,'pressed',pressed);b.disabled=disabled;};
control('listenBtn',playing?'Stop':'Listen',playing?'Stop listening':'Listen',playing,busy);
control('recordBtn',mic==='pending'?'Cancel':mic==='idle'?'Record':mic==='stopping'?'Stopping…':'Stop',({pending:'Cancel recording',idle:'Record',stopping:'Stopping recording',recording:'Stop recording'})[mic],busy,false);
aria($('recordBtn'),'disabled',mic==='stopping');$('buildBtn').disabled=busy;
control('playUser',own?'Stop':'My voice',own?'Stop my voice':'My voice',own,busy);$('playUser').hidden=!micUrl;
}
function stop(){neural?.cancel();sound?.pause();try{tts?.cancel();}catch{}end(playId);}
function beginAudio(kind){if(mode)stop();mode=kind;media();return playId;}
function end(epoch,message=''){if(epoch!==playId)return;playId++;mode='';sound=null;neural?.clearAudio();media();msg(message);}
async function localVoice(epoch){
const deadline=performance.now()+2500;
while(epoch===playId){
const voice=selectPackVoice(tts.getVoices(),target);
if(voice||performance.now()>=deadline)return voice;
await delay(100);
}
}
async function speak(card,rate,epoch){
if(epoch!==playId)return;
if(!tts||!window.SpeechSynthesisUtterance){end(epoch,'Speech not supported.');return;}
const failed='Device speech failed. Try again.';
try{
msg(`Finding local ${target.label} voice…`);
const voice=await localVoice(epoch);if(epoch!==playId)return;
if(!voice){end(epoch,`No local ${target.label} voice available.`);return;}
const u=new SpeechSynthesisUtterance(card.answer);u.voice=voice;u.lang=voice.lang.replaceAll('_','-');u.rate=rate;
u.onend=()=>end(epoch);u.onerror=()=>end(epoch,failed);
msg(`Using device voice (${u.lang}).`);tts.speak(u);
}catch{end(epoch,failed);}
}
async function playAudio(src,rate,epoch,fallback){
const audio=sound=new Audio(src);audio.playbackRate=rate;
const fail=()=>{if(epoch!==playId||sound!==audio)return;audio.onended=audio.onerror=null;audio.pause();sound=null;fallback();};
audio.onended=()=>end(epoch);audio.onerror=fail;
try{await audio.play();if(epoch!==playId)audio.pause();}catch{fail();}
}
async function listen(card,rate){
if(mic!=='idle')return;const epoch=beginAudio('target');
try{
if(opted()){
const m=await voices();if(epoch!==playId)return;
msg('Preparing voice…');const result=await m.synthesize(target,card);if(epoch!==playId)return;
if(result)return playAudio(m.audioURL(result),rate,epoch,()=>speak(card,rate,epoch));
}}catch{return speak(card,rate,epoch);}
if(card.audio)return playAudio(new URL(card.audio.path,doc.baseURI).href,rate,epoch,()=>speak(card,rate,epoch));
await speak(card,rate,epoch);
}
function playOwn(){
if(!micUrl||mic!=='idle')return;const epoch=beginAudio('user');return playAudio(micUrl,1,epoch,()=>end(epoch,'Playback unavailable.'));
}
async function startMic(){
if(mic!=='idle')return;
if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){msg('Recording not supported.');return;}
stop();neural?.release();endMic();const epoch=micId;let stream;
mic='pending';media();msg('Waiting for mic permission…');
try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(epoch!==micId){stream.getTracks().forEach(t=>t.stop());return;}
const type=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
micIn=stream;const parts=[],recorder=new MediaRecorder(stream,type?{mimeType:type}:undefined);rec=recorder;
recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(epoch!==micId)return;micIn=null;rec=null;mic='idle';if(parts.length){micUrl=URL.createObjectURL(new Blob(parts,{type:recorder.mimeType||'audio/webm'}));msg('Recording ready.');}else msg('No audio captured.');media();};
recorder.onerror=()=>{if(epoch===micId){endMic();msg('Recording failed.');}};
recorder.start();mic='recording';media();msg('Recording… Speak now.');
}catch{stream?.getTracks().forEach(t=>t.stop());if(epoch===micId){endMic();msg('Mic permission unavailable.');}}
}
function stopMic(){if(mic==='recording'&&rec?.state==='recording'){mic='stopping';media();rec.stop();}}
function cancelMic(){endMic();msg('Recording cancelled.');}
function endMic(){micId++;if(rec){rec.onstop=null;rec.ondataavailable=null;rec.onerror=null;if(rec.state!=='inactive')rec.stop();}rec=null;micIn?.getTracks().forEach(t=>t.stop());micIn=null;if(micUrl)URL.revokeObjectURL(micUrl);micUrl=null;mic='idle';media();}
function exportBackup(){const blob=new Blob([JSON.stringify(saved,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=doc.createElement('a');a.href=url;a.download=`spoken-languages-progress-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function importBackup(ev){const file=ev.target.files?.[0];ev.target.value='';if(!file)return;if(file.size>1000000){notify('Backup too large.');return;}
try{const proposed=validateBackup(JSON.parse(await file.text()));if(!confirm('Replace all progress with this backup? Unavailable records are retained.'))return;if(!persist(proposed,true))return;choose(proposed.activePath)||choose(LEGACY_PATH);session=null;queue=[];prefsUI();notify('Backup restored successfully.');route='';go('/');}catch(e){notify(`Import rejected: ${e.message}`);}}
const retry=$('retryOffline'),settings=$('settingsPanel');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function within(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timeout')),ms);})]).finally(()=>clearTimeout(timer));}
const sw=navigator.serviceWorker;
let checking=false,reg,changed=false,hadSW=!!sw?.controller;
const busy=()=>mic!=='idle'||micUrl||voicePanel.dataset.installing;
function updateUI(){if(changed||reg?.waiting&&hadSW){retry.hidden=false;retry.textContent=retry.dataset.ui=changed?'Reload app':'Update app';}}
function checkSW(){updateUI();if(hadSW&&!doc.hidden&&navigator.onLine&&!reg?.waiting)reg?.update().then(updateUI,()=>{});}
async function offline(again=false){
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
try{const result=new Promise(resolve=>c.port1.onmessage=e=>resolve(e.data?.ready));worker.postMessage({type:again?'RETRY_CACHE':'CACHE_STATUS'},[c.port2]);ok=await within(result,12000);}finally{c.port1.close();}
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
function pref(key,value){
let next=saved;
if(key==='speechRate'||key==='uiLocale')next={...next,global:{...next.global,[key]:value}};
else if(key==='dictionary')next={...next,dictionaries:{...next.dictionaries,[target.id]:value}};
else next=setPathPreference(next,pack.id,key,value);
if(!persist(next)){prefsUI();return;}
if(key==='uiLocale'){prefsUI();if(route==='/')homeUI();else if(route.startsWith('/summary/'))summary(session.id);if(shown){$('answerBtn').textContent=t($('answerWords').hidden?'Reveal':'Hide');media();}return;}
if(shown){
if(key==='showAnswer')reveal(shown,value&&!exercise);
if(key==='dictionary'&&!$('answerWords').hidden)reveal(shown,true);
main.querySelectorAll('[data-reading]').forEach(e=>{if(e.dataset.reading===key)e.hidden=!value;});
}
}
async function start(){try{tts?.getVoices();}catch{}
try{[paths,tamil]=await Promise.all([loadCatalog(),fetch('./packs/ui/ta-IN.json').then(r=>{if(!r.ok)throw Error('Missing UI locale');return r.json();})]);
try{saved=readV2(localStorage);}catch{saved=emptyV2();blocked=true;notify('Saved progress unavailable. Import a backup.');}
choose(saved.activePath)||choose(LEGACY_PATH)||choose(paths[0].id);
on('voiceBtn',async()=>{const p=voicePanel,path=pack;if(p.dataset.installing)return;try{const m=await voices();if(pack===path)m.settings(p,target,()=>listen(path.topics[0].cards[0],prefs.speechRate),stop);}catch{p.textContent='Voice settings unavailable. Reopen online or update app.';checkSW();}});
on('settingsBtn',()=>{settings.hidden=!settings.hidden;aria($('settingsBtn'),'expanded',!settings.hidden);});
on('showEnglish',e=>pref('showAnswer',e.target.checked),'change');
on('speechRate',e=>{$('speedValue').textContent=e.target.value+'%';pref('speechRate',+e.target.value/100);},'input');
on('dictionary',e=>pref('dictionary',e.target.value),'change');on('uiLocale',e=>pref('uiLocale',e.target.value),'change');
doc.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus();};addEventListener('hashchange',render);render();$('settingsBtn').disabled=false;offline();
}catch(e){main.innerHTML=`<h1>Lessons unavailable</h1><p>${esc(e.message)}</p><button onclick="location.reload()">Try again</button>`;}}
addEventListener('pagehide',()=>{dispose();neural?.leave();});addEventListener('pageshow',e=>{if(e.persisted)media();});start();
