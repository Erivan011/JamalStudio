import {Buffer} from 'node:buffer';
import {z} from 'zod';
import {db,json,worker,claimed,uuid} from './generator';
import {byteRange,fixedMediaBody,uploadBytes} from './media';

// Each upload gets its own Worker CPU allowance. Never bind an MP4 as a
// number[]: D1 serializes BLOB bindings and responses through JSON.
export const PART_BYTES=196608;
const MAX=25*1024*1024,BUDGET=300*1024*1024;
const meta=z.object({id:uuid,jobId:uuid,claim:uuid,title:z.string().min(1).max(180),start:z.number().min(0).max(86400),end:z.number().min(0).max(86400),duration:z.number().min(.1).max(120)}).strict().refine(v=>v.end>v.start);
export async function uploadParts(request:Request){try{
 const device=await worker(request);if(!device)return json({error:'Conector não autorizado.'},401);
 const header=request.headers.get('x-jamal-file')||'';if(header.length>3000)return json({error:'Metadados inválidos.'},400);
 const parsed=meta.safeParse(JSON.parse(decodeURIComponent(header)));if(!parsed.success)return json({error:'Metadados inválidos.'},400);const data=parsed.data;
 if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
 const total=Number(request.headers.get('x-jamal-total-size')),part=request.headers.get('x-jamal-part');
 if(!Number.isSafeInteger(total)||total<100||total>MAX)return json({error:'Tamanho de MP4 inválido.'},413);
 const existing=await db().prepare('SELECT owner,job_id,size,r2_key FROM generator_clips WHERE id=?').bind(data.id).first<{owner:string;job_id:string;size:number;r2_key:string}>();
 if(existing){
  if(existing.owner!==device.owner||existing.job_id!==data.jobId||existing.size!==total)return json({error:'ID do vídeo já está em uso.'},409);
  // Published metadata is written only after every part was validated.
  if(existing.r2_key.startsWith('d1parts:')){await request.body?.cancel();return json({id:data.id,alreadyStored:true,size:total});}
  const saved=await db().prepare('SELECT COUNT(*) AS n,COALESCE(SUM(length(data)),0) AS size FROM generator_clip_chunks WHERE clip_id=? AND owner=?').bind(data.id,device.owner).first<{n:number;size:number}>();
  if(existing.r2_key.startsWith('d1:')&&saved?.n===Math.ceil(total/1000000)&&saved.size===total){await request.body?.cancel();return json({id:data.id,alreadyStored:true,size:total});}
  return json({error:'O arquivo existente precisa de recuperação antes de ser substituído.'},409);
 }
 const used=await db().prepare('SELECT COALESCE(SUM(size),0) AS size,COUNT(CASE WHEN job_id=? THEN 1 END) AS n FROM generator_clips WHERE owner=?').bind(data.jobId,device.owner).first<{size:number;n:number}>();
 if((used?.size||0)+total>BUDGET)return json({error:'Limite gratuito de 300 MB atingido. Exclua clipes antigos para liberar espaço.'},507);
 if((used?.n||0)>=30)return json({error:'Limite de 30 arquivos por tarefa.'},409);
 const count=Math.ceil(total/PART_BYTES);
 if(part==='complete'){
  const saved=await db().prepare('SELECT COUNT(*) AS n,COALESCE(SUM(size),0) AS size,MIN(part_index) AS first,MAX(part_index) AS last FROM generator_clip_parts WHERE clip_id=? AND owner=? AND job_id=? AND total_size=?').bind(data.id,device.owner,data.jobId,total).first<{n:number;size:number;first:number;last:number}>();
  if(!saved||saved.n!==count||saved.size!==total||saved.first!==0||saved.last!==count-1)return json({error:'MP4 incompleto; retome o envio dos blocos.'},409);
  if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
  await db().prepare('INSERT INTO generator_clips (id,owner,job_id,title,start,end,duration,size,r2_key,created_at) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(data.id,device.owner,data.jobId,data.title,data.start,data.end,data.duration,total,'d1parts:'+data.id,Date.now()).run();
  // Old failed whole-file uploads may have left uncommitted BLOBs. Only
  // remove those after the replacement is complete and visible.
  await db().prepare('DELETE FROM generator_clip_chunks WHERE clip_id=? AND owner=?').bind(data.id,device.owner).run();
  return json({id:data.id,size:total,storage:'D1',complete:true});
 }
 if(!part||!/^\d+$/.test(part))return json({error:'Bloco inválido.'},400);
 const index=Number(part),expected=Math.min(PART_BYTES,total-index*PART_BYTES),length=Number(request.headers.get('content-length'));
 if(!Number.isSafeInteger(index)||index<0||index>=count||length!==expected)return json({error:'Tamanho do bloco inválido.'},400);
 const bytes=Buffer.from(await uploadBytes(request.body,expected,PART_BYTES));if(bytes.byteLength!==expected)return json({error:'Bloco incompleto.'},400);
 if(index===0&&bytes.toString('ascii',4,8)!=='ftyp')return json({error:'Envie um MP4 válido.'},400);
 const result=await db().prepare('INSERT INTO generator_clip_parts (clip_id,owner,job_id,total_size,part_index,size,data) VALUES (?,?,?,?,?,?,?) ON CONFLICT(clip_id,owner,part_index) DO UPDATE SET data=excluded.data,size=excluded.size WHERE generator_clip_parts.job_id=excluded.job_id AND generator_clip_parts.total_size=excluded.total_size').bind(data.id,device.owner,data.jobId,total,index,bytes.byteLength,bytes.toString('base64')).run();
 if(result.meta.changes!==1)return json({error:'Bloco pertence a outro arquivo.'},409);
 return json({id:data.id,part:index,size:bytes.byteLength});
 }catch(error){console.error('clip part upload failed',error instanceof Error?error.message:String(error));return json({error:'Falha temporária ao salvar bloco do MP4.'},503)}}

export async function readParts(request:Request,id:string,owner:string,size:number){
 const range=byteRange(request.headers.get('range'),size);if(!range)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
 const {start,partial}=range,end=partial?Math.min(range.end,start+PART_BYTES-1):range.end;
 let cursor=Math.floor(start/PART_BYTES),queue:Array<{part_index:number;size:number;data:string}>=[],cancelled=false;
 const last=Math.floor(end/PART_BYTES);
 const next=async()=>{
  if(!queue.length){
   // A full-file download uses at most 17 bounded queries for a 25 MB MP4.
   const rows=await db().prepare('SELECT part_index,size,data FROM generator_clip_parts WHERE clip_id=? AND owner=? AND part_index BETWEEN ? AND ? ORDER BY part_index').bind(id,owner,cursor,Math.min(last,cursor+(partial?0:7))).all<{part_index:number;size:number;data:string}>();queue=rows.results||[];
  }
  const row=queue.shift();if(!row||row.part_index!==cursor||row.size!==Math.min(PART_BYTES,size-cursor*PART_BYTES))throw Error('Bloco do vídeo indisponível.');
  const bytes=Buffer.from(row.data,'base64');if(bytes.byteLength!==row.size)throw Error('Bloco do vídeo incompleto.');
  const origin=cursor++*PART_BYTES;return bytes.subarray(Math.max(0,start-origin),Math.min(bytes.byteLength,end-origin+1));
 };
 let initial=request.method==='HEAD'?undefined:await next();
 const stream=request.method==='HEAD'?null:new ReadableStream<Uint8Array>({async pull(c){try{if(cancelled)return;const bytes=initial||await next();initial=undefined;if(cancelled)return;c.enqueue(bytes);if(cursor>last)c.close()}catch(e){if(!cancelled)c.error(e)}},cancel(){cancelled=true;initial=undefined;queue=[]}},{highWaterMark:0});
 return new Response(stream?fixedMediaBody(stream,end-start+1):null,{status:partial?206:200,headers:{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'private, no-store','Content-Length':String(end-start+1),'Content-Disposition':`${new URL(request.url).searchParams.get('download')==='1'?'attachment':'inline'}; filename="Jamal_${id}.mp4"`,...(partial?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})}});
}
