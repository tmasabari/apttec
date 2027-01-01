import {selectPackVoice,matchTiles} from './packs.js';
// Demand-loaded on lesson entry; precached with the core release for offline use.
export function createMedia({$,t,aria,getTarget,getNeural,voices,opted,main,btn,on,esc,locale,reveal,getExercise,getPrefs}){
const doc=document,tts=window.speechSynthesis,delay=ms=>new Promise(r=>setTimeout(r,ms));
let selected=[],tiles=[];
let sound,rec,micIn,micUrl,micId=0,playId=0,mode='',mic='idle';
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
function stop(){getNeural()?.cancel();sound?.pause();try{tts?.cancel();}catch{}end(playId);}
function beginAudio(kind){if(mode)stop();mode=kind;media();return playId;}
function end(epoch,message=''){if(epoch!==playId)return;playId++;mode='';sound=null;getNeural()?.clearAudio();media();msg(message);}
async function localVoice(epoch){
const deadline=performance.now()+2500;
while(epoch===playId){
const voice=selectPackVoice(tts.getVoices(),getTarget());
if(voice||performance.now()>=deadline)return voice;
await delay(100);
}
}
async function speak(card,rate,epoch){
if(epoch!==playId)return;
if(!tts||!window.SpeechSynthesisUtterance){end(epoch,'Speech not supported.');return;}
const failed='Device speech failed. Try again.';
try{
msg(`Finding local ${getTarget().label} voice…`);
const voice=await localVoice(epoch);if(epoch!==playId)return;
if(!voice){end(epoch,`No local ${getTarget().label} voice available.`);return;}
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
if(await opted()){if(epoch!==playId)return;
const m=await voices();if(epoch!==playId)return;
msg('Preparing voice…');const result=await m.synthesize(getTarget(),card);if(epoch!==playId)return;
if(result)return playAudio(m.audioURL(result),rate,epoch,()=>speak(card,rate,epoch));
}}catch{return speak(card,rate,epoch);}
if(epoch!==playId)return;
if(card.audio)return playAudio(new URL(card.audio.path,doc.baseURI).href,rate,epoch,()=>speak(card,rate,epoch));
await speak(card,rate,epoch);
}
function playOwn(){
if(!micUrl||mic!=='idle')return;const epoch=beginAudio('user');return playAudio(micUrl,1,epoch,()=>end(epoch,'Playback unavailable.'));
}
async function startMic(){
if(mic!=='idle')return;
if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){msg('Recording not supported.');return;}
stop();getNeural()?.release();endMic();const epoch=micId;let stream;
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
function shuffle(card){selected=[];tiles=card.tokens.map((value,id)=>({value,id}));for(let i=tiles.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}}
function buildUI(card){
aria($('buildBtn'),'pressed',!!getExercise());const panel=$('exercisePanel');
if(!getExercise()){panel.innerHTML='';reveal(card,getPrefs().showAnswer);return;}
$('grammar').open=false;reveal(card,false);
panel.innerHTML=`<div class=exercise><h3 data-ui="Build the sentence">${t('Build the sentence')}</h3><div id=chosenWords class=tiles-target aria-label="Selected words" ${locale(getTarget())}></div><div id=tileBank class=tile-bank aria-label="Available words" ${locale(getTarget())}></div><div class=exercise-actions>${btn('checkTiles','Check answer','primary')}${btn('resetTiles','Reset')}</div><div id=tileFeedback role=status lang=en-IN></div></div>`;
drawTiles();on('resetTiles',()=>{shuffle(card);drawTiles();});
on('checkTiles',()=>{const ok=matchTiles(selected.map(x=>x.value),card,getTarget().match),msg=$('tileFeedback');msg.className='note '+(ok?'ok':'err');msg.textContent=ok?'Correct! Well done.':'Not quite. Try again.';if(ok)reveal(card,true);});
}
function drawTiles(){
const draw=(id,items,other,attr,otherAttr)=>{
const el=$(id);el.innerHTML=items.map(x=>`<button class="tile ${attr==='selected'?'selected':''}" data-${attr}="${x.id}" aria-label="${attr==='selected'?'Remove':'Add'} ${esc(x.value)}">${esc(x.value)}</button>`).join('');
for(const b of el.children)b.onclick=()=>{const i=items.findIndex(x=>x.id===+b.dataset[attr]);other.push(items.splice(i,1)[0]);drawTiles();main.querySelector(`[data-${otherAttr}="${b.dataset[attr]}"]`)?.focus();};
};
draw('chosenWords',selected,tiles,'selected','tile');draw('tileBank',tiles,selected,'tile','selected');$('tileFeedback').textContent='';$('checkTiles').disabled=!selected.length;
}
return {shuffle,buildUI,media,stop,endMic,listen,playOwn,startMic,stopMic,cancelMic,get mode(){return mode;},get mic(){return mic;},get busy(){return mic!=='idle'||!!micUrl;}};
}
