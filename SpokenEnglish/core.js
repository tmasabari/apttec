export const STORAGE_KEY = 'spoken-trainer-v1';
export const STATE_VERSION = 1;
export const INTERVALS = [1, 3, 7, 14];
export const DEFAULT_PREFS=Object.freeze({showEnglish:true,tanglish:false,speechRate:1,dictionary:'cambridge'});
export const SPEECH_RATES=Object.freeze([0.7,0.8,0.9,1]);
export function selectLocalVoice(voices){
  const local=voices.filter(v=>v.localService===true&&/^en([-_]|$)/i.test(v.lang));
  return local.find(v=>/^en[-_]IN$/i.test(v.lang))||local[0];
}
export function today(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function addDays(iso, count) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Invalid date');
  const [y,m,d] = iso.split('-').map(Number);
  const date = new Date(y,m-1,d,12);
  if (today(date) !== iso) throw new Error('Invalid date');
  date.setDate(date.getDate()+count);
  return today(date);
}
export function emptyState() { return {version: STATE_VERSION, prefs:{...DEFAULT_PREFS}, ratings:{}, streak:0, lastActive:null}; }
export function validatePrefs(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||typeof raw.tanglish!=='boolean')throw new Error('Invalid preferences');
  const prefs={...DEFAULT_PREFS};for(const key of Object.keys(prefs))if(Object.hasOwn(raw,key))prefs[key]=raw[key];
  if(typeof prefs.showEnglish!=='boolean'||!SPEECH_RATES.includes(prefs.speechRate)||!['cambridge','google'].includes(prefs.dictionary))throw new Error('Invalid preferences');
  return prefs;
}
export function validateState(raw, ids, {allowUnknown=false}={}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== STATE_VERSION) throw new Error('Unsupported backup version');
  const prefs=validatePrefs(raw.prefs);
  if (!raw.ratings || typeof raw.ratings !== 'object' || Array.isArray(raw.ratings)) throw new Error('Invalid ratings');
  if (!Number.isSafeInteger(raw.streak) || raw.streak < 0 || raw.streak > 100000) throw new Error('Invalid streak');
  if (raw.lastActive !== null && !isValidDate(raw.lastActive)) throw new Error('Invalid activity date');
  const entries = Object.entries(raw.ratings);
  if (entries.length > (allowUnknown?1000:ids.size)) throw new Error('Too many card ratings');
  const ratings = {};
  for (const [id, v] of entries) {
    if ((!allowUnknown&&!ids.has(id)) || !/^[a-z0-9_-]{1,100}$/.test(id) || id === '__proto__' || id === 'constructor' || id === 'prototype' || !v || !Number.isInteger(v.box) || v.box < 1 || v.box > 4 || !isValidDate(v.due)) throw new Error('Invalid card rating');
    ratings[id] = {box:v.box,due:v.due};
  }
  return {version:STATE_VERSION,prefs,ratings,streak:raw.streak,lastActive:raw.lastActive};
}
function isValidDate(value) { try { return typeof value === 'string' && addDays(value,0) === value; } catch { return false; } }
export function readState(storage, ids) {
  const raw = storage.getItem(STORAGE_KEY);
  return raw === null ? emptyState() : validateState(JSON.parse(raw),ids,{allowUnknown:true});
}
export function saveState(storage,state) { storage.setItem(STORAGE_KEY,JSON.stringify(state)); }
export function rate(state,cardId,pass,day=today()) {
  if (!isValidDate(day)) throw new Error('Invalid rating date');
  const previous=state.ratings[cardId];
  const box=pass ? Math.min((previous?.box ?? 0)+1,4) : 1;
  const streak = state.lastActive===day ? state.streak : state.lastActive===addDays(day,-1) ? state.streak+1 : 1;
  return {...state,ratings:{...state.ratings,[cardId]:{box,due:addDays(day,INTERVALS[box-1])}},streak,lastActive:day};
}
export function dueCards(topics,state,day=today()) {
  return topics.flatMap(topic=>topic.cards.map(card=>({id:card.id,topicId:topic.id,due:state.ratings[card.id]?.due})))
    .filter(x=>x.due && x.due<=day).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}
export function canonicalTokens(sentence) { return sentence.trim().split(/\s+/u).filter(Boolean); }
export function dictionaryUrl(word,provider='cambridge'){
  const term=word.normalize('NFKC').replace(/[‘’]/g,"'").replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu,'');
  if(!term)return null;
  if(provider==='cambridge')return 'https://dictionary.cambridge.org/search/english/direct/?q='+encodeURIComponent(term);
  if(provider==='google')return 'https://www.google.com/search?q='+encodeURIComponent('define '+term);
  throw new Error('Invalid dictionary');
}
export function normalizeToken(token) { return token.normalize('NFKC').replace(/[‘’]/g,"'").replace(/[.!?;,]+$/u,'').toLocaleLowerCase('en-IN'); }
export function normalizeSentence(value) { return canonicalTokens(value).map(normalizeToken).join(' '); }
export function isConstructible(candidate,canonical) {
  const sorted = s=>canonicalTokens(s).map(normalizeToken).sort().join('\u001f');
  return sorted(candidate) === sorted(canonical);
}
export function tilesMatch(chosen, card) {
  const actual=normalizeSentence(chosen.join(' '));
  return [card.en,...(card.aliases ?? []).filter(a=>isConstructible(a,card.en))].some(a=>normalizeSentence(a)===actual);
}
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
export function validateContent(data) {
  if (!data || data.version!==1 || !Array.isArray(data.topics)||data.topics.length!==10) throw new Error('Invalid content version or topic count');
  const ids=new Set(),topics=new Set(),sentences=new Set(),audioPaths=new Set();
  for (const topic of data.topics) {
    if (!topic||typeof topic.id!=='string'||!/^[a-z0-9-]+$/.test(topic.id)||topics.has(topic.id)||!nonempty(topic.titleTa)||!nonempty(topic.titleEn)||!Array.isArray(topic.cards)||topic.cards.length!==15)throw new Error('Invalid topic');
    topics.add(topic.id);let difficulty=0;
    for(const card of topic.cards) {
      if (!card||typeof card.id!=='string'||!/^[a-z0-9_-]+$/.test(card.id)||!card.id.startsWith(topic.id+'_')||ids.has(card.id)||!nonempty(card.ta)||!nonempty(card.en)||!nonempty(card.situationTa)||(card.tanglish!=null&&!nonempty(card.tanglish))||!nonempty(card.nudgeTa)||!Array.isArray(card.aliases)||card.aliases.some(a=>!nonempty(a)||!isConstructible(a,card.en))||!Number.isInteger(card.difficulty)||card.difficulty<1||card.difficulty>3||card.difficulty<difficulty||sentences.has(normalizeSentence(card.en))||(card.audio!==null&&(card.audio!==`audio/${card.id}.opus`||audioPaths.has(card.audio)||typeof card.audioSha256!=='string'||!/^[a-f0-9]{64}$/.test(card.audioSha256))))throw new Error(`Invalid card ${card?.id}`);
      ids.add(card.id);sentences.add(normalizeSentence(card.en));difficulty=card.difficulty;if(card.audio)audioPaths.add(card.audio);
    }
  }
  return ids;
}
