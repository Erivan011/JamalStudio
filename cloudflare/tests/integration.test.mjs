import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {pbkdf2Sync,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
const password='Fixture-only-password-2026';
const salt=Buffer.alloc(16,7),hash=pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex');
const credential='pbkdf2-sha256$100000$'+salt.toString('hex')+'$'+hash;
let registeredScope,registeredRedirect,rpcMethods=[],toolArgs=[],refreshes=0;
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'jamal-tests',modules:true,scriptPath:'dist-worker/index.js',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],bindings:{JAMAL_OWNER_EMAIL:'owner@example.test',JAMAL_OWNER_CREDENTIAL:credential,JAMAL_ENCRYPTION_KEY:'11'.repeat(32),JAMAL_METRICS_TOKEN:'22'.repeat(32),JAMAL_CLOUD_TOKEN:'33'.repeat(32),JAMAL_CLOUD_DEPLOYED:'0'},outboundService:async r=>{
 const u=new URL(r.url);if(u.origin==='https://app.metricool.com'&&u.pathname==='/oauth/register'){const p=await r.json();registeredScope=p.scope;registeredRedirect=p.redirect_uris[0];return Response.json({client_id:'fixture_client',token_endpoint_auth_method:'none'})}
 if(u.origin==='https://app.metricool.com'&&u.pathname==='/oauth/token'){const form=new URLSearchParams(await r.text());if(form.get('grant_type')==='refresh_token'){assert.equal(form.get('refresh_token'),'fixture_refresh_secret');refreshes++}return Response.json({access_token:'fixture_access_secret',refresh_token:'fixture_refresh_secret',expires_in:3600,token_type:'Bearer'});}
 if(u.href==='https://ai.metricool.com/mcp'){const p=await r.json();rpcMethods.push(p.method);if(p.method==='notifications/initialized')return new Response(null,{status:202});let result;if(p.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{}}};else if(p.method==='tools/list')result={tools:[{name:'getAnalyticsDataByMetrics'}]};else if(p.method==='tools/call'){toolArgs.push(p.params.arguments);const metrics=p.params.arguments.metrics;const rows=metrics.includes('IGRE23')?[['20261110','https://www.instagram.com/reel/Dfi7-UfD3Rs/','Fixture de atualização','1307','18','1','2','46.49','13.1']]:metrics.includes('IGEV01')?[['6',null,null,'20261109'],[null,'2','0','20261111']]:[];result={content:[{type:'text',text:JSON.stringify({rows})}]};}else throw Error('Unexpected RPC');if(p.method==='tools/list')return new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('event: message\ndata: '+JSON.stringify({jsonrpc:'2.0',id:p.id,result})+'\n\n'))}}),{headers:{'Content-Type':'text/event-stream'}});return Response.json({jsonrpc:'2.0',id:p.id,result})}
 throw Error('Unexpected external destination '+u.origin);
}}]}));
const base='https://jamal.example.test';
async function call(path,method='GET',body,extra={}){const raw=body===undefined?undefined:JSON.stringify(body);return mf.dispatchFetch(base+path,{method,redirect:'manual',headers:{...(raw?{'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(raw))}:{}),...(['GET','HEAD'].includes(method)?{}:{Origin:base}),...extra},...(raw?{body:raw}:{})})}
await test('independent private dashboard, OAuth and collection',async t=>{try{
 const db=await mf.getD1Database('DB');for(const name of (await readdir('migrations')).filter(n=>n.endsWith('.sql')).sort()){const sql=(await readFile('migrations/'+name,'utf8')).replace(/--> statement-breakpoint/g,'');let statement='',quoted=false;for(let i=0;i<sql.length;i++){const char=sql[i];statement+=char;if(char==="'"){if(quoted&&sql[i+1]==="'"){statement+=sql[++i]}else quoted=!quoted;}if(char===';'&&!quoted){await db.prepare(statement).run();statement='';}}if(statement.trim())await db.prepare(statement).run();}
 await t.test('anonymous state denied',async()=>assert.equal((await call('/api/state')).status,401));
 await t.test('forged ChatGPT identity denied',async()=>assert.equal((await call('/api/state','GET',undefined,{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'})).status,401));
 await t.test('cross-origin login denied',async()=>assert.equal((await call('/api/auth/login','POST',{email:'owner@example.test',password},{Origin:'https://attacker.test'})).status,403));
 let cookie;await t.test('own login and secure cookie',async()=>{const r=await call('/api/auth/login','POST',{email:'owner@example.test',password});assert.equal(r.status,200);const c=r.headers.get('set-cookie');assert.match(c,/HttpOnly/);assert.match(c,/Secure/);assert.match(c,/SameSite=Lax/);cookie=c.split(';')[0]});
 const signed=(p,m='GET',b,more={})=>call(p,m,b,{Cookie:cookie,...more});
 await t.test('authenticated initial data and no fake TikTok numbers',async()=>{const r=await signed('/api/state');assert.equal(r.status,200);const {state}=await r.json();assert.equal(state.clips.length,2);assert.equal(state.clips[0].views,307);assert.ok(state.clips.every(c=>c.platform==='Instagram'))});
 await t.test('cross-origin update denied',async()=>assert.equal((await signed('/api/state','PUT',{},{Origin:'https://attacker.test'})).status,403));
 let state;await t.test('OAuth read scope and PKCE',async()=>{const r=await signed('/api/metricool/connect','POST');assert.equal(r.status,200);const url=new URL((await r.json()).url);assert.equal(url.origin,'https://app.metricool.com');assert.equal(url.searchParams.get('scope'),'mcp:read');assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.equal(registeredScope,'mcp:read');assert.equal(registeredRedirect,base+'/api/metricool/callback');state=url.searchParams.get('state');assert.equal(state.length,64)});
 await t.test('invalid OAuth state rejected',async()=>{const r=await signed('/api/metricool/callback?code=fixture&state='+'0'.repeat(64));assert.equal(r.status,303);assert.match(r.headers.get('location'),/metricool=error$/)});
 await t.test('valid OAuth callback',async()=>{const r=await signed('/api/metricool/callback?code=fixture&state='+state);assert.equal(r.status,303);assert.match(r.headers.get('location'),/metricool=connected$/)});
 await t.test('OAuth state cannot be replayed',async()=>{const r=await signed('/api/metricool/callback?code=fixture&state='+state);assert.match(r.headers.get('location'),/metricool=error$/)});
 await t.test('provider credentials encrypted in D1',async()=>{const row=await db.prepare("SELECT payload FROM metricool_private WHERE id='tokens'").first();assert.ok(row);assert.ok(!row.payload.includes('fixture_access_secret'));assert.ok(!row.payload.includes('fixture_refresh_secret'))});
 await t.test('live collector protocol against controlled provider fixture',async()=>{const r=await signed('/api/metricool/sync','POST');assert.equal(r.status,200);assert.equal((await r.json()).ok,true);assert.ok(rpcMethods.includes('initialize'));assert.ok(rpcMethods.includes('tools/list'));assert.ok(toolArgs.every(a=>a.brandId==='7966655'));});
 await t.test('new source values reached the persistent catalogue',async()=>{const {state}=await (await signed('/api/state')).json();const c=state.clips.find(c=>c.url.includes('Dfi7-'));assert.equal(c.views,1307);assert.equal(c.avgWatch,13.1);assert.equal(c.origin,'Não separado')});
 await t.test('empty TikTok stays empty rather than zero',async()=>{const {snapshots}=await (await signed('/api/channels')).json();const tk=snapshots.find(s=>s.network==='TikTok');assert.equal(tk.status,'empty');assert.equal(tk.followers,null);assert.deepEqual(tk.posts,[])});
 await t.test('immediate repeated manual sync is rate limited',async()=>assert.equal((await signed('/api/metricool/sync','POST')).status,429));
 await t.test('expired access is refreshed without another user login',async()=>{const row=await db.prepare("SELECT payload FROM metricool_private WHERE id='tokens'").first();const [iv,ciphertext]=row.payload.split('.').map(v=>Buffer.from(v,'base64url')),key=Buffer.alloc(32,0x11),cipherBody=ciphertext.subarray(0,-16),tag=ciphertext.subarray(-16),dec=createDecipheriv('aes-256-gcm',key,iv);dec.setAuthTag(tag);const data=JSON.parse(Buffer.concat([dec.update(cipherBody),dec.final()]).toString());data.expires_at=0;const nextIv=randomBytes(12),enc=createCipheriv('aes-256-gcm',key,nextIv),encrypted=Buffer.concat([enc.update(JSON.stringify(data)),enc.final(),enc.getAuthTag()]);await db.prepare("UPDATE metricool_private SET payload=? WHERE id='tokens'").bind(nextIv.toString('base64url')+'.'+encrypted.toString('base64url')).run();await db.prepare('UPDATE metricool_status SET last_attempt=NULL,lease_until=0 WHERE id=1').run();const r=await signed('/api/metricool/sync','POST');assert.equal((await r.json()).ok,true);assert.equal(refreshes,1)});
 await t.test('private clip is protected',async()=>assert.equal((await call('/api/generator/file?id=00000000-0000-4000-8000-000000000001')).status,401));
 await t.test('successful channel evidence and daily observations are retained',async()=>{
  const d=await (await signed('/api/channels')).json();
  assert.equal(d.lastGood.find(s=>s.network==='Instagram').followers,6);
  const day=d.history.find(s=>s.network==='Instagram');assert.equal(day.followers,6);assert.equal(day.views,1307);assert.equal(day.measuredPosts,1);
 });
 await t.test('failed collection does not erase the last valid channel evidence',async()=>{
  const payload={network:'Instagram',status:'error',source:'Fixture',checkedAt:new Date(Date.now()+1000).toISOString(),sourceAsOf:null,message:'Provider unavailable',followers:null,gained:null,lost:null,posts:[]};
  const r=await call('/api/channels/collect','POST',payload,{Authorization:'Bearer '+'22'.repeat(32)});assert.equal(r.status,200);
  const d=await (await signed('/api/channels')).json();assert.equal(d.snapshots.find(s=>s.network==='Instagram').status,'error');assert.equal(d.lastGood.find(s=>s.network==='Instagram').followers,6);assert.equal(d.history.find(s=>s.network==='Instagram').followers,6);
 });
 await t.test('older observations cannot replace newer valid evidence or daily values',async()=>{
  const payload={network:'Instagram',status:'available',source:'Old fixture',checkedAt:new Date(Date.now()-60000).toISOString(),sourceAsOf:null,message:'Old value',followers:99,gained:null,lost:null,posts:[]};
  assert.equal((await call('/api/channels/collect','POST',payload,{Authorization:'Bearer '+'22'.repeat(32)})).status,200);
  const d=await (await signed('/api/channels')).json();assert.equal(d.snapshots.find(s=>s.network==='Instagram').status,'error');assert.equal(d.lastGood.find(s=>s.network==='Instagram').followers,6);assert.equal(d.history.find(s=>s.network==='Instagram').followers,6);
 });
 await t.test('confirmed zero followers remains zero and missing views stays null',async()=>{
  const payload={network:'Twitch',status:'available',source:'Fixture',checkedAt:new Date().toISOString(),sourceAsOf:null,message:'Zero is measured',followers:0,gained:null,lost:null,posts:[]};
  assert.equal((await call('/api/channels/collect','POST',payload,{Authorization:'Bearer '+'22'.repeat(32)})).status,200);
  const d=await (await signed('/api/channels')).json();assert.equal(d.lastGood.find(s=>s.network==='Twitch').followers,0);assert.equal(d.history.find(s=>s.network==='Twitch').views,null);
 });
 await t.test('collector rejects wrong credentials',async()=>assert.equal((await call('/api/channels/collect','POST',{}, {Authorization:'Bearer '+'00'.repeat(32)})).status,401));
 await t.test('disconnect stops cloud collection',async()=>{assert.equal((await signed('/api/metricool/disconnect','POST')).status,200);assert.equal((await (await signed('/api/metricool/status')).json()).connected,false)});
 await t.test('logout revokes the server-side session',async()=>{assert.equal((await signed('/api/auth/logout','POST')).status,200);assert.equal((await signed('/api/state')).status,401)});
 await t.test('login brute force is limited',async()=>{let last;for(let i=0;i<7;i++)last=await call('/api/auth/login','POST',{email:'owner@example.test',password:'wrong'});assert.equal(last.status,429)});
}finally{await mf.dispose()}});

