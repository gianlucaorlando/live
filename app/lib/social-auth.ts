import {Auth,type AuthConfig} from '@auth/core';
import {getToken} from '@auth/core/jwt';
import Google from '@auth/core/providers/google';
import Apple from '@auth/core/providers/apple';
import Facebook from '@auth/core/providers/facebook';
export const socialProviderIds=['google','apple','facebook'] as const;
export type SocialProvider=typeof socialProviderIds[number];
export type SocialEnv={AUTH_SOCIAL_ENABLED?:string;AUTH_URL?:string;AUTH_SECRET?:string;AUTH_GOOGLE_ID?:string;AUTH_GOOGLE_SECRET?:string;AUTH_APPLE_ID?:string;AUTH_APPLE_SECRET?:string;AUTH_FACEBOOK_ID?:string;AUTH_FACEBOOK_SECRET?:string};
const labels={google:'Google',apple:'Apple',facebook:'Facebook'};
const credentials=(env:SocialEnv,id:SocialProvider)=>({clientId:env[`AUTH_${id.toUpperCase()}_ID` as keyof SocialEnv],clientSecret:env[`AUTH_${id.toUpperCase()}_SECRET` as keyof SocialEnv]});
function authOrigin(env:SocialEnv){try{const u=new URL(env.AUTH_URL||'');if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)return null;return u.origin}catch{return null}}
function configured(env:SocialEnv,id:SocialProvider){const pair=credentials(env,id);return !!(env.AUTH_SOCIAL_ENABLED==='true'&&env.AUTH_SECRET&&env.AUTH_SECRET.length>=32&&authOrigin(env)&&pair.clientId?.trim()&&pair.clientSecret?.trim())}
export function socialAuthOptions(env:SocialEnv){return socialProviderIds.map(id=>({id,name:labels[id],enabled:configured(env,id)}))}
export function contactEmail(value:unknown){return typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())?value.trim():null}
export async function socialUserId(provider:string,subject:string){
 if(!socialProviderIds.includes(provider as SocialProvider)||!subject||subject.length>512)throw Error('Identità social non valida');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([provider,subject])));
 return 'oauth:'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
export function socialAuthConfig(env:SocialEnv):AuthConfig{
 const providers=[];
 for(const id of socialProviderIds){
  if(!configured(env,id))continue;
  const pair=credentials(env,id);
  if(id==='google')providers.push(Google({...pair,checks:['pkce','state','nonce']}));
  if(id==='apple')providers.push(Apple({...pair}));
  if(id==='facebook')providers.push(Facebook({...pair,checks:['state'],authorization:{url:'https://www.facebook.com/v27.0/dialog/oauth',params:{scope:'email'}},token:'https://graph.facebook.com/v27.0/oauth/access_token',userinfo:{url:'https://graph.facebook.com/v27.0/me?fields=id,name,email,picture'}}));
 }
 return {
  providers,secret:env.AUTH_SECRET,basePath:'/api/auth',trustHost:true,useSecureCookies:true,
  session:{strategy:'jwt',maxAge:7*24*60*60},pages:{signIn:'/',error:'/'},
  logger:{error(error){console.error('ONDA social auth:','type' in error?String(error.type):error.name)},warn(code){console.warn('ONDA social auth:',code)},debug(){}},
  callbacks:{
   async jwt({token,account,user}){
    // Never merge identities by email. A provider's stable subject owns its data.
    if(account){token.sub=await socialUserId(account.provider,account.providerAccountId);token.provider=account.provider;token.name=user.name||'';token.email=contactEmail(user.email);token.picture=null}
    return token;
   },
   async redirect({url,baseUrl}){try{const target=new URL(url,baseUrl);return target.origin===baseUrl?target.href:baseUrl}catch{return baseUrl}},
  },
 };
}
export async function getSocialUser(request:Request,env:SocialEnv){
 if(!env.AUTH_SECRET||env.AUTH_SOCIAL_ENABLED!=='true'||new URL(request.url).origin!==authOrigin(env))return null;
 const headers=new Headers({cookie:request.headers.get('cookie')||''});
 const token=await getToken({req:{headers},secret:env.AUTH_SECRET,secureCookie:true});
 if(!token||typeof token.sub!=='string'||!/^oauth:[a-f0-9]{64}$/.test(token.sub)||typeof token.provider!=='string'||!socialProviderIds.includes(token.provider as SocialProvider)||!configured(env,token.provider as SocialProvider))return null;
 return {userId:token.sub,displayName:typeof token.name==='string'?token.name:'',fullName:typeof token.name==='string'?token.name:null,email:contactEmail(token.email),provider:token.provider as SocialProvider};
}
export async function handleSocialAuth(request:Request,env:SocialEnv){
 const url=new URL(request.url),path=url.pathname.replace(/^\/api\/auth\/?/,'');
 const noStore={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(path==='options'&&request.method==='GET')return Response.json({providers:socialAuthOptions(env)},{headers:noStore});
 if(!['GET','POST'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, POST',...noStore}});
 if(new URL(request.url).origin!==authOrigin(env)||!socialAuthOptions(env).some(p=>p.enabled))return Response.json({error:'Gli accessi sono in preparazione. Riprova dopo l’attivazione del servizio scelto.'},{status:503,headers:noStore});
 const config=socialAuthConfig(env);
 const original=await Auth(request,config);
 const response=new Response(original.body,{status:original.status,statusText:original.statusText,headers:original.headers});
 response.headers.set('Cache-Control','no-store');response.headers.set('Referrer-Policy','no-referrer');
 return response;
}
