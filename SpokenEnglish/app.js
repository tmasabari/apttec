import {dueCards,today} from './progress.js';
import {loadCatalog,matchTiles,selectPackVoice,packDictionary} from './packs.js';
import {emptyV2,readV2,saveV2,validateBackup,pathProgress,pathPrefs,ratePath,setPathPreference,LEGACY_PATH} from './state-v2.js';
const $=id=>document.getElementById(id),main=$('main'),status=$('offlineStatus');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tamil={
'Settings':'அமைப்புகள்','Show answer':'பதிலைக் காட்டு','Speed':'வேகம்','Dictionary':'அகராதி','Interface language':'காட்சி மொழி','Source language':'மூல மொழி','Target language':'இலக்கு மொழி','Choose a topic':'தலைப்புகள்','Practised':'பயிற்சி','Due':'மீள்பயிற்சி','Streak':'தொடர்','Topic':'தலைப்பு','Progress':'முன்னேற்றம்','Practice':'பயிற்சி','Review Due':'மீள்பயிற்சி','Start':'தொடங்கு','Continue':'தொடர்','Topics':'தலைப்புகள்','Review':'மீள்பயிற்சி','Reveal':'காட்டு','Hide':'மறை','Listen':'கேள்','Stop':'நிறுத்து','Record':'பதிவு','Cancel':'ரத்து','My voice':'என் குரல்','Build':'உருவாக்கு','Why this works':'விளக்கம்','Remembered?':'நினைவில் உள்ளதா?','Retry':'மீண்டும்','Got it':'புரிந்தது','Previous':'முந்தையது','Next':'அடுத்து','Summary':'சுருக்கம்','Finish session':'முடி','Check answer':'சரிபார்','Reset':'மீட்டமை','Session complete':'பயிற்சி முடிந்தது','All topics':'தலைப்புகள்','Continue topic':'தொடர்','Next topic':'அடுத்த தலைப்பு','Export progress':'ஏற்றுமதி','Import progress':'இறக்குமதி','Build the sentence':'வாக்கியம் அமை','Retry offline setup':'மீண்டும்'
};
let paths,pack,ids,state,prefs,saved,blocked=false,route='',cardNow=null,selected=[],tiles=[],exercise='',session=null,queue=[],audioNow=null,recording=null,micStream=null,micUrl=null,toastTimer,micGen=0,playGen=0,playback='',mic='idle';
const t=s=>saved?.global.uiLocale==='ta-IN'?(tamil[s]??s):s;
const locale=x=>`lang="${x.lang}" dir="${x.dir}"`;
const btn=(id,label,cls='',attrs='')=>`<button id="${id}" class="${cls}" data-ui="${label}" ${attrs}>${t(label)}</button>`;
const on=(id,fn,event='click')=>$(id)?.addEventListener(event,fn);
function notify(message){const toast=$('toast');toast.textContent=message;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,4200);}
function syncState(){state=pathProgress(saved,pack.id);prefs=pathPrefs(saved,pack);}
function persist(next,restore=false){try{if(blocked&&!restore)throw Error();saveV2(localStorage,next);saved=next;blocked=false;syncState();return true;}catch{notify('Changes were not saved: storage unavailable.');return false;}}
function choosePath(id){
const path=paths.find(p=>p.id===id);if(!path)return false;
if(path!==pack){dispose();pack=path;ids=new Set(path.topics.flatMap(t=>t.cards.map(c=>c.id)));route='';session=null;queue=[];syncState();prefsUI();}
return true;
}
function dispose(){stopPlay();disposeMic();}
function navigate(hash){const dest='#/'+pack.id+hash;if(location.hash!==dest)location.hash=dest;else render();}
function findTopic(id){return pack.topics.find(t=>t.id===id);}
function beginSession(id){session={id,rated:new Set(),seen:new Set()};queue=id==='review'?dueCards(pack.topics,state):[];}
function render(){
let hash;try{hash=decodeURIComponent(location.hash.slice(1)||'/');}catch{hash='/invalid';}
if(hash==='main')return;
const scoped=hash.match(/^\/([A-Za-z0-9_-]+--[A-Za-z0-9_-]+)(\/.*)$/);
if(scoped){if(!choosePath(scoped[1]))return navigate('/');hash=scoped[2];}
else if(/^\/(topic|review|summary)\//.test(hash))choosePath(LEGACY_PATH);
if(saved.activePath!==pack.id)persist({...saved,activePath:pack.id});
if(hash===route)return;
const m=hash.match(/^\/(topic|review|summary)\/([A-Za-z0-9_-]+)(?:\/(\d+))?$/);
let topic,index,review=false;
if(hash==='/'){session=null;queue=[];}
else if(m?.[1]==='topic'&&m[3]!==undefined){topic=findTopic(m[2]);index=+m[3];if(!topic||!topic.cards[index])return navigate('/');if(session?.id!==topic.id)beginSession(topic.id);}
else if(m?.[1]==='review'&&m[3]===undefined&&/^\d+$/.test(m[2])){review=true;if(session?.id!=='review')beginSession('review');const p=queue[+m[2]];if(!p)return navigate('/');topic=findTopic(p.topicId);index=topic.cards.findIndex(c=>c.id===p.id);}
else if(!(m?.[1]==='summary'&&m[3]===undefined&&session?.id===m[2]&&session.seen.size))return navigate('/');
dispose();cardNow=null;selected=[];tiles=[];exercise='';route=hash;
if(topic)cardUI(topic,index,review,review?+m[2]:index);else if(hash==='/')homeUI();else summaryUI(m[2]);
const h=main.querySelector('h1');h.tabIndex=-1;h.focus();
}
function homeUI(){
const due=dueCards(pack.topics,state),done=Object.keys(state.ratings).filter(id=>ids.has(id)).length;
main.innerHTML=`<h1>${t('Choose a topic')}</h1><div class="path-select"><label>${t('Source language')}<select id="sourceLang"></select></label><label>${t('Target language')}<select id="targetLang"></select></label></div>
<p class="fine" id="betaNotice" lang="en-IN">Beta: draft lessons, not yet human-reviewed. Audio uses device voices when available.</p>
<section class="stats">${[[done+'/'+ids.size,'Practised'],[due.length,'Due'],[state.streak,'Streak']].map(([v,l])=>`<div class="stat"><b>${v}</b><span>${t(l)}</span></div>`).join('')}</section>
<div class="toolbar"><span class="fine">5–8 cards</span><button id="reviewBtn" class="primary" ${due.length?'':'disabled'}>${t('Review Due')} (${due.length})</button></div>
<div class="panel"><table class="topic-table"><thead><tr>${['Topic','Progress','Practice'].map(x=>`<th>${t(x)}</th>`).join('')}</tr></thead><tbody>${pack.topics.map(topic=>{const n=topic.cards.filter(c=>state.ratings[c.id]).length;return `<tr><td class="topic-title"><span ${locale(pack.target)}>${esc(topic.title)}</span><small ${locale(pack.source)}>${esc(topic.sourceTitle)}</small></td><td class="fine">${n}/${topic.cards.length}<br>${due.filter(x=>x.topicId===topic.id).length} ${t('Due')}</td><td><button class="small" data-topic="${topic.id}" aria-label="${esc(t(n?'Continue':'Start')+' '+topic.title)}">${t(n?'Continue':'Start')} →</button></td></tr>`;}).join('')}</tbody></table></div>
<section class="backup">${btn('exportBtn','Export progress','small')}${btn('importBtn','Import progress','small')}<input id="fileImport" type="file" accept="application/json,.json" hidden></section>`;
const source=$('sourceLang'),target=$('targetLang');
const options=(el,values,chosen)=>el.replaceChildren(...values.map(([id,label])=>new Option(label,id,id===chosen,id===chosen)));
options(source,[...new Map(paths.map(p=>[p.source.lang,p.source.label]))],pack.source.lang);
const update=()=>options(target,paths.filter(p=>p.source.lang===source.value).map(p=>[p.id,p.target.label]),pack.id);
const select=()=>{if(choosePath(target.value)){persist({...saved,activePath:pack.id});navigate('/');}};
update();source.onchange=()=>{update();select();};target.onchange=select;
on('reviewBtn',()=>{beginSession('review');navigate('/review/0');});
main.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>enterTopic(b.dataset.topic));
on('exportBtn',exportProgress);on('importBtn',()=>$('fileImport').click());on('fileImport',importProgress,'change');
}
function enterTopic(id){const topic=findTopic(id);beginSession(id);navigate('/topic/'+id+'/'+Math.max(0,topic.cards.findIndex(c=>!state.ratings[c.id])));}
function cardUI(topic,index,review,pos){
const card=cardNow=topic.cards[index],total=review?queue.length:topic.cards.length,base=review?'/review/':'/topic/'+topic.id+'/',end='/summary/'+(review?'review':topic.id),rated=session.rated.has(card.id);
resetTiles(card);session.seen.add(card.id);
main.innerHTML=`<article class="lesson"><div class="lesson-toolbar">${btn('homeBtn','Topics','linkish')}<h1 class="lesson-label">${review?t('Review'):`<span ${locale(pack.target)}>${esc(topic.title)}</span>`} · ${pos+1}/${total}</h1></div>
<div class="progress" role="progressbar" aria-label="Progress" aria-valuenow="${pos+1}" aria-valuemax="${total}"><div style="width:${(pos+1)/total*100}%"></div></div>
<section class="cue" ${locale(pack.source)}><div class="context">${esc(card.source.situation)}</div><div class="tamil">${esc(card.source.cue)}</div>${readings(card.source.readings,pack.sourceTracks,'source')}</section>
<section class="answer"><div class="answer-head"><span lang="en-IN">${esc(pack.target.label)}</span>${btn('answerBtn','Reveal','linkish','aria-expanded="false" aria-controls="answerWords"')}</div><div id="answerWords" class="answer-words" ${locale(pack.target)} hidden></div><div id="targetReadings" hidden></div><p id="lookupHint" class="fine" lang="en-IN" hidden></p></section>
<div class="activities">${btn('listenBtn','Listen','activity primary','aria-pressed="false"')}${btn('recordBtn','Record','activity','aria-pressed="false"')}${btn('buildBtn','Build','activity','data-ex="build" aria-pressed="false"')}</div>
${btn('playUser','My voice','my-voice','aria-pressed="false" hidden')}<div id="audioMsg" class="fine audio-msg" role="status" lang="en-IN"></div><section id="exercisePanel"></section>
<details class="grammar" id="grammar" ${card.source.nudge?'':'hidden'}><summary data-ui="Why this works">${t('Why this works')}</summary><p ${locale(pack.source)}>${esc(card.source.nudge??'')}</p></details>
${topic.id==='health'?'<p lang="en-IN" class="fine">Language practice, not medical advice.</p>':''}<section class="assessment"><p data-ui="Remembered?">${t('Remembered?')}</p><div class="button-row">${btn('retryBtn','Retry','danger',rated?'disabled':'')}${btn('gotBtn','Got it','success',rated?'disabled':'')}</div><div id="ratingNote" class="fine" role="status" lang="en-IN">${rated?'Rated in this session.':'Set review date.'}</div></section>
<nav class="bottom-nav">${btn('prevBtn','Previous','',pos===0?'disabled':'')}${btn('nextBtn',pos===total-1?'Summary':'Next')}</nav>${btn('finishBtn','Finish session','small finish')}</article>`;
reveal(card,prefs.showAnswer);mediaUI();
on('homeBtn',()=>navigate('/'));on('answerBtn',()=>reveal(card,$('answerWords').hidden));
on('grammar',()=>{if($('grammar')?.open&&cardNow===card)reveal(card,true);},'toggle');
on('listenBtn',()=>playback==='target'?stopPlay():playTarget(card,prefs.speechRate));
on('recordBtn',()=>mic==='recording'?stopMic():mic==='pending'?cancelMic():startMic());
on('playUser',()=>playback==='user'?stopPlay():playUserVoice());
on('buildBtn',()=>{exercise=exercise?'':'build';buildUI(card);});
on('retryBtn',()=>assess(card,false));on('gotBtn',()=>assess(card,true));
on('prevBtn',()=>navigate(base+(pos-1)));on('nextBtn',()=>navigate(pos===total-1?end:base+(pos+1)));on('finishBtn',()=>navigate(end));
}
function readings(values,tracks,side){return tracks.filter(t=>values?.[t.id]).map(t=>`<p class="translit" data-reading="${side}-${t.id}" lang="${t.lang}" dir="auto" ${prefs.readings[side+'-'+t.id]?'':'hidden'}>${esc(values[t.id])}</p>`).join('');}
function reveal(card,show){
const words=$('answerWords'),track=$('targetReadings'),hint=$('lookupHint'),button=$('answerBtn');
button.setAttribute('aria-expanded',String(show));button.textContent=t(show?'Hide':'Reveal');words.hidden=track.hidden=hint.hidden=!show;
if(!show){words.textContent=track.textContent='';return;}
const provider=prefs.dictionary,name=provider==='google'?'Google':'Cambridge';
words.innerHTML=card.segments.map(s=>{if(typeof s==='string')return esc(s);const url=packDictionary(s.lookup===undefined?(s.tile??s.text):s.lookup,provider,pack.target);return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(s.text)}</a>`:esc(s.text);}).join('');
track.innerHTML=readings(card.readings,pack.target.readingTracks,'target');hint.textContent='Tap a word for '+name+' lookup (online)';
}
function resetTiles(card){selected=[];tiles=card.tokens.map((value,id)=>({value,id}));for(let i=tiles.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}}
function buildUI(card){
$('buildBtn').setAttribute('aria-pressed',String(!!exercise));const panel=$('exercisePanel');
if(!exercise){panel.innerHTML='';reveal(card,prefs.showAnswer);return;}
$('grammar').open=false;reveal(card,false);
panel.innerHTML=`<div class="exercise"><h3 data-ui="Build the sentence">${t('Build the sentence')}</h3><div id="chosenWords" class="tiles-target" aria-label="Selected words" ${locale(pack.target)}></div><div id="tileBank" class="tile-bank" aria-label="Available words" ${locale(pack.target)}></div><div class="exercise-actions">${btn('checkTiles','Check answer','primary')}${btn('resetTiles','Reset')}</div><div id="tileFeedback" role="status" lang="en-IN"></div></div>`;
drawTiles();on('resetTiles',()=>{resetTiles(card);drawTiles();});
on('checkTiles',()=>{const ok=matchTiles(selected.map(x=>x.value),card,pack.target.match),msg=$('tileFeedback');msg.className='note '+(ok?'ok':'err');msg.textContent=ok?'Correct! Well done.':'Not quite. Try again.';if(ok)reveal(card,true);});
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
function summaryUI(id){
const topic=findTopic(id),next=topic&&pack.topics[pack.topics.indexOf(topic)+1];
main.innerHTML=`<section class="summary-card"><h1 data-ui="Session complete">${t('Session complete')}</h1><p lang="en-IN">Rated <strong>${session.rated.size} of ${session.seen.size}</strong> cards visited.</p><div class="button-row">${btn('summaryHome','All topics')}${topic?btn('summaryContinue','Continue topic'):''}${next?`<button id="summaryNext" class="primary">${t('Next topic')}: <span ${locale(pack.target)}>${esc(next.title)}</span></button>`:''}</div></section>`;
on('summaryHome',()=>navigate('/'));on('summaryContinue',()=>enterTopic(id));on('summaryNext',()=>enterTopic(next.id));
}
function msg(text){const msg=$('audioMsg');if(msg)msg.textContent=text;}
function mediaUI(){
if(!$('listenBtn'))return;
const busy=mic!=='idle',playing=playback==='target',own=playback==='user';
const control=(id,label,aria,pressed,disabled)=>{const b=$(id);b.textContent=t(label);b.setAttribute('aria-label',aria);b.setAttribute('aria-pressed',String(pressed));b.disabled=disabled;};
control('listenBtn',playing?'Stop':'Listen',playing?'Stop listening':'Listen',playing,busy);
control('recordBtn',mic==='pending'?'Cancel':mic==='idle'?'Record':mic==='stopping'?'Stopping…':'Stop',({pending:'Cancel recording',idle:'Record',stopping:'Stopping recording',recording:'Stop recording'})[mic],busy,false);
$('recordBtn').setAttribute('aria-disabled',String(mic==='stopping'));$('buildBtn').disabled=busy;
control('playUser',own?'Stop':'My voice',own?'Stop my voice':'My voice',own,busy);$('playUser').hidden=!micUrl;
}
function stopPlay(){playGen++;playback='';audioNow?.pause();audioNow=null;try{window.speechSynthesis?.cancel();}catch{}mediaUI();msg('');}
function beginPlay(kind){stopPlay();playback=kind;mediaUI();return playGen;}
function endPlay(epoch,message=''){if(epoch!==playGen)return;playGen++;playback='';audioNow=null;mediaUI();msg(message);}
async function waitForVoice(epoch){
const deadline=performance.now()+2500;
while(epoch===playGen){
const voice=selectPackVoice(speechSynthesis.getVoices(),pack.target);
if(voice||performance.now()>=deadline)return voice;
await delay(100);
}
}
async function speakTarget(card,rate,epoch){
if(epoch!==playGen)return;
if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){endPlay(epoch,'Browser speech not supported.');return;}
const failed='Device speech playback failed. Try again.';
try{
msg(`Finding local ${pack.target.label} voice…`);
const voice=await waitForVoice(epoch);if(epoch!==playGen)return;
if(!voice){endPlay(epoch,`No local ${pack.target.label} voice available.`);return;}
const u=new SpeechSynthesisUtterance(card.answer);u.voice=voice;u.lang=voice.lang.replaceAll('_','-');u.rate=rate;
u.onend=()=>endPlay(epoch);u.onerror=()=>endPlay(epoch,failed);
msg(`Using device voice (${u.lang}).`);speechSynthesis.speak(u);
}catch{endPlay(epoch,failed);}
}
async function playAudio(src,rate,epoch,fallback){
const audio=audioNow=new Audio(src);audio.playbackRate=rate;
const fail=()=>{if(epoch!==playGen||audioNow!==audio)return;audio.onended=audio.onerror=null;audio.pause();audioNow=null;fallback();};
audio.onended=()=>endPlay(epoch);audio.onerror=fail;
try{await audio.play();if(epoch!==playGen)audio.pause();}catch{fail();}
}
async function playTarget(card,rate){
if(mic!=='idle')return;const epoch=beginPlay('target');msg('Playing target…');
if(card.audio)return playAudio(new URL(card.audio.path,document.baseURI).href,rate,epoch,()=>speakTarget(card,rate,epoch));
await speakTarget(card,rate,epoch);
}
function playUserVoice(){
if(!micUrl||mic!=='idle')return;const epoch=beginPlay('user');return playAudio(micUrl,1,epoch,()=>endPlay(epoch,'Playback unavailable.'));
}
async function startMic(){
if(mic!=='idle')return;
if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){msg('Recording not supported.');return;}
stopPlay();disposeMic();const epoch=micGen;let stream;
mic='pending';mediaUI();msg('Waiting for microphone permission…');
try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(epoch!==micGen){stream.getTracks().forEach(t=>t.stop());return;}
const type=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
micStream=stream;const parts=[],recorder=new MediaRecorder(stream,type?{mimeType:type}:undefined);recording=recorder;
recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(epoch!==micGen)return;micStream=null;recording=null;mic='idle';if(parts.length){micUrl=URL.createObjectURL(new Blob(parts,{type:recorder.mimeType||'audio/webm'}));msg('Recording ready.');}else msg('No audio captured.');mediaUI();};
recorder.onerror=()=>{if(epoch===micGen){disposeMic();msg('Recording failed.');}};
recorder.start();mic='recording';mediaUI();msg('Recording… Speak now.');
}catch{stream?.getTracks().forEach(t=>t.stop());if(epoch===micGen){disposeMic();msg('Microphone permission unavailable.');}}
}
function stopMic(){if(mic==='recording'&&recording?.state==='recording'){mic='stopping';mediaUI();recording.stop();}}
function cancelMic(){disposeMic();msg('Recording cancelled.');}
function disposeMic(){micGen++;if(recording){recording.onstop=null;recording.ondataavailable=null;recording.onerror=null;if(recording.state!=='inactive')recording.stop();}recording=null;micStream?.getTracks().forEach(t=>t.stop());micStream=null;if(micUrl)URL.revokeObjectURL(micUrl);micUrl=null;mic='idle';mediaUI();}
function exportProgress(){const blob=new Blob([JSON.stringify(saved,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`spoken-languages-progress-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function importProgress(ev){const file=ev.target.files?.[0];ev.target.value='';if(!file)return;if(file.size>1000000){notify('Backup too large.');return;}
try{const proposed=validateBackup(JSON.parse(await file.text()));if(!confirm('Replace all progress with this backup? Unavailable records are retained.'))return;if(!persist(proposed,true))return;choosePath(proposed.activePath)||choosePath(LEGACY_PATH);session=null;queue=[];prefsUI();notify('Backup restored successfully.');route='';navigate('/');}catch(e){notify(`Import rejected: ${e.message}`);}}
const retryOffline=$('retryOffline');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function withTimeout(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timeout')),ms);})]).finally(()=>clearTimeout(timer));}
let checking=false;
async function setupOffline(retry=false){
if(checking)return;checking=true;retryOffline.hidden=true;status.textContent='Checking offline…';status.classList.remove('ready');
try{
if(!navigator.serviceWorker||!isSecureContext)throw Error();
const reg=await withTimeout(navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}),8000);
if(retry)await withTimeout(reg.update(),8000).catch(()=>{});
await withTimeout(navigator.serviceWorker.ready,12000);
for(let i=0;!navigator.serviceWorker.controller&&i<30;i++)await delay(100);
const worker=navigator.serviceWorker.controller;if(!worker)throw Error();
const c=new MessageChannel();let ok;
try{const result=new Promise(resolve=>c.port1.onmessage=e=>resolve(e.data?.ready));worker.postMessage({type:retry?'RETRY_CACHE':'CACHE_STATUS'},[c.port2]);ok=await withTimeout(result,12000);}finally{c.port1.close();}
status.textContent=ok?'● Offline ready':'Offline incomplete';status.classList.toggle('ready',!!ok);retryOffline.hidden=!!ok;
}catch{status.textContent='Offline setup incomplete';retryOffline.hidden=false;}finally{checking=false;}
}
retryOffline.addEventListener('click',()=>setupOffline(true));
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!checking)setupOffline();});
function prefsUI(){
const p=prefs;$('showEnglish').checked=p.showAnswer;$('speechRate').value=p.speechRate*100;$('speedValue').textContent=$('speechRate').value+'%';
$('dictionary').replaceChildren(...pack.target.dictionaryIds.map(id=>new Option(id==='google'?'Google':'Cambridge',id,id===p.dictionary,id===p.dictionary)));
$('uiLocale').value=p.uiLocale;document.documentElement.lang=main.lang=p.uiLocale;
document.querySelectorAll('[data-ui]').forEach(e=>e.textContent=t(e.dataset.ui));
$('readingSettings').innerHTML=[['source',pack.sourceTracks],['target',pack.target.readingTracks]].flatMap(([side,tracks])=>tracks.map(t=>`<label class="switch-label"><input type="checkbox" role="switch" data-track="${side}-${t.id}" ${p.readings[side+'-'+t.id]?'checked':''}>${esc(t.label)}</label>`)).join('');
$('readingSettings').querySelectorAll('[data-track]').forEach(e=>e.onchange=()=>setPref(e.dataset.track,e.checked));
}
function setPref(key,value){
let next=saved;
if(key==='speechRate'||key==='uiLocale')next={...next,global:{...next.global,[key]:value}};
else if(key==='dictionary')next={...next,dictionaries:{...next.dictionaries,[pack.target.id]:value}};
else next=setPathPreference(next,pack.id,key,value);
if(!persist(next)){prefsUI();return;}
if(key==='uiLocale'){prefsUI();if(route==='/')homeUI();else if(route.startsWith('/summary/'))summaryUI(session.id);if(cardNow){$('answerBtn').textContent=t($('answerWords').hidden?'Reveal':'Hide');mediaUI();}return;}
if(cardNow){
if(key==='showAnswer')reveal(cardNow,value&&!exercise);
if(key==='dictionary'&&!$('answerWords').hidden)reveal(cardNow,true);
main.querySelectorAll('[data-reading]').forEach(e=>{if(e.dataset.reading===key)e.hidden=!value;});
}
}
async function start(){try{window.speechSynthesis?.getVoices();}catch{}
try{paths=await loadCatalog();
try{saved=readV2(localStorage);}catch{saved=emptyV2();blocked=true;notify('Saved progress unavailable. Import a backup.');}
choosePath(saved.activePath)||choosePath(LEGACY_PATH)||choosePath(paths[0].id);
on('settingsBtn',()=>{const p=$('settingsPanel');p.hidden=!p.hidden;$('settingsBtn').setAttribute('aria-expanded',String(!p.hidden));});
on('showEnglish',e=>setPref('showAnswer',e.target.checked),'change');
on('speechRate',e=>{$('speedValue').textContent=e.target.value+'%';setPref('speechRate',+e.target.value/100);},'input');
on('dictionary',e=>setPref('dictionary',e.target.value),'change');on('uiLocale',e=>setPref('uiLocale',e.target.value),'change');
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus();};addEventListener('hashchange',render);render();$('settingsBtn').disabled=false;setupOffline();
}catch(e){main.innerHTML=`<h1>Lessons unavailable</h1><p>${esc(e.message)}</p><button onclick="location.reload()">Try again</button>`;}}
addEventListener('pagehide',dispose);addEventListener('pageshow',e=>{if(e.persisted)mediaUI();});start();
