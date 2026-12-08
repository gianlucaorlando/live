import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encode} from '@auth/core/jwt';
import {socialAuthOptions,socialAuthConfig,socialUserId,getSocialUser,handleSocialAuth,contactEmail} from '../app/lib/social-auth.ts';
const origin='https://onda-auth-test.example';
const env={AUTH_SOCIAL_ENABLED:'true',AUTH_URL:origin,AUTH_SECRET:'test-only-not-a-real-secret-0123456789',AUTH_GOOGLE_ID:'test-google',AUTH_GOOGLE_SECRET:'test-google-secret',AUTH_FACEBOOK_ID:'test-facebook',AUTH_FACEBOOK_SECRET:'test-facebook-secret'};
const cookieName='__Secure-authjs.session-token';
const req=(path,init={})=>new Request(origin+'/api/auth/'+path,init);
const cookies=r=>r.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');
const mergeCookies=(...values)=>{const jar=new Map();for(const value of values)for(const pair of value.split('; ')){const i=pair.indexOf('=');if(i>0)jar.set(pair.slice(0,i),pair.slice(i+1))}return [...jar].map(([key,value])=>key+'='+value).join('; ')};
test('only configured and explicitly enabled providers become available; options contain no secrets',async()=>{
 assert.ok(socialAuthOptions({}).every(p=>!p.enabled));
 assert.ok(socialAuthOptions({...env,AUTH_SOCIAL_ENABLED:'false'}).every(p=>!p.enabled));
 assert.equal(socialAuthOptions(env).find(p=>p.id==='apple').enabled,false);
 const response=await handleSocialAuth(req('options'),env);const text=await response.text();
 assert.ok(!text.includes('test-google-secret')&&!text.includes('AUTH_SECRET'));
 assert.deepEqual(JSON.parse(text).providers.map(p=>p.id),['google','apple','facebook']);
 assert.deepEqual(socialAuthOptions({...env,AUTH_TIKTOK_ID:'unused',AUTH_TIKTOK_SECRET:'unused'}).map(p=>p.id),['google','apple','facebook']);
 assert.equal((await handleSocialAuth(req('signin/google'),{})).status,503);
 assert.equal((await handleSocialAuth(new Request('https://other.example/api/auth/csrf'),env)).status,503);
});
test('provider subjects have stable distinct identities and never link through email',async()=>{
 assert.equal(await socialUserId('google','123'),await socialUserId('google','123'));
 assert.notEqual(await socialUserId('google','123'),await socialUserId('facebook','123'));
 const jwt=socialAuthConfig(env).callbacks.jwt;
 const a=await jwt({token:{email:'same@example.com'},account:{provider:'google',providerAccountId:'123'},user:{name:'Lettore',email:'same@example.com'}});
 const b=await jwt({token:{email:'same@example.com'},account:{provider:'facebook',providerAccountId:'123'},user:{name:'Lettore',email:'same@example.com'}});
 assert.notEqual(a.sub,b.sub);
 const apple=await jwt({token:{},account:{provider:'apple',providerAccountId:'123'},user:{name:'Lettore',email:undefined}});
 assert.equal(apple.email,null);
 await assert.rejects(()=>socialUserId('tiktok','123'));
 await assert.rejects(()=>socialUserId('instagram','123'));
});
test('API accepts encrypted valid sessions and rejects forged, expired, disabled or malformed sessions',async()=>{
 const token={sub:await socialUserId('google','abc'),provider:'google',name:'Lettore',email:'lettore@example.com'};
 const encoded=await encode({token,secret:env.AUTH_SECRET,salt:cookieName,maxAge:3600});
 const request=value=>req('session',{headers:{cookie:cookieName+'='+value}});
 assert.equal((await getSocialUser(request(encoded),env)).email,'lettore@example.com');
 assert.equal(await getSocialUser(request(encoded.slice(0,-8)+'tampered'),env),null);
 const expired=await encode({token,secret:env.AUTH_SECRET,salt:cookieName,maxAge:-60});
 assert.equal(await getSocialUser(request(expired),env),null);
 assert.equal(await getSocialUser(request(encoded),{...env,AUTH_SOCIAL_ENABLED:'false'}),null);
 const invalid=await encode({token:{...token,sub:'victim-chatgpt-id'},secret:env.AUTH_SECRET,salt:cookieName,maxAge:3600});
 assert.equal(await getSocialUser(request(invalid),env),null);
 const removed=await encode({token:{...token,provider:'tiktok'},secret:env.AUTH_SECRET,salt:cookieName,maxAge:3600});
 assert.equal(await getSocialUser(request(removed),env),null);
});
test('sign-in requires CSRF and generates provider state; forged callback cannot create a session',async()=>{
 const missing=await handleSocialAuth(req('signin/facebook',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'callbackUrl=%2F'}),env);
 assert.equal(new URL(missing.headers.get('location')).origin,origin);
 const csrf=await handleSocialAuth(req('csrf'),env);const token=await csrf.json();
 const start=await handleSocialAuth(req('signin/facebook',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',cookie:cookies(csrf)},body:new URLSearchParams({csrfToken:token.csrfToken,callbackUrl:'/?account=1'})}),env);
 const location=new URL(start.headers.get('location'));
 assert.equal(location.hostname,'www.facebook.com');assert.ok(location.pathname.includes('v27.0'));
 assert.ok(location.searchParams.get('state'));assert.ok(!location.searchParams.has('client_secret'));
 const callback=await handleSocialAuth(req('callback/facebook?code=not-a-real-code&state=forged',{headers:{cookie:mergeCookies(cookies(csrf),cookies(start))}}),env);
 assert.equal(new URL(callback.headers.get('location')).origin,origin);
 assert.equal(await getSocialUser(req('session',{headers:{cookie:cookies(callback)}}),env),null);
});
test('redirects stay on the site and contact email is validated separately',async()=>{
 const redirect=socialAuthConfig(env).callbacks.redirect;
 assert.equal(await redirect({url:'https://attacker.example',baseUrl:origin}),origin);
 assert.equal(await redirect({url:'//attacker.example',baseUrl:origin}),origin);
 assert.equal(await redirect({url:'/?account=1',baseUrl:origin}),origin+'/?account=1');
 assert.equal(contactEmail('username'),null);
 assert.equal(contactEmail('  lettore@example.com  '),'lettore@example.com');
});
test('a complete OAuth callback creates a usable separate session; sign-out is protected by CSRF',async()=>{
 const csrf=await handleSocialAuth(req('csrf'),env);const token=await csrf.json();
 const start=await handleSocialAuth(req('signin/facebook',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',cookie:cookies(csrf)},body:new URLSearchParams({csrfToken:token.csrfToken,callbackUrl:'/?account=1'})}),env);
 const state=new URL(start.headers.get('location')).searchParams.get('state');
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async input=>{
  const url=String(input instanceof Request?input.url:input);
  if(url.startsWith('https://graph.facebook.com/v27.0/oauth/access_token'))return Response.json({access_token:'test-only-access-token',token_type:'bearer',expires_in:3600});
  if(url.startsWith('https://graph.facebook.com/v27.0/me'))return Response.json({id:'facebook-subject-123',name:'Lettore di prova',email:'lettore@example.com',picture:{data:{url:'https://example.com/avatar'}}});
  throw Error('Unexpected request in OAuth test');
 };
 let callback;
 try{callback=await handleSocialAuth(req('callback/facebook?code=test-code&state='+encodeURIComponent(state),{headers:{cookie:mergeCookies(cookies(csrf),cookies(start))}}),env)}finally{globalThis.fetch=originalFetch}
 assert.equal(callback.headers.get('location'),origin+'/?account=1');
 const cookie=cookies(callback);const user=await getSocialUser(req('session',{headers:{cookie}}),env);
 assert.equal(user?.userId,await socialUserId('facebook','facebook-subject-123'));
 assert.equal(user?.email,'lettore@example.com');
 assert.ok(!cookie.includes('test-only-access-token'));
 const csrfOut=await handleSocialAuth(req('csrf',{headers:{cookie}}),env);const outToken=await csrfOut.json();
 const out=await handleSocialAuth(req('signout',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',cookie:mergeCookies(cookie,cookies(csrfOut))},body:new URLSearchParams({csrfToken:outToken.csrfToken,callbackUrl:'/'})}),env);
 assert.ok(out.headers.getSetCookie().some(c=>c.startsWith(cookieName+'=;')&&c.includes('Max-Age=0')));
});
