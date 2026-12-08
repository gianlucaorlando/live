export const RADIO_PREVIEW='Buongiorno, questa è ONDA. Le notizie di oggi, con chiarezza e il tempo di ascoltare. Una notizia alla volta, per capire il mondo.';
export const RADIO_CHUNK_LIMIT=1600;
export const RADIO_DEFAULT_VOICE='marin';
export const RADIO_VOICES={marin:{label:'ONDA Radio · femminile',preview:'/audio/onda-radio-femminile-preview.wav'},cedar:{label:'ONDA Radio · classica',preview:'/audio/onda-radio-preview.wav'}} as const;
export type RadioVoice=keyof typeof RADIO_VOICES;
export function isRadioVoice(value:unknown):value is RadioVoice{return value==='marin'||value==='cedar'}
export type RadioContext={kind:'preview'|'headline'|'guide'|'personal';id?:string;voice?:RadioVoice};
