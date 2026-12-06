export type VoiceOption={name:string;lang:string;voiceURI?:string;default?:boolean};
const italian=(voice:VoiceOption)=>/^it(?:[-_]|$)/i.test(voice.lang);
export function hasEnhancedVoiceLabel(voice:VoiceOption){return /neural|natural|premium|enhanced|migliorata|avanzata/i.test(voice.name)}
function voiceScore(voice:VoiceOption){
 let score=/^it[-_]it$/i.test(voice.lang)?10:0;
 if(voice.default)score+=3;
 if(hasEnhancedVoiceLabel(voice))score+=100;
 if(/google|microsoft|siri/i.test(voice.name))score+=30;
 if(/^(alice|luca|paola|federica)(?:\s|$)/i.test(voice.name))score+=15;
 // Character voices are available in Italian too, but are poor defaults for news.
 if(/\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|whisper|zarvox)\b/i.test(voice.name))score-=100;
 return score;
}
export function getItalianVoices<T extends VoiceOption>(voices:readonly T[]):T[]{
 return voices.filter(italian).sort((a,b)=>voiceScore(b)-voiceScore(a)||a.name.localeCompare(b.name,'it'));
}
export function chooseItalianVoice<T extends VoiceOption>(voices:readonly T[],preference=''):T|undefined{
 const available=getItalianVoices(voices);
 return (preference?available.find(v=>v.voiceURI===preference||v.name===preference):undefined)||available[0];
}
const endSentence=(value:string)=>{const text=value.trim();return text&&(/[.!?…][»”"')\]]*$/u.test(text)?text:text+'.')};
export function articleSpeech(source:string,title:string,text?:string){
 return [endSentence(source),endSentence(title),text?.trim()].filter(Boolean).join('\n\n');
}
// Prefer complete sentences, then clauses. Keep offsets in the original text so
// progress, seeking and resuming still refer to the exact words being spoken.
export function speechChunkEnd(text:string,start:number,limit=360):number{
 if(start>=text.length)return text.length;
 const max=Math.min(text.length,start+Math.max(1,limit));
 if(max===text.length)return max;
 const remainder=text.slice(start);
 let complete=0;
 const sentences=typeof Intl.Segmenter==='function'?new Intl.Segmenter('it',{granularity:'sentence'}).segment(remainder):[];
 for(const part of sentences){
  const end=part.index+part.segment.length;
  if(start+end>max)break;
  complete=end;
 }
 if(complete)return start+complete;
 const sample=text.slice(start,max);
 const clauses=[...sample.matchAll(/[,;:]\s+/gu)];
 const clause=clauses.at(-1);
 if(clause&&clause.index>=limit/3)return start+clause.index+clause[0].length;
 const spaces=[...sample.matchAll(/\s+/gu)];
 const space=spaces.at(-1);
 return space&&space.index>0?start+space.index+space[0].length:max;
}
