export type Article = { id:string; title:string; source:string; category:string; url:string; published:string; text?:string; full?:boolean; locked?:boolean };
export const SOURCES = [
 {name:'ANSA',url:'https://www.ansa.it/sito/ansait_rss.xml',home:'https://www.ansa.it',color:'#006c45'},
 {name:'Rai News',url:'https://www.rainews.it/rss/tutti',home:'https://www.rainews.it',color:'#2464ce'},
 {name:'Corriere della Sera',url:'https://xml2.corriereobjects.it/rss/homepage.xml',home:'https://www.corriere.it',color:'#344a63'},
 {name:'la Repubblica',url:'https://www.repubblica.it/rss/homepage/rss2.0.xml',home:'https://www.repubblica.it',color:'#1e3848'},
 {name:'Il Sole 24 Ore',url:'https://www.ilsole24ore.com/rss/primapagina.xml',home:'https://www.ilsole24ore.com',color:'#b76b3d'},
 {name:'Il Post',url:'https://www.ilpost.it/feed/',home:'https://www.ilpost.it',color:'#dd9a14'},
];
export const GUIDE: Article = {id:'onda-guide',title:'Un nuovo modo di dare ascolto al mondo',source:'Guida ONDA',category:'Cultura',url:'',published:'',full:true,text:'Ogni giorno le notizie ci raggiungono su schermi diversi. ONDA nasce per fare spazio all’ascolto. Nella modalità lanci puoi sentire i titoli delle notizie pubblicate nei feed delle testate, uno dopo l’altro. La fonte viene annunciata prima di ogni titolo, così sai sempre da dove arriva la notizia. Puoi scegliere un argomento, cercare una parola o salvare un articolo nel tuo account. La modalità lettura integrale è dedicata ai testi che hai aggiunto personalmente e ai contenuti per cui è disponibile un’autorizzazione alla lettura. Per iniziare, apri I miei articoli e incolla un testo che hai il diritto di utilizzare. La tua libreria è privata. Durante l’ascolto puoi cambiare velocità, mettere in pausa e passare al testo successivo. Puoi ascoltare i titoli con ONDA Radio, la voce italiana generata con intelligenza artificiale in stile notiziario. Con il tuo consenso puoi usare ONDA Radio anche per i testi della tua libreria privata. Tra una notizia e l’altra c’è una pausa di due secondi. I feed riportano le date originali delle pubblicazioni. Quando una fonte non è disponibile, ONDA lo indica senza inventare notizie. Questa guida è un testo originale di ONDA e serve a provare la lettura completa. Buon ascolto.'};
function clean(v:string){return v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#x([a-f0-9]+);/gi,(_,n)=>String.fromCodePoint(Math.min(parseInt(n,16),1114111))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(+n,1114111))).replace(/\s+/g,' ').trim()}
function tag(s:string,n:string){return clean(s.match(new RegExp('<'+n+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+n+'>','i'))?.[1]||'')}
export function category(title:string,cat:string){const s=(cat+' '+title).toLowerCase();if(/sport|calcio|serie a|tennis|ferrari|sinner|campionato/.test(s))return 'Sport';if(/econom|bors|mercat|finanz|pil |imprese|lavoro/.test(s))return 'Economia';if(/tecnolog|scienz|spazio|intelligenza artificiale|digitale/.test(s))return 'Tecnologia';if(/cultur|cinema|musica|libri|teatro|arte /.test(s))return 'Cultura';if(/mondo|ester|ucraina|russia|trump|gaza|israel|europa|cina/.test(s))return 'Mondo';return 'Italia'}
let cache: {at:number; data:any}|null=null;
export async function getNews(){
 if(cache&&Date.now()-cache.at<300000)return cache.data;
 const results=await Promise.all(SOURCES.map(async source=>{try{
 const res=await fetch(source.url,{headers:{'Accept':'application/rss+xml, application/xml, text/xml','User-Agent':'ONDA-PersonalReader/1.0'},signal:AbortSignal.timeout(9000)});
 if(!res.ok)throw Error('http');const xml=await res.text();if(xml.length>3000000)throw Error('size');
 const items=[...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0,20);
 const articles:Article[]=items.flatMap(([_,item])=>{const title=tag(item,'title'),url=tag(item,'link'),published=tag(item,'pubDate');let u:URL;try{u=new URL(url)}catch{return []}
 if(u.protocol!=='https:'&&u.protocol!=='http:')return [];if(!title||!Number.isFinite(Date.parse(published)))return [];
 const date=new Date(published);if(date.getTime()>Date.now()+300000)return [];
 return [{id:btoa(unescape(encodeURIComponent(url))).replace(/[^a-zA-Z0-9]/g,'').slice(-80),title,source:source.name,category:category(title,tag(item,'category')),url,published:date.toISOString()}]});
 return {name:source.name,ok:articles.length>0,articles};
 }catch{return {name:source.name,ok:false,articles:[] as Article[]}}}));
 const seen=new Set<string>(); const all=results.flatMap(x=>x.articles).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published)).filter(a=>{const key=a.title.toLowerCase();if(seen.has(key))return false;seen.add(key);return true});
 const day=(d:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(new Date(d));
 const today=day(new Date().toISOString());const current=all.filter(a=>day(a.published)===today);const articles=current.length?current:all;
 const data={articles,sources:results.map(({name,ok,articles})=>({name,ok,count:articles.length,todayCount:articles.filter(a=>day(a.published)===today).length})),updatedAt:new Date().toISOString(),todayOnly:current.length>0};
 cache={at:Date.now(),data};return data;
}
