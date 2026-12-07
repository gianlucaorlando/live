import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveRadioText} from '../app/lib/radio-content.ts';
import {synthesizeRadio,pcmToWav,RADIO_MODEL} from '../app/lib/radio-speech.ts';
import {createRadioPlayer} from '../app/lib/radio-player.ts';
import {GUIDE} from '../app/lib/news.ts';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const news={id:'n1',title:'Le notizie di oggi',source:'ANSA',text:'Non deve essere letto',url:'',published:'',category:'Italia'};
const lookup={news:async()=>[news],saved:async()=>null};
test('audio text is resolved from public server records, ignoring client-supplied text',async()=>{
 const result=await resolveRadioText({kind:'headline',id:'n1',text:'Testo contraffatto'},lookup);
 assert.equal(result.text,'ANSA.\n\nLe notizie di oggi.');
 assert.ok(!result.text.includes(news.text));
 await assert.rejects(()=>resolveRadioText({kind:'headline',id:'other'},lookup),e=>e.status===404);
 await assert.rejects(()=>resolveRadioText({kind:'headline',id:'n1',offset:-1},lookup),e=>e.status===400);
 await assert.rejects(()=>resolveRadioText({kind:'headline',id:'n1',end:5000},lookup),e=>e.status===400);
});
test('private-library processing is rejected without reading private records or calling a provider',async()=>{
 let reads=0;
 await assert.rejects(()=>resolveRadioText({kind:'personal',id:'private',privateConsent:true},{...lookup,personal:async()=>{reads++;return {...news,full:true,text:'Dati personali'}}}),e=>e.code==='private_processing_not_enabled'&&e.status===403);
 assert.equal(reads,0);
 const guide=await resolveRadioText({kind:'guide'},lookup);assert.ok(guide.text.includes(GUIDE.title));
});
class FakeSocket{
 listeners=new Map();sent=[];closed=false;
 addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn)}
 removeEventListener(type,fn){this.listeners.get(type)?.delete(fn)}
 emit(value){for(const fn of [...this.listeners.get('message')||[]])fn({data:JSON.stringify(value)})}
 accept(){queueMicrotask(()=>this.emit({type:'session.created'}))}
 send(data){const event=JSON.parse(data);this.sent.push(event);if(event.type==='session.update')queueMicrotask(()=>this.emit({type:'session.updated'}))}
 close(){this.closed=true}
}
test('Realtime audio is framed as playable PCM WAV and only completed responses succeed',async()=>{
 const socket=new FakeSocket();const task=synthesizeRadio('Buongiorno.','test-only-secret','test-user',new AbortController().signal,()=>socket);
 await flush();assert.equal(socket.sent[0].session.audio.output.voice,'cedar');assert.equal(socket.sent[1].type,'response.create');
 assert.ok(!JSON.stringify(socket.sent).includes('test-only-secret'));
 socket.emit({type:'response.output_audio.delta',delta:Buffer.from([1,0,2,0]).toString('base64')});socket.emit({type:'response.output_audio_transcript.done',transcript:'Buongiorno.'});socket.emit({type:'response.done',response:{status:'completed'}});
 const result=await task;assert.equal(Buffer.from(result.audio.subarray(0,4)).toString(),'RIFF');assert.equal(new DataView(result.audio.buffer).getUint32(40,true),4);assert.equal(result.transcript,'Buongiorno.');assert.equal(socket.closed,true);
 assert.equal(RADIO_MODEL,'gpt-realtime-2.1-mini');
});
test('cancelled audio generation closes the socket and rejects stale output',async()=>{
 const socket=new FakeSocket(),controller=new AbortController();const task=synthesizeRadio('Notizia.','test-key','test-user',controller.signal,()=>socket);await flush();controller.abort();await assert.rejects(task,e=>e.name==='AbortError');assert.equal(socket.closed,true);
 socket.emit({type:'response.output_audio.delta',delta:'AAAA'});
});
test('provider errors reject without exposing provider messages or API keys',async()=>{
 const socket=new FakeSocket();const task=synthesizeRadio('Notizia.','test-key','test-user',new AbortController().signal,()=>socket);await flush();socket.emit({type:'error',error:{code:'insufficient_quota',message:'Sensitive provider message'}});await assert.rejects(task,e=>e.code==='insufficient_quota'&&!e.message.includes('Sensitive'));
 assert.equal(new DataView(pcmToWav([new Uint8Array(4)]).buffer).getUint32(24,true),24000);
});
class FakeAudio{
 currentTime=0;duration=10;volume=1;playbackRate=1;onended=null;ontimeupdate=null;onerror=null;plays=0;pauses=0;src='';
 play(){this.plays++;return Promise.resolve()}
 pause(){this.pauses++}
}
function harness(request){const audio=new FakeAudio(),events={progress:[],ends:0,errors:0,waiting:[],blocked:0},revoked=[];let serial=0;const player=createRadioPlayer({progress:n=>events.progress.push(n),ended:()=>events.ends++,error:()=>events.errors++,waiting:b=>events.waiting.push(b),blocked:()=>events.blocked++},{audio:()=>audio,request,createURL:()=>`blob:${++serial}`,revokeURL:u=>revoked.push(u)});return {player,audio,events,revoked}}
test('pause during loading prevents playback until resume and controls do not regenerate audio',async()=>{
 let resolve,calls=0;const h=harness(()=>{calls++;return new Promise(r=>resolve=r)});h.player.play('Prima notizia.',{kind:'headline',id:'one'});h.player.pause();resolve(new Blob(['audio']));await flush();assert.equal(h.audio.plays,0);
 h.player.resume();await flush();assert.equal(h.audio.plays,1);h.player.setRate(1.25);h.player.setVolume(.4);assert.equal(h.audio.playbackRate,1.25);assert.equal(h.audio.volume,.4);assert.equal(calls,1);h.player.clear();
});
test('skipping ignores stale load results and callbacks; object URLs are released',async()=>{
 const requests=[];const h=harness((context,start,end,signal)=>new Promise(resolve=>requests.push({context,signal,resolve})));
 h.player.play('Prima notizia.',{kind:'headline',id:'one'});h.player.play('Seconda notizia.',{kind:'headline',id:'two'});assert.equal(requests[0].signal.aborted,true);
 requests[0].resolve(new Blob(['old']));await flush();assert.equal(h.audio.plays,0);requests[1].resolve(new Blob(['new']));await flush();assert.equal(h.audio.plays,1);const staleEnd=h.audio.onended;h.player.stop();staleEnd();assert.equal(h.events.ends,0);assert.deepEqual(h.revoked,['blob:1']);h.player.clear();
});
test('prefetched audio is reused and a completed track ends exactly once',async()=>{
 let calls=0;const h=harness(async()=>{calls++;return new Blob(['audio'])});h.player.warm('La notizia.',{kind:'headline',id:'one'});await flush();h.player.play('La notizia.',{kind:'headline',id:'one'});await flush();assert.equal(calls,1);h.audio.onended();assert.equal(h.events.ends,1);assert.equal(h.player.active,false);h.player.clear();
});
test('a browser autoplay block keeps the audio ready for an explicit resume',async()=>{
 const h=harness(async()=>new Blob(['audio']));let first=true;h.audio.play=()=>{if(first){first=false;return Promise.reject(new DOMException('Gesture required','NotAllowedError'))}h.audio.plays++;return Promise.resolve()};h.player.play('Notizia.',{kind:'headline',id:'one'});await flush();assert.equal(h.events.blocked,1);assert.equal(h.events.errors,0);assert.equal(h.player.active,true);h.player.resume();await flush();assert.equal(h.audio.plays,1);h.player.clear();
});
