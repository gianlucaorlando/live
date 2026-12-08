import {GUIDE,type Article} from './news.ts';
import {articleSpeech,speechChunkEnd} from './speech.ts';
import {RADIO_PREVIEW,RADIO_CHUNK_LIMIT,RADIO_DEFAULT_VOICE,isRadioVoice,type RadioContext} from './radio-shared.ts';
import {RadioError,synthesizeRadio} from './radio-speech.ts';
export type RadioLookup={news:()=>Promise<Article[]>;privateConsent?:boolean;allowFull?:boolean;personal?:(id:string)=>Promise<Article|null>};
export function hasPrivateRadioConsent(verifiedEmail:string|null|undefined,usingSocialIdentity:boolean,approvedEmail:string|undefined){const approved=approvedEmail?.trim().toLowerCase();return !!approved&&!usingSocialIdentity&&verifiedEmail?.trim().toLowerCase()===approved}
export async function resolveRadioText(body:any,lookup:RadioLookup){
 let text:string;
 if(body.kind==='preview')text=RADIO_PREVIEW;
 else if(body.kind==='guide')text=articleSpeech(GUIDE.source,GUIDE.title,GUIDE.text);
 else if(typeof body.id!=='string'||!body.id||body.id.length>200)throw new RadioError('invalid_article',400);
 else if(body.kind==='headline'){const article=(await lookup.news()).find(a=>a.id===body.id);if(!article)throw new RadioError('article_unavailable',404);text=articleSpeech(article.source,article.title)}
 else if(body.kind==='personal'){if(lookup.privateConsent!==true)throw new RadioError('private_processing_not_enabled',403);if(lookup.allowFull!==true)throw new RadioError('full_access_required',403);const article=await lookup.personal?.(body.id);if(!article?.full||!article.text)throw new RadioError('article_unavailable',404);text=articleSpeech(article.source,article.title,article.text)}
 else throw new RadioError('invalid_article',400);
 const start=body.offset===undefined?0:body.offset;
 if(!Number.isInteger(start)||start<0||start>=text.length)throw new RadioError('invalid_position',400);
 const end=body.end===undefined?speechChunkEnd(text,start,RADIO_CHUNK_LIMIT):body.end;
 if(!Number.isInteger(end)||end<=start||end>text.length||end-start>RADIO_CHUNK_LIMIT)throw new RadioError('invalid_position',400);
 return {text:text.slice(start,end),start,end,scope:body.kind==='personal'?'private':'public'};
}
const cache=new Map<string,{audio:Uint8Array;at:number}>();
const pending=new Map<string,Promise<{audio:Uint8Array;transcript:string}>>();
const meters=new Map<string,{requests:number[];active:number}>();
let cacheBytes=0;
const MAX_CACHE_BYTES=12*1024*1024;
export async function radioAudioResponse(request:Request,body:RadioContext&{offset?:number;end?:number},userId:string,key:string,lookup:RadioLookup,generate:typeof synthesizeRadio=synthesizeRadio){
 const voice=body.voice===undefined?RADIO_DEFAULT_VOICE:body.voice;
 if(!isRadioVoice(voice))throw new RadioError('invalid_voice',400);
 const part=await resolveRadioText(body,lookup);
 const digest=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
 const hash=await digest('onda-radio-v2:'+voice+':'+part.text),scope=part.scope==='private'?'user:'+userId:'public',cacheKey=scope+':'+hash;
 let hit=cache.get(cacheKey);
 if(hit&&Date.now()-hit.at>3600000){cache.delete(cacheKey);cacheBytes-=hit.audio.length;hit=undefined}
 let audio=hit?.audio;
 if(!audio){
  const pendingKey=userId+':'+cacheKey;
  let task=pending.get(pendingKey);
  if(!task){
   const meter=meters.get(userId)||{requests:[],active:0};meter.requests=meter.requests.filter(t=>Date.now()-t<60000);
   if(meter.active>=2||meter.requests.length>=18)throw new RadioError('rate_limit',429);
   meter.requests.push(Date.now());meter.active++;meters.set(userId,meter);
   if(meters.size>200){const first=meters.keys().next().value;if(first&&first!==userId)meters.delete(first)}
   task=(async()=>{try{const result=await generate(part.text,key,await digest(userId),request.signal,undefined,voice);if(result.audio.length<=MAX_CACHE_BYTES){const old=cache.get(cacheKey);if(old)cacheBytes-=old.audio.length;cache.set(cacheKey,{audio:result.audio,at:Date.now()});cacheBytes+=result.audio.length;while(cacheBytes>MAX_CACHE_BYTES&&cache.size){const first=cache.keys().next().value!;cacheBytes-=cache.get(first)!.audio.length;cache.delete(first)}}return result}finally{meter.active--;pending.delete(pendingKey)}})();pending.set(pendingKey,task);
  }
  audio=(await task).audio;
 }
 return new Response(audio.slice().buffer as ArrayBuffer,{headers:{'Content-Type':'audio/wav','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Onda-Voice':'radio-ai','X-Onda-Audio-Start':String(part.start),'X-Onda-Audio-End':String(part.end)}});
}
