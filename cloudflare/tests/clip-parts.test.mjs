import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
const origin='https://jamal.example.test',token='ab'.repeat(32),session='cd'.repeat(32),credential='fixture',email='owner@example.test';
const sha=v=>createHash('sha256').update(v).digest('hex');
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'clip-tests',modules:true,scriptPath:'dist-worker/index.js',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],bindings:{JAMAL_OWNER_EMAIL:email,JAMAL_OWNER_CREDENTIAL:credential}}]}));
await test('resumable clip upload and byte-exact authenticated playback',async t=>{try{
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir('migrations')).filter(n=>n.endsWith('.sql')).sort()){
  const sql=(await readFile('migrations/'+name,'utf8')).replace(/--> statement-breakpoint/g,'');let statement='',quoted=false;
  for(let i=0;i<sql.length;i++){const c=sql[i];statement+=c;if(c==="'"){if(quoted&&sql[i+1]==="'")statement+=sql[++i];else quoted=!quoted;}if(c===';'&&!quoted){await db.prepare(statement).run();statement='';}}if(statement.trim())await db.prepare(statement).run();
 }
 const now=Date.now(),id='00000000-0000-4000-8000-000000000011',jobId='00000000-0000-4000-8000-000000000012',claim='00000000-0000-4000-8000-000000000013';
 await db.prepare('INSERT INTO auth_sessions(token_hash,credential_tag,expires_at) VALUES(?,?,?)').bind(sha(session),sha(email+'|'+credential),now+3600000).run();
 await db.prepare('INSERT INTO generator_devices(id,owner,name,token_hash,created_at,expires_at) VALUES(?,?,?,?,?,?)').bind('cloud-worker','owner','Test',sha(token),now,now+3600000).run();
 await db.prepare('INSERT INTO generator_jobs(id,owner,url,status,message,options,device_id,claim,lease_until,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(jobId,'owner','https://kick.com/jama1bieber/videos/'+jobId,'running','fixture','{}','cloud-worker',claim,now+3600000,now,now).run();
 const bytes=randomBytes(2300123);bytes.write('ftyp',4,'ascii');const size=bytes.length,partSize=196608;
 const meta={id,jobId,claim,title:'Fixture',start:10,end:45,duration:38};
 const upload=(part,body,overrides={})=>mf.dispatchFetch(origin+'/api/generator/file',{method:'POST',headers:{'X-Jamal-Device':token,'X-Jamal-File':encodeURIComponent(JSON.stringify(meta)),'X-Jamal-Upload':'parts-v1','X-Jamal-Total-Size':String(size),'X-Jamal-Part':String(part),'Content-Length':String(body.length),...overrides},body});
 const get=(query='',headers={})=>mf.dispatchFetch(origin+'/api/generator/file?id='+id+query,{headers:{Cookie:'__Host-jamal='+session,...headers}});
 await t.test('rejects unauthenticated uploads',async()=>assert.equal((await upload(0,bytes.subarray(0,partSize),{'X-Jamal-Device':'00'.repeat(32)})).status,401));
 await t.test('cannot publish an incomplete MP4',async()=>assert.equal((await upload('complete',Buffer.alloc(0))).status,409));
 await t.test('accepts duplicate parts without duplicating bytes',async()=>{for(let i=0;i<2;i++)assert.equal((await upload(0,bytes.subarray(0,partSize))).status,200);assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM generator_clip_parts').first()).n,1)});
 await t.test('unpublished MP4 stays invisible',async()=>assert.equal((await get()).status,404));
 await t.test('rejects incorrect part sizes',async()=>assert.equal((await upload(1,bytes.subarray(partSize,partSize+10))).status,400));
 await t.test('resumes remaining parts and publishes only when complete',async()=>{for(let i=1;i<Math.ceil(size/partSize);i++)assert.equal((await upload(i,bytes.subarray(i*partSize,(i+1)*partSize))).status,200);const r=await upload('complete',Buffer.alloc(0));assert.equal(r.status,200);assert.equal((await r.json()).complete,true);assert.equal((await upload('complete',Buffer.alloc(0))).status,200)});
 await t.test('anonymous playback denied',async()=>assert.equal((await mf.dispatchFetch(origin+'/api/generator/file?id='+id)).status,401));
 await t.test('open-ended media ranges are bounded',async()=>{const r=await get('',{Range:'bytes=0-'});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),`bytes 0-${partSize-1}/${size}`);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes.subarray(0,partSize))});
 await t.test('cross-part seeks and suffix preserve exact bytes',async()=>{for(const [start,end,range] of [[partSize-13,partSize+20,`bytes=${partSize-13}-${partSize+20}`],[size-31,size-1,'bytes=-31']]){const r=await get('',{Range:range});assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes.subarray(start,end+1))}});
 await t.test('full download and repeated playback preserve all bytes',async()=>{for(let i=0;i<2;i++){const r=await get('&download=1');assert.equal(r.status,200);assert.equal(r.headers.get('content-length'),String(size));assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes)}});
 await t.test('out-of-range requests return 416',async()=>assert.equal((await get('',{Range:`bytes=${size}-`})).status,416));
 await t.test('old BLOB clips play through native hex decoding',async()=>{const legacy='00000000-0000-4000-8000-000000000014',small=bytes.subarray(0,2222);await db.prepare('INSERT INTO generator_clips(id,owner,job_id,title,start,end,duration,size,r2_key,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(legacy,'owner',jobId,'Legacy',0,10,10,small.length,'d1:'+legacy,now).run();await db.prepare('INSERT INTO generator_clip_chunks(clip_id,owner,chunk_index,data) VALUES(?,?,?,?)').bind(legacy,'owner',0,small).run();const r=await mf.dispatchFetch(origin+'/api/generator/file?id='+legacy,{headers:{Cookie:'__Host-jamal='+session,Range:'bytes=100-200'}});assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),small.subarray(100,201))});
 await t.test('expired claims cannot write more parts',async()=>{await db.prepare("UPDATE generator_jobs SET status='completed' WHERE id=?").bind(jobId).run();assert.equal((await upload(0,bytes.subarray(0,partSize))).status,409)});
 await t.test('explicit deletion removes the parts and metadata',async()=>{const r=await mf.dispatchFetch(origin+'/api/generator/file?id='+id,{method:'DELETE',headers:{Cookie:'__Host-jamal='+session,Origin:origin}});assert.equal(r.status,200);assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM generator_clip_parts WHERE clip_id=?').bind(id).first()).n,0);assert.equal((await get()).status,404)});
 }finally{await mf.dispose()}});
