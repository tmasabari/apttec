// Atomic read-modify-write of the current snapshot.
import {emptyV2,validateBackup,V1_KEY,V2_KEY} from './state-v2.js';
import {object,id,check} from './progress.js';
export const DB_NAME=new URL('./',import.meta.url).href+'learning-v1';
const VOICE='spoken-voice:';
export function validateDevice(raw){
const base=validateBackup(raw?.version===3?{...raw,version:2}:raw),voices={},consents={};
if(raw.version===3){
check(object(raw.voices)&&object(raw.consents)&&Object.keys(raw.voices).length<=1000,'Invalid device settings');
for(const [k,v] of Object.entries(raw.voices)){
check(id(k)&&object(v)&&id(v.id)&&id(v.speaker),'Invalid voice selection');
voices[k]={id:v.id,speaker:v.speaker};
}
for(const [k,v] of Object.entries(raw.consents)){
check(['install','update'].includes(k)&&typeof v==='boolean','Invalid consent');
consents[k]=v;
}
}
return {...base,version:3,voices,consents};
}
export const emptyDevice=()=>validateDevice(emptyV2());
export function legacyDevice(storage){
const v2=storage.getItem(V2_KEY),v1=storage.getItem(V1_KEY),keys=[];
const state=validateDevice(v2!==null?JSON.parse(v2):v1!==null?JSON.parse(v1):emptyV2());
for(let i=0;i<storage.length;i++){
const key=storage.key(i);
if(key?.startsWith(VOICE)){
check(id(key.slice(VOICE.length)),'Invalid voice target');
const value=storage.getItem(key);
state.voices[key.slice(VOICE.length)]=JSON.parse(value);
keys.push([key,value]);
}
}
if(v1!==null)keys.push([V1_KEY,v1]);if(v2!==null)keys.push([V2_KEY,v2]);
return {state:validateDevice(state),keys};
}
function open(){
return new Promise((res,rej)=>{
const r=indexedDB.open(DB_NAME,1);let f=0;
r.onupgradeneeded=()=>r.result.createObjectStore('state');
r.onerror=()=>{f=1;rej(r.error);};
r.onblocked=()=>{f=1;rej(Error('Device storage unavailable'));};
r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>d.close();if(f)d.close();else{f=1;res(d);}};
});
}
async function transaction(change,replace=false){
const db=await open();
let migrated;
try{
const result=await new Promise((resolve,reject)=>{
const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),r=store.get('current');
let next,reason;
tx.oncomplete=()=>resolve(next);
tx.onabort=()=>reject(reason||tx.error||Error('Device storage write aborted'));
r.onsuccess=()=>{
try{
let current;
if(!replace){
if(r.result===undefined){migrated=legacyDevice(localStorage);current=migrated.state;}
else {check(r.result?.version===3,'Unsupported device version');current=validateDevice(r.result);}
}
next=change===identity?current:validateDevice(change(current));
if(replace||r.result===undefined||change!==identity)store.put(next,'current');
}catch(e){reason=e;tx.abort();}
};
});
// Remove only unchanged legacy bytes after commit.
if(migrated)for(const [k,v] of migrated.keys)try{if(localStorage.getItem(k)===v)localStorage.removeItem(k);}catch{}
return result;
}finally{db.close();}
}
const identity=x=>x;
export const readDevice=()=>transaction(identity);
export const updateDevice=change=>transaction(change);
export async function replaceDevice(value){
const next=validateDevice(value);
const result=await transaction(()=>next,true);
try{for(const k of Object.keys(localStorage))if(k===V1_KEY||k===V2_KEY||k.startsWith(VOICE))localStorage.removeItem(k);}catch{}
return result;
}
export async function persistence(request=false){
const s=navigator.storage;
if(!s?.persisted)return 'Persistence unsupported';
try{
if(await s.persisted()||request&&await s.persist?.())return 'Persistent storage granted';
return 'Browser-managed storage (not granted)';
}catch{return 'Persistence unavailable';}
}
