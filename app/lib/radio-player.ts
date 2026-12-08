import {speechChunkEnd} from './speech.ts';
import {RADIO_CHUNK_LIMIT,RADIO_DEFAULT_VOICE,RADIO_VOICES,type RadioContext} from './radio-shared.ts';
type AudioLike=Pick<HTMLAudioElement,'src'|'currentTime'|'duration'|'volume'|'playbackRate'|'onended'|'ontimeupdate'|'onerror'|'pause'|'play'>;
type Hooks={progress:(offset:number)=>void;ended:()=>void;error:(error?:any)=>void;waiting:(value:boolean)=>void;blocked:()=>void;started?:()=>void};
type Dependencies={audio?:()=>AudioLike;request?:(context:RadioContext,start:number,end:number,signal:AbortSignal)=>Promise<Blob>;createURL?:(blob:Blob)=>string;revokeURL?:(url:string)=>void};
export function createRadioPlayer(hooks:Hooks,deps:Dependencies={}){
 const makeAudio=deps.audio||(()=>new Audio()),makeURL=deps.createURL||URL.createObjectURL,revoke=deps.revokeURL||URL.revokeObjectURL;
 const request=deps.request||(async(context,start,end,signal)=>{const response=context.kind==='preview'?await fetch(RADIO_VOICES[context.voice||RADIO_DEFAULT_VOICE].preview,{signal}):await fetch('/api/audio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...context,offset:start,end}),signal});if(!response.ok){const data:any=await response.json().catch(()=>({}));const error:any=new Error('radio_unavailable');error.status=response.status;error.code=data.code;throw error;}return response.blob()});
 const cache=new Map<string,Blob>(),inflight=new Map<string,{promise:Promise<Blob>;signal:AbortSignal}>();let cacheBytes=0;
 let audio:AudioLike|null=null,url='',generation=0,rate=1,volume=1,warmController:AbortController|null=null;
 type Run={token:number;text:string;context:RadioContext;offset:number;paused:boolean;ready:boolean;controller:AbortController};
 let run:Run|null=null;
 const cacheKey=(text:string,context:RadioContext,start:number,end:number)=>JSON.stringify([context.kind,context.id,context.voice||RADIO_DEFAULT_VOICE,text,start,end]);
 function load(text:string,context:RadioContext,start:number,end:number,signal:AbortSignal){
  const key=cacheKey(text,context,start,end),hit=cache.get(key);if(hit)return Promise.resolve(hit);
  const current=inflight.get(key);if(current&&!current.signal.aborted)return current.promise;
  const promise:Promise<Blob>=request(context,start,end,signal).then(blob=>{if(blob.size<=10*1024*1024){const old=cache.get(key);if(old)cacheBytes-=old.size;cache.set(key,blob);cacheBytes+=blob.size;while((cacheBytes>10*1024*1024||cache.size>16)&&cache.size){const first=cache.keys().next().value!;cacheBytes-=cache.get(first)!.size;cache.delete(first)}}return blob}).finally(()=>{if(inflight.get(key)?.promise===promise)inflight.delete(key)});
  inflight.set(key,{promise,signal});return promise;
 }
 function release(){if(audio){audio.onended=null;audio.ontimeupdate=null;audio.onerror=null;audio.pause();audio.src=''}if(url){revoke(url);url=''}}
 function stop(){generation++;run?.controller.abort();run=null;release();hooks.waiting(false)}
 function cancelWarm(){warmController?.abort();warmController=null}
 function warm(text:string,context:RadioContext){cancelWarm();warmController=new AbortController();load(text,context,0,speechChunkEnd(text,0,RADIO_CHUNK_LIMIT),warmController.signal).catch(()=>{})}
 function fail(current:Run,error:any){if(run!==current||current.token!==generation)return;if(error?.name==='NotAllowedError'){current.paused=true;hooks.waiting(false);hooks.blocked();return}stop();hooks.error(error)}
 async function playChunk(current:Run){
  if(run!==current||current.token!==generation)return;
  const start=current.offset,end=speechChunkEnd(current.text,start,RADIO_CHUNK_LIMIT);current.ready=false;hooks.waiting(true);
  try{
   const blob=await load(current.text,current.context,start,end,current.controller.signal);
   if(run!==current||current.token!==generation)return;
   release();audio=audio||makeAudio();url=makeURL(blob);audio.src=url;audio.playbackRate=rate;audio.volume=volume;current.ready=true;hooks.waiting(false);
   audio.ontimeupdate=()=>{if(run===current&&Number.isFinite(audio!.duration)&&audio!.duration>0)hooks.progress(Math.min(end,start+Math.floor((end-start)*audio!.currentTime/audio!.duration)))};
   audio.onerror=()=>fail(current,new Error('audio_unavailable'));
   audio.onended=()=>{if(run!==current||current.token!==generation)return;current.offset=end;hooks.progress(end);if(end>=current.text.length){run=null;release();hooks.ended()}else void playChunk(current)};
   if(end<current.text.length)load(current.text,current.context,end,speechChunkEnd(current.text,end,RADIO_CHUNK_LIMIT),current.controller.signal).catch(()=>{});
   if(!current.paused){await audio.play();if(run===current)hooks.started?.()}
  }catch(error){if((error as Error)?.name!=='AbortError')fail(current,error)}
 }
 return {
  play(text:string,context:RadioContext,offset=0){stop();if(offset>=text.length){hooks.progress(text.length);hooks.ended();return}const current:Run={token:generation,text,context,offset:Math.max(0,offset),paused:false,ready:false,controller:new AbortController()};run=current;void playChunk(current)},
  pause(){if(run){run.paused=true;audio?.pause()}},
  resume(){if(!run)return;const current=run;current.paused=false;if(current.ready&&audio)void audio.play().then(()=>{if(run===current)hooks.started?.()}).catch(error=>fail(current,error))},
  stop,cancelWarm,warm,
  clear(){stop();cancelWarm();cache.clear();cacheBytes=0},
  setRate(value:number){rate=value;if(audio)audio.playbackRate=value},
  setVolume(value:number){volume=value;if(audio)audio.volume=value},
  get active(){return run!==null},
 };
}
