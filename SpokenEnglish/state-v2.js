import {SPEECH_RATES,rate,validateProgress,object,id,check} from './progress.js';
export const V2_KEY='spoken-trainer-v2',V1_KEY='spoken-trainer-v1',LEGACY_PATH='ta-IN--en-IN';
export const emptyV2=()=>({version:2,activePath:LEGACY_PATH,global:{speechRate:1,uiLocale:'en-IN'},paths:{},dictionaries:{}});
const blankPath=()=>({ratings:{},streak:0,lastActive:null,prefs:{showAnswer:true,readings:{}}});
export function pathProgress(state,pathId){return Object.hasOwn(state.paths,pathId)?state.paths[pathId]:blankPath();}
export function pathPrefs(state,path){
const p=pathProgress(state,path.id).prefs,readings={};
for(const [side,tracks] of [['source',path.sourceTracks],['target',path.target.readingTracks]])for(const track of tracks){
const key=side+'-'+track.id;readings[key]=p.readings[key]??track.defaultVisible;
}
const dictionary=state.dictionaries[path.target.id];
return {showAnswer:p.showAnswer,readings,dictionary:path.target.dictionaryIds.includes(dictionary)?dictionary:path.target.dictionaryIds[0],...state.global};
}
export function validateV2(raw){
check(object(raw)&&raw.version===2&&id(raw.activePath)&&object(raw.global)&&object(raw.paths)&&object(raw.dictionaries),'Invalid backup');
check(SPEECH_RATES.includes(raw.global.speechRate)&&['en-IN','ta-IN'].includes(raw.global.uiLocale),'Invalid preferences');
const result={version:2,activePath:raw.activePath,global:{speechRate:raw.global.speechRate,uiLocale:raw.global.uiLocale},paths:{},dictionaries:{}};
check(Object.keys(raw.paths).length<=1000&&Object.keys(raw.dictionaries).length<=1000,'Too many records');
for(const [key,p] of Object.entries(raw.paths)){
check(id(key)&&object(p)&&object(p.prefs)&&typeof p.prefs.showAnswer==='boolean'&&object(p.prefs.readings),'Invalid path');
const progress=validateProgress(p);
const readings={};for(const [track,value] of Object.entries(p.prefs.readings)){
check(id(track)&&typeof value==='boolean','Invalid reading');readings[track]=value;
}
result.paths[key]={...progress,prefs:{showAnswer:p.prefs.showAnswer,readings}};
}
for(const [target,provider] of Object.entries(raw.dictionaries)){
check(id(target)&&['cambridge','google'].includes(provider),'Invalid dictionary');result.dictionaries[target]=provider;
}
return result;
}
export function migrateV1(raw){
check(raw?.version===1&&object(raw.prefs)&&typeof raw.prefs.tanglish==='boolean','Invalid v1 backup');
const prefs={showEnglish:true,speechRate:1,dictionary:'cambridge',...raw.prefs},next=emptyV2();
next.global.speechRate=prefs.speechRate;next.dictionaries['en-IN']=prefs.dictionary;
const progress=validateProgress(raw,k=>id(k)&&/^[a-z0-9_-]+$/.test(k));
next.paths[LEGACY_PATH]={...progress,prefs:{showAnswer:prefs.showEnglish,readings:{'source-tanglish':prefs.tanglish}}};
return validateV2(next);
}
export function validateBackup(raw){return raw?.version===1?migrateV1(raw):validateV2(raw);}
export function readV2(storage){
const current=storage.getItem(V2_KEY);
if(current!==null)return validateV2(JSON.parse(current));
const old=storage.getItem(V1_KEY);if(old===null)return emptyV2();
const migrated=migrateV1(JSON.parse(old));saveV2(storage,migrated);return migrated;
}
export function saveV2(storage,state){storage.setItem(V2_KEY,JSON.stringify(validateV2(state)));}
export function ratePath(state,pathId,cardId,pass,day){
check(id(pathId)&&id(cardId),'Invalid rating ID');return {...state,paths:{...state.paths,[pathId]:rate(pathProgress(state,pathId),cardId,pass,day)}};
}
export function setPathPreference(state,pathId,key,value){
const p=pathProgress(state,pathId),prefs=key==='showAnswer'?{...p.prefs,showAnswer:value}:{...p.prefs,readings:{...p.prefs.readings,[key]:value}};
return {...state,paths:{...state.paths,[pathId]:{...p,prefs}}};
}
