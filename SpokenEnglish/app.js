import {emptyState,validateState,readState,saveState,rate,dueCards,canonicalTokens,dictionaryUrl,tilesMatch,validateContent,today,selectLocalVoice} from './core.js';
const $=id=>document.getElementById(id);
const escapeHtml = value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let content, ids, state, routeKey='', activeCard=null, selected=[], tiles=[], exercise='', session=null, reviewQueue=[], currentAudio=null, recording=null, recordingStream=null, recordingUrl=null, toastTimer, mediaEpoch=0, playEpoch=0, playback='', mic='idle';
const sessionRated=()=>session?.rated ?? new Set();
const main=$('main'), status=$('offlineStatus');
const notify=(message)=>{const toast=$('toast');toast.textContent=message;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,4200);};
function persist(next) {try {saveState(localStorage,next);state=next;return true;}catch {notify('Device storage is unavailable. Changes were not saved.');return false;}}
function cleanupMedia(){stopPlayback();cleanupRecording();}
function navigate(hash){if(location.hash!==hash)location.hash=hash;else if(routeKey!==hash.slice(1))render();}
function topicById(id){return content.topics.find(t=>t.id===id);}
function startSession(id){session={id,rated:new Set(),seen:new Set()};reviewQueue=id==='review'?dueCards(content.topics,state):[];}
function focusHeading(){const heading=main.querySelector('h1');if(heading){heading.tabIndex=-1;heading.focus();}else main.focus();}
function render(){
  if(!content)return;
  let hash;try{hash=decodeURIComponent(location.hash.slice(1)||'/');}catch{hash='/invalid';}
  if(hash===routeKey)return;
  const match=hash.match(/^\/topic\/([a-z0-9-]+)\/(\d+)$/),review=hash.match(/^\/review\/(\d+)$/),summary=hash.match(/^\/summary\/([a-z0-9-]+|review)$/);
  if(match){const topic=topicById(match[1]);if(!topic||+match[2]>=topic.cards.length){navigate('#/');return;}if(session?.id!==topic.id)startSession(topic.id);}
  else if(review){if(session?.id!=='review')startSession('review');if(+review[1]>=reviewQueue.length){navigate('#/');return;}}
  else if(summary){if(session?.id!==summary[1]||!session.seen.size){navigate('#/');return;}}
  else if(hash!=='/'){
    if(hash!=='main')navigate('#/');
    return;
  }else{session=null;reviewQueue=[];}
  cleanupMedia();activeCard=null;selected=[];tiles=[];exercise='';routeKey=hash;
  if(match)renderCard(topicById(match[1]),+match[2],false);
  else if(review){const pointer=reviewQueue[+review[1]],topic=topicById(pointer.topicId);renderCard(topic,topic.cards.findIndex(c=>c.id===pointer.id),true,+review[1]);}
  else if(summary)renderSummary(summary[1]);
  else renderHome();
  focusHeading();
}
function renderHome(){
  const due=dueCards(content.topics,state),completed=Object.keys(state.ratings).filter(id=>ids.has(id)).length;
  main.innerHTML=`<h1 class="home-title">Choose a topic <span class="fine" lang="ta">· தலைப்புகள்</span></h1>
  <p class="fine" id="betaNotice">Beta: draft lessons, not yet human-reviewed. Audio uses device voices when available.</p>
  <section class="stats" aria-label="Learning progress">${[[completed+'/150','Practised','பயிற்சி'],[due.length,'Due','மீள்பயிற்சி'],[state.streak,'Streak','தொடர்']].map(([value,label,ta])=>`<div class="stat"><b>${value}</b><span>${label} · <span lang="ta">${ta}</span></span></div>`).join('')}</section>
  <div class="toolbar"><span class="fine">Try 5–8 cards</span><button id="reviewBtn" class="button primary" ${due.length?'':'disabled'}>Review Due (${due.length})</button></div>
  <div class="panel"><table class="topic-table"><thead><tr><th>Topic / <span lang="ta">தலைப்பு</span></th><th>Progress</th><th>Practice</th></tr></thead><tbody>${content.topics.map(topic=>{const done=topic.cards.filter(c=>state.ratings[c.id]).length;return `<tr><td class="topic-title">${escapeHtml(topic.titleEn)}<small lang="ta">${escapeHtml(topic.titleTa)}</small></td><td class="fine">${done}/15<br>${due.filter(x=>x.topicId===topic.id).length} due</td><td><button class="button small" data-topic="${escapeHtml(topic.id)}" aria-label="Practise ${escapeHtml(topic.titleEn)}">${done?'Continue':'Start'} →</button></td></tr>`;}).join('')}</tbody></table></div>
  <section class="backup"><button class="button small" id="exportBtn">↓ Export progress</button><button class="button small" id="importBtn">↑ Import progress</button><input id="fileImport" type="file" accept="application/json,.json" hidden><span class="fine">Back up before clearing browser data.</span></section>`;
  $('reviewBtn').addEventListener('click',()=>{startSession('review');navigate('#/review/0');});
  main.querySelectorAll('[data-topic]').forEach(btn=>btn.addEventListener('click',()=>{const topic=topicById(btn.dataset.topic);let index=topic.cards.findIndex(c=>!state.ratings[c.id]);if(index<0)index=0;startSession(topic.id);navigate(`#/topic/${topic.id}/${index}`);}));
  $('exportBtn').addEventListener('click',exportProgress);$('importBtn').addEventListener('click',()=>$('fileImport').click());$('fileImport').addEventListener('change',importProgress);
}
function renderCard(topic,index,isReview,reviewIndex=0){
  const card=topic.cards[index],total=isReview?reviewQueue.length:topic.cards.length,position=isReview?reviewIndex:index;
  if(activeCard?.id!==card.id){activeCard=card;tiles=shuffle(canonicalTokens(card.en).map((value,i)=>({value,id:i})));selected=[];exercise='';}
  session.seen.add(card.id);const wasRated=sessionRated().has(card.id);
  main.innerHTML=`<article class="lesson"><div class="lesson-toolbar"><button class="button small linkish" id="homeBtn">← Topics</button><h1 class="lesson-label">${isReview?'Review':escapeHtml(topic.titleEn)} · ${position+1}/${total}</h1></div>
  <div class="progress" role="progressbar" aria-label="Card progress" aria-valuenow="${position+1}" aria-valuemin="0" aria-valuemax="${total}"><div style="width:${((position+1)/total)*100}%"></div></div>
  <section class="cue"><div class="context" lang="ta">${escapeHtml(card.situationTa)}</div><div class="tamil" lang="ta">${escapeHtml(card.ta)}</div>${card.tanglish?`<p id="translit" class="translit" lang="ta-Latn" ${state.prefs.tanglish?'':'hidden'}>${escapeHtml(card.tanglish)}</p>`:''}</section>
  <section class="answer"><div class="answer-head"><span>English</span><button class="button small linkish" id="answerBtn" aria-expanded="false" aria-controls="answerWords">Reveal</button></div><div id="answerWords" class="answer-words" hidden></div><p id="lookupHint" class="fine lookup-hint" hidden></p></section>
  <div class="activities" role="group" aria-label="Practice activities"><button class="activity primary" id="listenBtn" aria-pressed="false">♫ Listen</button><button class="activity" id="recordBtn" aria-pressed="false">◉ Record</button><button class="activity" id="buildBtn" data-ex="build" aria-pressed="false">▦ Build</button></div>
  <button class="button my-voice" id="playUser" aria-pressed="false" hidden>▶ My voice</button><div class="fine audio-msg" id="audioMsg" role="status"></div>
  <section id="exercisePanel"></section>
  <details class="grammar" id="grammar"><summary>💡 Why this works · <span lang="ta">ஏன் இப்படிச் சொல்கிறோம்?</span></summary><p lang="ta">${escapeHtml(card.nudgeTa)}</p></details>
  ${topic.id==='health'?'<p class="fine">Language practice only, not medical advice. <span lang="ta">மொழிப் பயிற்சி மட்டுமே; மருத்துவ ஆலோசனை அல்ல.</span></p>':''}<section class="assessment"><p>Remembered? <span lang="ta">· நினைவில் உள்ளதா?</span></p><div class="button-row"><button class="button danger" id="retryBtn" ${wasRated?'disabled':''}>↻ Retry</button><button class="button success" id="gotBtn" ${wasRated?'disabled':''}>✓ Got it</button></div><div id="ratingNote" class="fine" role="status">${wasRated?'Rated in this session · Use Next.':'Set the next review date.'}</div></section>
  <nav class="bottom-nav" aria-label="Card navigation"><button class="button" id="prevBtn" ${position===0?'disabled':''}>← Previous</button><button class="button" id="nextBtn">${position===total-1?'Summary →':'Next →'}</button></nav><button class="button small finish" id="finishBtn">Finish session</button></article>`;
  $('homeBtn').addEventListener('click',()=>navigate('#/'));
  revealAnswer(card,state.prefs.showEnglish);syncMediaControls();
  $('answerBtn').addEventListener('click',()=>revealAnswer(card,$('answerBtn').getAttribute('aria-expanded')==='false'));
  $('grammar').addEventListener('toggle',()=>{if($('grammar')?.open&&activeCard===card)revealAnswer(card,true);});
  $('listenBtn').addEventListener('click',()=>playback==='target'?stopPlayback():playTarget(card,state.prefs.speechRate));
  $('recordBtn').addEventListener('click',()=>mic==='recording'?stopRecording():mic==='pending'?cancelRecording():startRecording());
  $('playUser').addEventListener('click',()=>playback==='user'?stopPlayback():playUserVoice());
  $('buildBtn').addEventListener('click',()=>{exercise=exercise?'':'build';renderExercise(card);});
  $('retryBtn').addEventListener('click',()=>assess(card,false));$('gotBtn').addEventListener('click',()=>assess(card,true));
  $('prevBtn').addEventListener('click',()=>navigate(isReview?`#/review/${position-1}`:`#/topic/${topic.id}/${index-1}`));
  $('finishBtn').addEventListener('click',()=>navigate(`#/summary/${isReview?'review':topic.id}`));
  $('nextBtn').addEventListener('click',()=>navigate(position===total-1?`#/summary/${isReview?'review':topic.id}`:isReview?`#/review/${position+1}`:`#/topic/${topic.id}/${index+1}`));
}
function revealAnswer(card,revealed=true){
  const btn=$('answerBtn'),words=$('answerWords'),hint=$('lookupHint');if(!btn)return;
  btn.setAttribute('aria-expanded',String(revealed));btn.textContent=revealed?'Hide':'Reveal';
  words.hidden=hint.hidden=!revealed;if(!revealed){words.textContent='';return;}
  const provider=state.prefs.dictionary,name=provider==='google'?'Google':'Cambridge';
  words.innerHTML=canonicalTokens(card.en).map(word=>{const url=dictionaryUrl(word,provider);return url?`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" aria-label="Look up ${escapeHtml(word)} in ${name} (new tab)">${escapeHtml(word)}</a>`:escapeHtml(word);}).join(' ');
  hint.textContent=`Tap a word for ${name} lookup ↗ (online)`;
}
function renderExercise(card){
  $('buildBtn').setAttribute('aria-pressed',String(exercise==='build'));
  const panel=$('exercisePanel');if(!exercise){panel.innerHTML='';revealAnswer(card,state.prefs.showEnglish);return;}
  $('grammar').open=false;revealAnswer(card,false);
  panel.innerHTML=`<div class="exercise"><h3>Build the English sentence</h3><p>Tap words to assemble or remove them.</p><div class="tiles-target" id="chosenWords" aria-label="Selected words"></div><div class="tile-bank" id="tileBank" aria-label="Available words"></div><div class="exercise-actions"><button class="button primary" id="checkTiles">Check answer</button><button class="button" id="resetTiles">Reset</button></div><div id="tileFeedback" role="status"></div></div>`;drawTiles(card);
  $('checkTiles').addEventListener('click',()=>{const passed=tilesMatch(selected.map(x=>x.value),card);const msg=$('tileFeedback');msg.className='note '+(passed?'ok':'err');msg.textContent=passed?'✓ Correct! Well done.':'Not quite. Try again, or reveal the answer above.';if(passed)revealAnswer(card,true);});
  $('resetTiles').addEventListener('click',()=>{selected=[];tiles=shuffle(canonicalTokens(card.en).map((value,id)=>({value,id})));drawTiles(card);$('tileFeedback').textContent='';$('tileFeedback').className='';});
}
function drawTiles(card){const chosen=$('chosenWords'),bank=$('tileBank');if(!chosen||!bank)return;
  chosen.innerHTML=selected.length?selected.map(x=>`<button class="tile selected" data-selected="${x.id}" aria-label="Remove ${escapeHtml(x.value)}">${escapeHtml(x.value)}</button>`).join(''):'<span class="fine">Your sentence appears here…</span>';
  bank.innerHTML=tiles.map(x=>`<button class="tile" data-tile="${x.id}" aria-label="Add ${escapeHtml(x.value)}">${escapeHtml(x.value)}</button>`).join('');
  bank.querySelectorAll('[data-tile]').forEach(b=>b.addEventListener('click',()=>{const i=tiles.findIndex(x=>x.id===+b.dataset.tile);if(i>=0)selected.push(tiles.splice(i,1)[0]);$('tileFeedback').textContent='';$('tileFeedback').className='';drawTiles(card);chosen.querySelector(`[data-selected="${b.dataset.tile}"]`)?.focus();}));
  chosen.querySelectorAll('[data-selected]').forEach(b=>b.addEventListener('click',()=>{const i=selected.findIndex(x=>x.id===+b.dataset.selected);if(i>=0)tiles.push(selected.splice(i,1)[0]);$('tileFeedback').textContent='';$('tileFeedback').className='';drawTiles(card);bank.querySelector(`[data-tile="${b.dataset.selected}"]`)?.focus();}));
  if($('checkTiles'))$('checkTiles').disabled=selected.length===0;
}
function shuffle(xs){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function assess(card,pass){if(sessionRated().has(card.id))return;
  const next=rate(state,card.id,pass);if(!persist(next))return;
  sessionRated().add(card.id);$('retryBtn').disabled=true;$('gotBtn').disabled=true;$('ratingNote').textContent=`Saved · Box ${next.ratings[card.id].box} · Next review: ${next.ratings[card.id].due}`;$('nextBtn').focus();notify('Progress saved on this device.');
}
function mediaMessage(text){const msg=$('audioMsg');if(msg)msg.textContent=text;}
function syncMediaControls(){
  const listen=$('listenBtn'),record=$('recordBtn'),user=$('playUser'),build=$('buildBtn');if(!listen)return;
  const busy=mic!=='idle',target=playback==='target',own=playback==='user';
  listen.disabled=build.disabled=busy;listen.textContent=target?'■ Stop':'♫ Listen';listen.setAttribute('aria-pressed',String(target));listen.setAttribute('aria-label',target?'Stop listening':'Listen');
  record.setAttribute('aria-disabled',String(mic==='stopping'));record.textContent=mic==='pending'?'Cancel':mic==='recording'?'■ Stop':mic==='stopping'?'Stopping…':'◉ Record';record.setAttribute('aria-label',mic==='recording'?'Stop recording':mic==='pending'?'Cancel recording':mic==='stopping'?'Stopping recording':'Record');record.setAttribute('aria-pressed',String(mic!=='idle'));
  user.hidden=!recordingUrl;user.disabled=busy;user.textContent=own?'■ Stop my voice':'▶ My voice';user.setAttribute('aria-pressed',String(own));
}
function stopPlayback(){playEpoch++;playback='';currentAudio?.pause();currentAudio=null;try{window.speechSynthesis?.cancel();}catch{}syncMediaControls();mediaMessage('');}
function beginPlayback(kind){stopPlayback();playback=kind;syncMediaControls();return playEpoch;}
function finishPlayback(epoch,message=''){if(epoch!==playEpoch)return;playEpoch++;playback='';currentAudio=null;syncMediaControls();mediaMessage(message);}
async function waitForVoice(epoch){
  const deadline=performance.now()+2500;
  while(epoch===playEpoch){
    const voice=selectLocalVoice(speechSynthesis.getVoices());
    if(voice||performance.now()>=deadline)return voice;
    await delay(100);
  }
}
async function speakTarget(card,rate,epoch){
  if(epoch!==playEpoch)return;
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){finishPlayback(epoch,'Browser speech not supported.');return;}
  const failed='Device speech playback failed. Try again.';
  try{
    mediaMessage('Finding local English voice…');
    const voice=await waitForVoice(epoch);if(epoch!==playEpoch)return;
    if(!voice){finishPlayback(epoch,'No local English voice available to browser. Check device TTS.');return;}
    const u=new SpeechSynthesisUtterance(card.en);u.voice=voice;u.lang=voice.lang.replaceAll('_','-');u.rate=rate;
    u.onend=()=>finishPlayback(epoch);u.onerror=()=>finishPlayback(epoch,failed);
    mediaMessage(`Using device voice (${u.lang}).`);speechSynthesis.speak(u);
  }catch{finishPlayback(epoch,failed);}
}
async function playTarget(card,rate){
  if(mic!=='idle')return;const epoch=beginPlayback('target');mediaMessage('Playing target…');
  if(card.audio){const audio=new Audio(new URL(card.audio,document.baseURI).href);audio.playbackRate=rate;currentAudio=audio;audio.onended=()=>finishPlayback(epoch);
    try{await audio.play();if(epoch!==playEpoch){audio.pause();return;}audio.onerror=()=>{if(epoch===playEpoch){audio.onended=audio.onerror=null;audio.pause();currentAudio=null;speakTarget(card,rate,epoch);}};return;}catch{if(epoch!==playEpoch)return;currentAudio=null;}
  }
  await speakTarget(card,rate,epoch);
}
async function playUserVoice(){
  if(!recordingUrl||mic!=='idle')return;const epoch=beginPlayback('user'),audio=new Audio(recordingUrl);currentAudio=audio;audio.onended=()=>finishPlayback(epoch);audio.onerror=()=>finishPlayback(epoch,'Recording playback unavailable.');
  try{await audio.play();if(epoch!==playEpoch)audio.pause();}catch{finishPlayback(epoch,'Recording playback unavailable.');}
}
async function startRecording(){
  if(mic!=='idle')return;
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){mediaMessage('Recording is not supported. Continue with Listen and Build.');return;}
  stopPlayback();cleanupRecording();const epoch=mediaEpoch;let stream;
  mic='pending';syncMediaControls();mediaMessage('Waiting for microphone permission…');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(epoch!==mediaEpoch){stream.getTracks().forEach(t=>t.stop());return;}
    const type=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
    recordingStream=stream;const parts=[],recorder=new MediaRecorder(stream,type?{mimeType:type}:undefined);recording=recorder;
    recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
    recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(epoch!==mediaEpoch)return;recordingStream=null;recording=null;mic='idle';if(parts.length){recordingUrl=URL.createObjectURL(new Blob(parts,{type:recorder.mimeType||'audio/webm'}));mediaMessage('Recording ready. Compare with target.');}else mediaMessage('No audio captured. Try again.');syncMediaControls();};
    recorder.onerror=()=>{if(epoch===mediaEpoch){cleanupRecording();mediaMessage('Recording failed. Try again.');}};
    recorder.start();mic='recording';syncMediaControls();mediaMessage('Recording… Speak now.');
  }catch{stream?.getTracks().forEach(t=>t.stop());if(epoch===mediaEpoch){cleanupRecording();mediaMessage('Microphone permission unavailable. You can still Listen and Build.');}}
}
function stopRecording(){if(mic==='recording'&&recording?.state==='recording'){mic='stopping';syncMediaControls();recording.stop();}}
function cancelRecording(){cleanupRecording();mediaMessage('Recording cancelled.');}
function cleanupRecording(){mediaEpoch++;if(recording){recording.onstop=null;recording.ondataavailable=null;recording.onerror=null;if(recording.state!=='inactive')recording.stop();}recording=null;recordingStream?.getTracks().forEach(t=>t.stop());recordingStream=null;if(recordingUrl)URL.revokeObjectURL(recordingUrl);recordingUrl=null;mic='idle';syncMediaControls();}
function renderSummary(id){const review=id==='review',topic=topicById(id),done=session.rated.size,total=session.seen.size;
  const next=review?null:content.topics[content.topics.indexOf(topic)+1];
  main.innerHTML=`<section class="summary-card"><h1>Session complete <span lang="ta">பயிற்சி முடிந்தது</span></h1><p>You have rated <strong>${done} of ${total}</strong> cards visited in this session.</p><div class="button-row"><button class="button" id="summaryHome">⌂ All topics</button>${review?'':`<button class="button" id="summaryContinue">Continue topic</button>`}${next?`<button class="button primary" id="summaryNext">Next topic: ${escapeHtml(next.titleEn)} →</button>`:''}</div></section>`;
  $('summaryHome').addEventListener('click',()=>navigate('#/'));
  $('summaryContinue')?.addEventListener('click',()=>{let index=topic.cards.findIndex(c=>!state.ratings[c.id]);if(index<0)index=0;startSession(id);navigate(`#/topic/${id}/${index}`);});
  $('summaryNext')?.addEventListener('click',()=>{startSession(next.id);navigate(`#/topic/${next.id}/0`);});
}
function exportProgress(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`spoken-english-progress-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function importProgress(ev){const file=ev.target.files?.[0];ev.target.value='';if(!file)return;if(file.size>100000){notify('Backup too large.');return;}
  try {const proposed=validateState(JSON.parse(await file.text()),ids,{allowUnknown:true});const obsolete=Object.keys(proposed.ratings).filter(id=>!ids.has(id)).length;if(!confirm('Replace all current learning progress with this backup?'+(obsolete?` ${obsolete} rating(s) for unavailable cards will be retained in your backup but not shown.`:'')))return;if(!persist(proposed))return;session=null;reviewQueue=[];syncPrefs();notify('Backup restored successfully.');renderHome();focusHeading();}catch(e){notify(`Import rejected: ${e.message}`);}}
const retryOffline=$('retryOffline');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function withTimeout(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timeout')),ms);})]).finally(()=>clearTimeout(timer));}
let checkingOffline=false;
async function setupOffline(retry=false){
  if(checkingOffline)return;checkingOffline=true;retryOffline.hidden=true;status.textContent='Checking offline…';status.classList.remove('ready');
  if(!('serviceWorker' in navigator)||!window.isSecureContext){status.textContent='Offline unavailable';checkingOffline=false;return;}
  try {
    const registration=await withTimeout(navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}),8000);
    if(retry)await withTimeout(registration.update(),8000).catch(()=>{});
      await withTimeout(navigator.serviceWorker.ready,12000);
    for(let i=0;!navigator.serviceWorker.controller&&i<30;i++)await delay(100);
    const controller=navigator.serviceWorker.controller;if(!controller)throw new Error('Not controlled');
    const channel=new MessageChannel();let ok;
    try{const result=new Promise(resolve=>{channel.port1.onmessage=e=>resolve(Boolean(e.data?.ready));});controller.postMessage({type:retry?'RETRY_CACHE':'CACHE_STATUS'},[channel.port2]);ok=await withTimeout(result,12000);}finally{channel.port1.close();}
    status.textContent=ok?'● Offline ready':'Offline incomplete';status.classList.toggle('ready',ok);retryOffline.hidden=ok;
  }catch{status.textContent='Offline setup incomplete';retryOffline.hidden=false;}finally{checkingOffline=false;}
}
retryOffline.addEventListener('click',()=>setupOffline(true));
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!checkingOffline)setupOffline();});
function syncPrefs(){
  const p=state.prefs;$('showEnglish').checked=p.showEnglish;$('tanglish').checked=p.tanglish;$('speechRate').value=p.speechRate*100;$('speedValue').textContent=$('speechRate').value+'%';$('dictionary').value=p.dictionary;
}
function setPreference(key,value){
  if(!persist({...state,prefs:{...state.prefs,[key]:value}})){syncPrefs();return;}
  if(key==='tanglish'){const t=$('translit');if(t)t.hidden=!value;}
  if(key==='showEnglish'&&activeCard)revealAnswer(activeCard,value&&exercise!=='build');
  if(key==='dictionary'&&activeCard&&$('answerBtn')?.getAttribute('aria-expanded')==='true')revealAnswer(activeCard,true);
}
function setupPreferences(){
  syncPrefs();
  $('settingsBtn').addEventListener('click',()=>{const panel=$('settingsPanel'),open=panel.hidden;panel.hidden=!open;$('settingsBtn').setAttribute('aria-expanded',String(open));});
  $('showEnglish').addEventListener('change',e=>setPreference('showEnglish',e.target.checked));
  $('tanglish').addEventListener('change',e=>setPreference('tanglish',e.target.checked));
  $('speechRate').addEventListener('input',e=>{$('speedValue').textContent=e.target.value+'%';setPreference('speechRate',Number(e.target.value)/100);});
  $('dictionary').addEventListener('change',e=>setPreference('dictionary',e.target.value));
}
async function start(){try{window.speechSynthesis?.getVoices();}catch{}
  try {const res=await fetch('./data/lessons.json');if(!res.ok)throw new Error('Lessons could not be loaded');content=await res.json();ids=validateContent(content);
    try {state=readState(localStorage,ids);}catch {state=emptyState();notify('Saved progress unavailable. Import a backup if possible.');}
    setupPreferences();
    document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});addEventListener('hashchange',render);render();setupOffline();
  }catch(e){main.innerHTML=`<div class="error-state"><h1>Lessons unavailable</h1><p>${escapeHtml(e.message)}</p><button class="button" onclick="location.reload()">Try again</button></div>`;}}
addEventListener('pagehide',cleanupMedia);addEventListener('pageshow',e=>{if(e.persisted)syncMediaControls();});start();