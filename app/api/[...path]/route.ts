import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import {getSocialUser,handleSocialAuth,contactEmail} from '../../lib/social-auth';
import { getNews, SOURCES } from '../../lib/news';
import {radioAudioResponse,hasPrivateRadioConsent} from '../../lib/radio-content';
import {RadioError} from '../../lib/radio-speech';
export const dynamic='force-dynamic';
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const db=()=>{if(!env.DB)throw Error('Archivio temporaneamente non disponibile. Riprova tra poco.');return env.DB};
async function stripe(path:string,body?:URLSearchParams){
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Stripe-Version':'2026-11-18.endive',...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},body,signal:AbortSignal.timeout(15000)});const d:any=await r.json();if(!r.ok)throw Error('Il servizio pagamenti non è disponibile. Riprova più tardi.');return d;
}
function ready(){return !!(env.STRIPE_SECRET_KEY&&env.STRIPE_PRICE_ID&&env.STRIPE_WEBHOOK_SECRET&&env.OPERATOR_NAME&&env.OPERATOR_EMAIL)}
async function profile(uid:string){return db().prepare('SELECT * FROM profiles WHERE user_id = ?').bind(uid).first<any>()}
async function verifiedEvent(request:Request){
 if(!env.STRIPE_WEBHOOK_SECRET)return null;
 const raw=await request.text();if(raw.length>150000)return null;
 const sig=request.headers.get('stripe-signature')||'';const parts=sig.split(',');const t=parts.find(v=>v.startsWith('t='))?.slice(2)||'';if(!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return null;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 let valid=false;for(const value of parts.filter(p=>p.startsWith('v1='))){const h=value.slice(3);if(!/^[a-f0-9]{64}$/.test(h))continue;const bytes=Uint8Array.from(h.match(/../g)!,x=>parseInt(x,16));if(await crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(t+'.'+raw)))valid=true}
 if(!valid)return null;try{return JSON.parse(raw)}catch{return null}
}
async function handler(request:Request){
 const path=new URL(request.url).pathname.replace(/^\/api\//,'');
 try{
 if(path.startsWith('auth/'))return await handleSocialAuth(request,env);
 if(path==='news'&&request.method==='GET')return json(await getNews());
 if(path==='config'&&request.method==='GET'){
 let price=null;if(ready()){try{const p=await stripe('prices/'+encodeURIComponent(env.STRIPE_PRICE_ID!));if(p.active&&p.currency==='eur'&&p.recurring?.interval==='month'&&p.recurring?.interval_count===1&&Number.isInteger(p.unit_amount)&&p.unit_amount>0)price={amount:p.unit_amount,currency:p.currency,interval:p.recurring.interval};}catch{}}
 return json({naturalVoiceReady:!!(env.OPENAI_API_KEY&&env.ONDA_RADIO_ENABLED==='true'),paymentsReady:ready()&&!!price,price,operator:env.OPERATOR_NAME||null,contact:env.OPERATOR_EMAIL||null});}
 if(path==='stripe/webhook'&&request.method==='POST'){
 const event=await verifiedEvent(request);if(!event)return json({error:'Firma non valida'},400);
 if(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(event.type)){
 const obj=event.data?.object;const sid=event.type.startsWith('customer.subscription.')?obj.id:obj.subscription;
 if(sid){const sub=await stripe('subscriptions/'+encodeURIComponent(sid));const uid=sub.metadata?.onda_user_id;if(uid){await db().prepare('UPDATE profiles SET stripe_customer=?, subscription=?, status=? WHERE user_id=?').bind(sub.customer,sub.id,sub.status,uid).run()}}
 }
 return json({received:true});}
 const socialUser=await getSocialUser(request,env);const user=socialUser||await getChatGPTUser();if(!user)return json({error:'Accedi per continuare.',signIn:true},401);
 const privateRadioAllowed=hasPrivateRadioConsent(user.email,!!socialUser,env.ONDA_RADIO_PRIVATE_CONSENT_EMAIL);
 if(request.method!=='GET'){
 const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)return json({error:'Richiesta non autorizzata.'},403);
 }
 const p=await profile(user.userId);
 if(path==='me'&&request.method==='GET'){
 // Reconcile from Stripe after returning from Checkout, including private previews
 // where an external webhook cannot pass the site's audience boundary.
 if(p&&env.STRIPE_SECRET_KEY&&(p.subscription||p.checkout_session)){try{
 let sid=p.subscription;
 if(!sid&&p.checkout_session){const session=await stripe('checkout/sessions/'+encodeURIComponent(p.checkout_session));if(session.client_reference_id===user.userId&&session.status==='complete')sid=session.subscription;}
 if(sid){const sub=await stripe('subscriptions/'+encodeURIComponent(sid));if(sub.metadata?.onda_user_id===user.userId){p.status=sub.status;p.stripe_customer=sub.customer;p.subscription=sub.id;await db().prepare('UPDATE profiles SET stripe_customer=?,subscription=?,status=? WHERE user_id=?').bind(sub.customer,sub.id,sub.status,user.userId).run();}}
 }catch{ /* Keep the last confirmed state while Stripe is temporarily unavailable. */ }}
 return json({user:{name:p?.name||user.fullName||'',email:user.email||p?.email||''},provider:socialUser?.provider||'chatgpt',privateRadioAllowed,emailEditable:!!socialUser&&!socialUser.email,registered:!!p,status:p?.status||'free',hasBilling:!!p?.stripe_customer});}

 let body:any={};if(request.method==='POST'){const raw=await request.text();if(raw.length>80000)return json({error:'Il testo è troppo lungo.'},413);try{body=JSON.parse(raw)}catch{return json({error:'Dati non validi.'},400)}}
 if(path==='audio'&&request.method==='POST'){
 if(!env.OPENAI_API_KEY||env.ONDA_RADIO_ENABLED!=='true')return json({error:'La voce radio non è disponibile al momento.'},503);
 try{return await radioAudioResponse(request,body,user.userId,env.OPENAI_API_KEY,{
 privateConsent:privateRadioAllowed,allowFull:!!p,
 personal:async id=>{const row=await db().prepare('SELECT id,title,body FROM personal_articles WHERE id=? AND user_id=?').bind(id,user.userId).first<any>();return row?{id:row.id,title:row.title,text:row.body,source:'La tua libreria',category:'Personale',published:'',url:'',full:true}:null},
 news:async()=>{const news=await getNews();return news.articles},
 })}catch(error){if(error instanceof RadioError){console.warn('ONDA radio:',error.code);return json({error:error.message,code:error.code},error.status)}if((error as Error)?.name==='AbortError')return new Response(null,{status:499});throw error}
 }
 if(path==='profile'&&request.method==='POST'){
 const email=contactEmail(user.email)||contactEmail(body.email);if(!email)return json({error:'Inserisci un indirizzo email di contatto valido.'},400);const name=typeof body.name==='string'?body.name.trim():'';if(name.length<2||name.length>80||body.accepted!==true)return json({error:'Inserisci il nome e conferma di aver letto le informazioni sul servizio.'},400);
 await db().prepare('INSERT INTO profiles (user_id,name,email,accepted_at,status,checkout_at) VALUES (?,?,?,?,?,0) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name,email=excluded.email').bind(user.userId,name,email,new Date().toISOString(),'free').run();return json({ok:true});}
 if(!p)return json({error:'Completa il profilo per usare la tua libreria.',needsProfile:true},428);
 if(path==='saved'&&request.method==='GET'){const rows=await db().prepare('SELECT article FROM saved_articles WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.userId).all<any>();return json({articles:rows.results.map(r=>JSON.parse(r.article))})}
 if(path==='saved'&&request.method==='POST'){
 const a=body.article;if(!a||typeof a.id!=='string'||a.id.length>120||typeof a.title!=='string'||!a.title.trim()||a.title.length>500||!SOURCES.some(s=>s.name===a.source))return json({error:'Articolo non valido.'},400);
 let u:URL;try{u=new URL(a.url)}catch{return json({error:'Indirizzo non valido.'},400)}if(!['http:','https:'].includes(u.protocol))return json({error:'Indirizzo non valido.'},400);
 const id=user.userId+':'+a.id;const found=await db().prepare('SELECT id FROM saved_articles WHERE id=? AND user_id=?').bind(id,user.userId).first();
 if(found){await db().prepare('DELETE FROM saved_articles WHERE id=? AND user_id=?').bind(id,user.userId).run();return json({saved:false})}
 const c=await db().prepare('SELECT count(*) AS n FROM saved_articles WHERE user_id=?').bind(user.userId).first<any>();if(c.n>=100)return json({error:'Puoi salvare fino a 100 notizie. Rimuovine una per continuare.'},400);
 const safe={id:a.id,title:a.title,source:a.source,url:u.href,category:String(a.category||'Italia').slice(0,30),published:Number.isFinite(Date.parse(a.published))?a.published:new Date().toISOString()};
 await db().prepare('INSERT INTO saved_articles (id,user_id,article,created_at) VALUES (?,?,?,?)').bind(id,user.userId,JSON.stringify(safe),new Date().toISOString()).run();return json({saved:true});}
 if(path==='articles'&&request.method==='GET'){const rows=await db().prepare('SELECT id,title,body,created_at FROM personal_articles WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.userId).all<any>();return json({articles:rows.results.map(r=>({id:r.id,title:r.title,text:r.body,published:r.created_at,source:'La tua libreria',category:'Personale',url:'',full:true}))})}
 if(path==='articles'&&request.method==='POST'){
 const title=typeof body.title==='string'?body.title.trim():'';const text=typeof body.text==='string'?body.text.trim():'';
 if(title.length<3||title.length>180||text.length<80||text.length>50000||body.authorized!==true)return json({error:'Inserisci un titolo, un testo tra 80 e 50.000 caratteri e conferma di poterlo utilizzare.'},400);
 const c=await db().prepare('SELECT count(*) AS n FROM personal_articles WHERE user_id=?').bind(user.userId).first<any>();if(c.n>=100)return json({error:'La libreria può contenere fino a 100 testi.'},400);
 const id=crypto.randomUUID();await db().prepare('INSERT INTO personal_articles (id,user_id,title,body,created_at) VALUES (?,?,?,?,?)').bind(id,user.userId,title,text,new Date().toISOString()).run();return json({ok:true,id});}
 if(path==='articles'&&request.method==='DELETE'){const id=new URL(request.url).searchParams.get('id');await db().prepare('DELETE FROM personal_articles WHERE id=? AND user_id=?').bind(id,user.userId).run();return json({ok:true})}
 if(path==='checkout'&&request.method==='POST'){
 if(!ready())return json({error:'Gli abbonamenti non sono ancora attivi. Potrai inserire carta e dati di fatturazione nel checkout protetto quando il servizio sarà disponibile.'},503);
 if(p.stripe_customer&&['active','trialing','past_due','unpaid'].includes(p.status))return json({error:'Hai già un abbonamento. Gestiscilo dalla sezione Pagamenti.'},409);
 const price=await stripe('prices/'+encodeURIComponent(env.STRIPE_PRICE_ID!));if(!price.active||price.currency!=='eur'||price.recurring?.interval!=='month'||price.recurring?.interval_count!==1||!Number.isInteger(price.unit_amount)||price.unit_amount<=0)return json({error:'Il piano è in aggiornamento.'},503);
 if(p.checkout_session&&Date.now()-p.checkout_at<1800000){const old=await stripe('checkout/sessions/'+encodeURIComponent(p.checkout_session));if(old.status==='open'&&old.url)return json({url:old.url})}
 const claim=await db().prepare('UPDATE profiles SET checkout_at=? WHERE user_id=? AND checkout_at<?').bind(Date.now(),user.userId,Date.now()-30000).run();if(!claim.meta.changes)return json({error:'Attendi qualche secondo prima di riprovare.'},429);
 const origin=new URL(request.url).origin;const data=new URLSearchParams({mode:'subscription','line_items[0][price]':env.STRIPE_PRICE_ID!,'line_items[0][quantity]':'1',success_url:origin+'/?checkout=success',cancel_url:origin+'/?checkout=cancelled',client_reference_id:user.userId,'subscription_data[metadata][onda_user_id]':user.userId,'metadata[onda_user_id]':user.userId,billing_address_collection:'required','tax_id_collection[enabled]':'true',locale:'it'});
 if(p.stripe_customer)data.set('customer',p.stripe_customer);else data.set('customer_email',p.email);
 const s=await stripe('checkout/sessions',data);await db().prepare('UPDATE profiles SET checkout_session=? WHERE user_id=?').bind(s.id,user.userId).run();return json({url:s.url});}
 if(path==='billing'&&request.method==='POST'){
 if(!env.STRIPE_SECRET_KEY||!p.stripe_customer)return json({error:'Non hai ancora un metodo di pagamento associato. I dati della carta saranno gestiti da Stripe.'},400);
 const session=await stripe('billing_portal/sessions',new URLSearchParams({customer:p.stripe_customer,return_url:new URL(request.url).origin+'/?account=1',locale:'it'}));return json({url:session.url});}
 return json({error:'Risorsa non trovata.'},404);
 }catch(error){console.error('ONDA API:',path,error instanceof Error?error.message:'error');return json({error:'Il servizio non è disponibile in questo momento. Riprova tra poco.'},503)}
}
export const GET=handler;export const POST=handler;export const DELETE=handler;
