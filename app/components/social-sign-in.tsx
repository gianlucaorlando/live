'use client';
import {useEffect,useState} from 'react';
type Provider={id:string;name:string;enabled:boolean};
const defaults:Provider[]=[{id:'google',name:'Google',enabled:false},{id:'apple',name:'Apple',enabled:false},{id:'facebook',name:'Facebook',enabled:false}];
export function SocialSignIn(){
 const [providers,setProviders]=useState(defaults),[csrf,setCsrf]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();let active=true;
 (async()=>{try{const r=await fetch('/api/auth/options',{signal:controller.signal});if(!r.ok)throw Error();const d=await r.json() as {providers?:Provider[]};if(!active)return;const safe=defaults.map(p=>({...p,enabled:d.providers?.some((v:Provider)=>v.id===p.id&&v.enabled===true)===true}));setProviders(safe);if(safe.some(p=>p.enabled)){const token=await fetch('/api/auth/csrf',{signal:controller.signal});if(!token.ok)throw Error();const value=await token.json() as {csrfToken?:string};if(typeof value.csrfToken!=='string'||!value.csrfToken)throw Error();if(active)setCsrf(value.csrfToken)}}catch{if(active)setError('Non riusciamo a verificare gli accessi social. Riapri questa finestra tra poco.')}finally{if(active)setLoading(false)}})();
 return()=>{active=false;controller.abort()};},[]);
 return <div className="social-access"><div className="social-login-grid" aria-label="Accesso con account social">{providers.map(provider=><form method="post" action={'/api/auth/signin/'+provider.id} target="_top" key={provider.id}><input type="hidden" name="csrfToken" value={csrf}/><input type="hidden" name="callbackUrl" value="/?account=1"/><button className={'social-login social-'+provider.id} disabled={loading||!provider.enabled||!csrf} aria-describedby={!provider.enabled?'social-activation-note':undefined}><img src={'/social/'+provider.id+'.svg'} width="21" height="21" alt=""/><span>Continua con {provider.name}</span>{!provider.enabled&&<small>{loading?'Verifica…':'Da attivare'}</small>}</button></form>)}</div>{error&&<p className="form-error" role="alert">{error}</p>}{!loading&&providers.some(p=>!p.enabled)&&<p className="social-note" id="social-activation-note">Gli accessi indicati “Da attivare” saranno disponibili dopo il collegamento del servizio.</p>}<p className="social-note">Usa sempre lo stesso metodo per ritrovare la tua libreria e il tuo abbonamento.</p></div>;
}
export function SocialSignOut(){
 const [csrf,setCsrf]=useState('');
 useEffect(()=>{const controller=new AbortController();fetch('/api/auth/csrf',{signal:controller.signal}).then(r=>r.ok?r.json() as Promise<{csrfToken?:string}>:null).then(d=>{if(typeof d?.csrfToken==='string')setCsrf(d.csrfToken)}).catch(()=>{});return()=>controller.abort()},[]);
 return <form method="post" action="/api/auth/signout" target="_top"><input type="hidden" name="csrfToken" value={csrf}/><input type="hidden" name="callbackUrl" value="/signout-with-chatgpt?return_to=%2F"/><button className="sign-out" disabled={!csrf}>Esci dal tuo account</button></form>;
}
