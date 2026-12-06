export const PLUS_OFFER = { amount: 299, currency: 'eur', interval: 'month' } as const;
export type PaymentMode = 'test' | 'live';
export type PaymentEnv = { STRIPE_MODE?: string; STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string; STRIPE_PRICE_ID?: string; STRIPE_PORTAL_CONFIGURATION_ID?: string; OPERATOR_NAME?: string; OPERATOR_EMAIL?: string };
export const paymentMode = (env: PaymentEnv): PaymentMode => env.STRIPE_MODE === 'live' ? 'live' : 'test';
export function paymentConfigured(env: PaymentEnv) {
 const mode=paymentMode(env), prefix=mode==='live'?/^(sk|rk)_live_/:/^(sk|rk)_test_/;
 return !!(prefix.test(env.STRIPE_SECRET_KEY||'')&&env.STRIPE_PRICE_ID&&env.STRIPE_PORTAL_CONFIGURATION_ID&&env.OPERATOR_NAME?.trim()&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.OPERATOR_EMAIL||'')&&(mode==='test'||env.STRIPE_WEBHOOK_SECRET));
}
export function validPrice(price:any,mode:PaymentMode){return !!(price?.active&&price.livemode===(mode==='live')&&price.currency===PLUS_OFFER.currency&&price.unit_amount===PLUS_OFFER.amount&&price.recurring?.interval==='month'&&price.recurring?.interval_count===1)}
export function hasFullAccess(status:string){return status==='active'||status==='trialing'}
export function ownedCheckout(session:any,uid:string,mode:PaymentMode){return !!(session?.mode==='subscription'&&session.client_reference_id===uid&&session.livemode===(mode==='live'))}
export function chooseSubscription(subs:any[],uid:string,priceId:string,mode:PaymentMode){
 return subs.filter(s=>s&&s.metadata?.onda_user_id===uid&&s.livemode===(mode==='live')&&s.items?.data?.some((i:any)=>i.price?.id===priceId&&i.quantity===1))
 .sort((a,b)=>Number(hasFullAccess(b.status))-Number(hasFullAccess(a.status))||(b.created||0)-(a.created||0))[0]||null;
}
export async function stripeRequest(env:PaymentEnv,path:string,body?:URLSearchParams,idempotencyKey?:string){
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Stripe-Version':'2026-11-18.endive',...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{}),...(idempotencyKey?{'Idempotency-Key':idempotencyKey}:{})},body,signal:AbortSignal.timeout(15000)});
 const d:any=await r.json();if(!r.ok)throw Error('Il servizio pagamenti non è disponibile. Riprova più tardi.');return d;
}
export async function verifyStripeEvent(raw:string,signature:string,secret:string,now=Date.now()):Promise<any|null>{
 if(!secret||raw.length>150000)return null;
 const parts=signature.split(',').map(p=>p.trim()),t=parts.find(v=>v.startsWith('t='))?.slice(2)||'';
 if(!/^\d+$/.test(t)||Math.abs(now/1000-Number(t))>300)return null;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 for(const value of parts.filter(p=>p.startsWith('v1='))){const h=value.slice(3);if(!/^[a-f0-9]{64}$/.test(h))continue;const bytes=Uint8Array.from(h.match(/../g)!,x=>parseInt(x,16));if(await crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(t+'.'+raw))){try{return JSON.parse(raw)}catch{return null}}}return null;
}
