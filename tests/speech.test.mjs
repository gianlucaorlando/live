import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getItalianVoices,chooseItalianVoice,hasEnhancedVoiceLabel,speechChunkEnd,articleSpeech} from '../app/lib/speech.ts';
const voice=(name,lang='it-IT',extra={})=>({name,lang,voiceURI:'uri:'+name,...extra});
test('prefers an explicitly labelled natural Italian voice over the first available',()=>{
 const voices=[voice('Alice'),voice('English Natural','en-US'),voice('Microsoft Elsa Online (Natural)')];
 assert.equal(chooseItalianVoice(voices)?.name,'Microsoft Elsa Online (Natural)');
 assert.deepEqual(getItalianVoices(voices).map(v=>v.name),['Microsoft Elsa Online (Natural)','Alice']);
});
test('preserves explicit choices by URI and legacy saved name, including character voices',()=>{
 const voices=[voice('Alice'),voice('Eddy'),voice('Italian Neural')];
 assert.equal(chooseItalianVoice(voices,'uri:Eddy')?.name,'Eddy');
 assert.equal(chooseItalianVoice(voices,'Alice')?.name,'Alice');
 assert.equal(chooseItalianVoice(voices,'removed')?.name,'Italian Neural');
});
test('excludes unrelated languages and handles unavailable or delayed voices',()=>{
 assert.equal(chooseItalianVoice([]),undefined);
 assert.equal(chooseItalianVoice([voice('English','en-US')]),undefined);
 assert.equal(chooseItalianVoice([voice('Eddy'),voice('Alice','it_IT')])?.name,'Alice');
 assert.equal(hasEnhancedVoiceLabel(voice('Alice')),false);
 assert.equal(hasEnhancedVoiceLabel(voice('Paola (Enhanced)')),true);
});
test('uses complete sentences and preserves all characters and punctuation across chunks',()=>{
 const sentence='Le notizie di oggi arrivano dalle principali testate italiane. ';
 const text=sentence.repeat(30);
 let offset=0,result='';
 while(offset<text.length){const end=speechChunkEnd(text,offset);assert.ok(end>offset&&end<=offset+360);const chunk=text.slice(offset,end);assert.ok(chunk.endsWith('. '));result+=chunk;offset=end}
 assert.equal(result,text);
});
test('uses clause boundaries in long sentences and handles long words without stalling',()=>{
 const text='Una lunga frase senza punti '.repeat(7)+', '+ 'continua con altre parole '.repeat(20);
 const end=speechChunkEnd(text,0);
 assert.equal(text.slice(0,end).trim().at(-1),',');
 assert.equal(speechChunkEnd('x'.repeat(1000),0),360);
 assert.equal(speechChunkEnd('ciao',4),4);
});
test('does not append doubled sentence punctuation to headlines',()=>{
 assert.equal(articleSpeech('ANSA','Che cosa cambia?','Il testo completo.'),'ANSA.\n\nChe cosa cambia?\n\nIl testo completo.');
 assert.equal(articleSpeech('ONDA.','Buongiorno!'),'ONDA.\n\nBuongiorno!');
});
