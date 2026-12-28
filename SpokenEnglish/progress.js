export const INTERVALS=[1,3,7,14],SPEECH_RATES=[.7,.8,.9,1];
export const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x)&&x!=='prototype'&&!Object.hasOwn(Object.prototype,x);
export const check=(ok,message)=>{if(!ok)throw Error(message);};
export function today(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function addDays(iso,count){
check(typeof iso==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(iso),'Invalid date');
const [y,m,d]=iso.split('-').map(Number),date=new Date(y,m-1,d,12);
check(today(date)===iso,'Invalid date');date.setDate(date.getDate()+count);return today(date);
}
const validDate=x=>{try{return addDays(x,0)===x;}catch{return false;}};
export function validateProgress(p,allowed=id){
check(object(p)&&object(p.ratings)&&Number.isSafeInteger(p.streak)&&p.streak>=0&&p.streak<=100000&&(p.lastActive===null||validDate(p.lastActive)),'Invalid progress');
const entries=Object.entries(p.ratings),ratings={};check(entries.length<=1000,'Too many ratings');
for(const [key,v] of entries){check(allowed(key)&&object(v)&&Number.isInteger(v.box)&&v.box>=1&&v.box<=4&&validDate(v.due),'Invalid rating');ratings[key]={box:v.box,due:v.due};}
return {ratings,streak:p.streak,lastActive:p.lastActive};
}
export function rate(state,cardId,pass,day=today()){
check(validDate(day),'Invalid rating date');
const box=pass?Math.min((state.ratings[cardId]?.box??0)+1,4):1;
const streak=state.lastActive===day?state.streak:state.lastActive===addDays(day,-1)?state.streak+1:1;
return {...state,ratings:{...state.ratings,[cardId]:{box,due:addDays(day,INTERVALS[box-1])}},streak,lastActive:day};
}
export function dueCards(topics,state,day=today()){
return topics.flatMap(t=>t.cards.map(c=>({id:c.id,topicId:t.id,due:state.ratings[c.id]?.due}))).filter(x=>x.due&&x.due<=day).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}
