import {env} from 'cloudflare:workers';
import {uploadBytes} from '@/lib/media';
import {z} from 'zod';
const encoder=new TextEncoder();
export const json=(value:unknown,status=200,headers:Record<string,string>={})=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store',...headers}});
export async function sha(value:string){return hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))}
export function hex(value:ArrayBuffer){return Array.from(new Uint8Array(value),v=>v.toString(16).padStart(2,'0')).join('')}
export function random(){return hex(crypto.getRandomValues(new Uint8Array(32)).buffer)}
export function sameOrigin(r:Request){return r.headers.get('origin')===new URL(r.url).origin}
export async function boundedJson(r:Request,max=12000){const size=Number(r.headers.get('content-length'));if(!Number.isSafeInteger(size)||size<1||size>max)throw Error('Tamanho inválido.');return JSON.parse(new TextDecoder().decode(await uploadBytes(r.body,size,max)))}
export function cookieToken(r:Request){return /(?:^|;\s*)__Host-jamal=([a-f0-9]{64})(?:;|$)/.exec(r.headers.get('cookie')||'')?.[1]||null}
export async function credentialTag(){return sha((env.JAMAL_OWNER_EMAIL||'')+'|'+(env.JAMAL_OWNER_CREDENTIAL||''))}
export async function verifyPassword(password:string,record:string){
 const p=record.split('$');if(p.length!==4||p[0]!=='pbkdf2-sha256'||p[1]!=='100000'||!/^[a-f0-9]{32}$/.test(p[2])||!/^[a-f0-9]{64}$/.test(p[3]))throw Error('Credencial não configurada.');
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 const result=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:Uint8Array.from(p[2].match(/../g)!,v=>parseInt(v,16))},key,256);
 const actual=hex(result);let diff=0;for(let i=0;i<64;i++)diff|=actual.charCodeAt(i)^p[3].charCodeAt(i);return diff===0;
}
export async function userFor(r:Request){
 if(!env.DB||!env.JAMAL_OWNER_EMAIL||!env.JAMAL_OWNER_CREDENTIAL)return null;const token=cookieToken(r);if(!token)return null;
 const row=await env.DB.prepare('SELECT expires_at,credential_tag FROM auth_sessions WHERE token_hash=?').bind(await sha(token)).first<{expires_at:number;credential_tag:string}>();
 if(!row||row.expires_at<Date.now()||row.credential_tag!==await credentialTag())return null;
 return {userId:'owner',displayName:'Jamal',email:env.JAMAL_OWNER_EMAIL,fullName:null};
}
export async function authRoute(r:Request,path:string){
 if(path==='/api/auth/session'&&r.method==='GET')return await userFor(r)?json({ok:true}):json({error:'Entre para acessar.'},401);
 if(r.method!=='POST'||!sameOrigin(r))return json({error:'Solicitação não autorizada.'},403);
 if(path==='/api/auth/logout'){
  const token=cookieToken(r);if(token)await env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await sha(token)).run();return json({ok:true},200,{'Set-Cookie':'__Host-jamal=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});
 }
 if(path!=='/api/auth/login')return json({error:'Rota não encontrada.'},404);
 if(!env.JAMAL_OWNER_EMAIL||!env.JAMAL_OWNER_CREDENTIAL)return json({error:'A configuração de acesso ainda precisa ser concluída na hospedagem.'},503);
 let body;try{body=await boundedJson(r)}catch{return json({error:'Revise os campos.'},400)}
 if(typeof body.email!=='string'||body.email.length>254||typeof body.password!=='string'||body.password.length<1||body.password.length>256)return json({error:'E-mail ou senha incorretos.'},401);
 const now=Date.now(),ip=await sha(r.headers.get('cf-connecting-ip')||'local'),email=await sha(body.email.trim().toLowerCase());
 // Rate limit combinado IP + email + honeypot
 const honeypot=body.honeypot||'';if(honeypot)return json({error:'Suspensão automática.'},429);
 const limit=await env.DB.prepare('INSERT INTO auth_limits(id,email_hash,attempts,window_at) VALUES(?,?,1,?) ON CONFLICT(id,email_hash) DO UPDATE SET attempts=CASE WHEN auth_limits.window_at<? THEN 1 ELSE auth_limits.attempts+1 END,window_at=CASE WHEN auth_limits.window_at<? THEN excluded.window_at ELSE auth_limits.window_at END RETURNING attempts').bind(ip,email,now,now-900000,now-900000).first<{attempts:number}>();
 if(!limit||limit.attempts>5)return json({error:'Muitas tentativas. Aguarde 15 minutos.'},429,{'Retry-After':'900'});
 const valid=await verifyPassword(body.password,env.JAMAL_OWNER_CREDENTIAL);
 if(!valid||body.email.trim().toLowerCase()!==env.JAMAL_OWNER_EMAIL.toLowerCase())return json({error:'E-mail ou senha incorretos.'},401);
 const token=random();await env.DB.batch([
  env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at<?').bind(now),
  env.DB.prepare('DELETE FROM auth_limits WHERE window_at<?').bind(now-900000),
  env.DB.prepare('INSERT INTO auth_sessions(token_hash,credential_tag,expires_at) VALUES(?,?,?)').bind(await sha(token),await credentialTag(),now+7*86400000),
 ]);
 return json({ok:true},200,{'Set-Cookie':`__Host-jamal=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`});
}
