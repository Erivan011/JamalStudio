import {env} from 'cloudflare:workers';
import {Buffer} from 'node:buffer';
import {uploadParts,readParts,PART_BYTES} from '@/lib/clip-parts';
import {byteRange,fixedMediaBody} from '@/lib/media';
import {z} from 'zod';
import {getChatGPTUser} from '../../../chatgpt-auth';
import {db,json,worker,claimed,uuid} from '@/lib/generator';
export const dynamic='force-dynamic';
const MAX=25*1024*1024,CHUNK=1_000_000,CLIP_BUDGET=300*1024*1024;
const metadata=z.object({id:uuid,jobId:uuid,claim:uuid,title:z.string().min(1).max(180),caption:z.string().max(500).optional().default(''),start:z.number().min(0).max(86400),end:z.number().min(0).max(86400),duration:z.number().min(0.1).max(120)}).strict().refine(x=>x.end>x.start);
const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'private, no-store'};
async function storeChunks(request:Request,id:string,owner:string,length:number){
 const reader=request.body?.getReader();if(!reader)throw Error('Arquivo vazio.');
 let received=0,index=0,used=0,firstCount=0,chunkCount=0,totalChunks=Math.ceil(length/CHUNK),pending=new Uint8Array(CHUNK),first=new Uint8Array(8),batch:Array<ReturnType<ReturnType<typeof db>['prepare']>>=[];
 const flushBatch=async()=>{if(batch.length){await db().batch(batch);batch=[]}};
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;if(!value)continue;
   if(received+value.byteLength>length)throw Error('Arquivo maior que o tamanho informado.');
   if(firstCount<8){const n=Math.min(8-firstCount,value.byteLength);first.set(value.subarray(0,n),firstCount);firstCount+=n;if(firstCount===8&&String.fromCharCode(...first.subarray(4,8))!=='ftyp')throw Error('Envie um MP4 válido.');}
   received+=value.byteLength;
   chunkCount++;if(chunkCount>10000)return json({error:'Muitos chunks - attaque possível.'},413);
   for(let offset=0;offset<value.byteLength;){
    const n=Math.min(CHUNK-used,value.byteLength-offset);pending.set(value.subarray(offset,offset+n),used);used+=n;offset+=n;
    if(used===CHUNK){batch.push(db().prepare('INSERT INTO generator_clip_chunks (clip_id,owner,chunk_index,data) VALUES (?,?,?,?)').bind(id,owner,index++,pending));pending=new Uint8Array(CHUNK);used=0;if(batch.length>=4)await flushBatch();}
   }
  }
  if(received!==length)throw Error('Arquivo incompleto.');
  if(chunkCount>10000)return json({error:'Muitos chunks - attaque possível.'},413);
  if(firstCount<8||String.fromCharCode(...first.subarray(4,8))!=='ftyp')throw Error('Envie um MP4 válido.');
  if(used)batch.push(db().prepare('INSERT INTO generator_clip_chunks (clip_id,owner,chunk_index,data) VALUES (?,?,?,?)').bind(id,owner,index++,pending.slice(0,used)));
  await flushBatch();
 }catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
}
export async function POST(request:Request){let stage='authorize';try{
 if(request.headers.get('x-jamal-upload')==='parts-v1')return uploadParts(request);
 const device=await worker(request);if(!device)return json({error:'Conector não autorizado.'},401);
 const length=Number(request.headers.get('content-length')||0);if(!Number.isInteger(length)||length<100||length>MAX)return json({error:'Cada MP4 deve ter no máximo 25 MB.'},413);
 stage='metadata';const header=request.headers.get('x-jamal-file')||'';if(header.length>3000)return json({error:'Metadados inválidos.'},400);
 const parsed=metadata.safeParse(JSON.parse(decodeURIComponent(header)));if(!parsed.success)return json({error:'Metadados inválidos.'},400);const data=parsed.data;
 if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
 const existing=await db().prepare('SELECT id,owner,job_id,size,r2_key FROM generator_clips WHERE id=?').bind(data.id).first<{id:string;owner:string;job_id:string;size:number;r2_key:string}>();
 if(existing&&(existing.owner!==device.owner||existing.job_id!==data.jobId))return json({error:'O ID do vídeo já está em uso.'},409);
 const count=await db().prepare('SELECT COUNT(*) AS n FROM generator_clips WHERE job_id=? AND owner=?').bind(data.jobId,device.owner).first<{n:number}>();if(!existing&&(count?.n||0)>=30)return json({error:'Limite de 30 arquivos por tarefa.'},409);
 if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
 const expected=Math.ceil(length/CHUNK);
 if(existing&&existing.size===length){
  if(!existing.r2_key.startsWith('d1:')){await request.body?.cancel().catch(()=>{});return json({id:data.id,storage:'R2',size:length,alreadyStored:true});}
  const saved=await db().prepare('SELECT COUNT(*) AS n FROM generator_clip_chunks WHERE clip_id=? AND owner=?').bind(data.id,device.owner).first<{n:number}>();
  if((saved?.n||0)===expected){await request.body?.cancel().catch(()=>{});return json({id:data.id,storage:'D1',size:length,alreadyStored:true});}
 }
 stage='budget-check';const used=await db().prepare('SELECT COALESCE(SUM(size),0) AS total FROM generator_clips WHERE owner=? AND id<>?').bind(device.owner,data.id).first<{total:number}>();
 if((used?.total||0)+length>CLIP_BUDGET)return json({error:'Limite gratuito de 300 MB para vídeos atingido. Exclua clipes antigos no painel e tente novamente.'},507);
 if(existing)await db().batch([db().prepare('DELETE FROM generator_clip_chunks WHERE clip_id=? AND owner=?').bind(data.id,device.owner),db().prepare('DELETE FROM generator_clips WHERE id=? AND owner=?').bind(data.id,device.owner)]);
 else await db().prepare('DELETE FROM generator_clip_chunks WHERE clip_id=? AND owner=?').bind(data.id,device.owner).run();
 if(env.BUCKET){
  stage='streaming-r2';
  const bytes=new Uint8Array(await request.arrayBuffer());
  if(bytes.byteLength!==length)throw Error('Arquivo incompleto.');
  if(bytes.byteLength<8||String.fromCharCode(...bytes.subarray(4,8))!=='ftyp')throw Error('Envie um MP4 válido.');
  // Validação mais robusta: verificar se ha 'moov' ou 'mdat' no arquivo
  const hasMoov=/moov/.test(String.fromCharCode(...bytes));
  const hasMdat=/mdat/.test(String.fromCharCode(...bytes));
  if(!hasMoov&&!hasMdat)throw Error('MP4 corrompido ou inválido.');
  const r2Key=`clips/${device.owner}/${data.id}.mp4`;
  await env.BUCKET.put(r2Key,bytes,{httpMetadata:{contentType:'video/mp4'}});
  if(!await claimed(device,data.jobId,data.claim)){await env.BUCKET.delete(r2Key).catch(()=>{});return json({error:'Tarefa não está ativa.'},409);}
  stage='commit-metadata';await db().prepare('INSERT INTO generator_clips (id,owner,job_id,title,caption,start,end,duration,size,r2_key,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,caption=excluded.caption,start=excluded.start,end=excluded.end,duration=excluded.duration,size=excluded.size,r2_key=excluded.r2_key,created_at=excluded.created_at WHERE generator_clips.owner=excluded.owner AND generator_clips.job_id=excluded.job_id').bind(data.id,device.owner,data.jobId,data.title,data.caption,data.start,data.end,data.duration,length,r2Key,Date.now()).run();
  return json({id:data.id,storage:'R2',size:length,remaining:CLIP_BUDGET-(used?.total||0)-length});
 }
 stage='streaming-chunks';await storeChunks(request,data.id,device.owner,length);
 if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
 stage='commit-metadata';await db().prepare('INSERT INTO generator_clips (id,owner,job_id,title,start,end,duration,size,r2_key,created_at) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,start=excluded.start,end=excluded.end,duration=excluded.duration,size=excluded.size,r2_key=excluded.r2_key,created_at=excluded.created_at WHERE generator_clips.owner=excluded.owner AND generator_clips.job_id=excluded.job_id').bind(data.id,device.owner,data.jobId,data.title,data.caption,data.start,data.end,data.duration,length,'d1:'+data.id,Date.now()).run();
 return json({id:data.id,storage:'D1',size:length,remaining:CLIP_BUDGET-(used?.total||0)-length});
 }catch(error){const errorId=crypto.randomUUID();console.error('generator clip upload failed',errorId,error instanceof Error?error.message:String(error));return json({error:'Falha temporária ao salvar o MP4.',errorId,stage},503)}}
export async function GET(request:Request){const user=await getChatGPTUser();if(!user)return json({error:'Entre na sua conta.'},401);try{
 const url=new URL(request.url),id=uuid.safeParse(url.searchParams.get('id'));if(!id.success)return json({error:'Arquivo inválido.'},400);
 const row=await db().prepare('SELECT r2_key,size FROM generator_clips WHERE id=? AND owner=?').bind(id.data,user.userId).first<{r2_key:string;size:number}>();if(!row)return json({error:'Arquivo não encontrado.'},404);
 if(row.r2_key.startsWith('d1parts:'))return readParts(request,id.data,user.userId,row.size);
 const selected=byteRange(request.headers.get('range'),row.size);if(!selected)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${row.size}`,'Cache-Control':'private, no-store'}});
 // A media client may ask for bytes=0- (the entire file). Bound each Range
 // response so concurrent players cannot exhaust the free Worker's CPU.
 if(selected.partial)selected.end=Math.min(selected.end,selected.start+PART_BYTES-1);
 const {start,end,partial}=selected;
 if(!row.r2_key.startsWith('d1:')){
  if(!env.BUCKET)return json({error:'Arquivo legado indisponível.'},404);
  const object=await env.BUCKET.get(row.r2_key,{range:{offset:start,length:end-start+1}});if(!object)return json({error:'Arquivo indisponível.'},404);
  return new Response(request.method==='HEAD'?null:object.body,{status:partial?206:200,headers:{...headers,'Content-Length':String(end-start+1),'Content-Disposition':`${url.searchParams.get('download')==='1'?'attachment':'inline'}; filename="Jamal_${id.data}.mp4"`,...(partial?{'Content-Range':`bytes ${start}-${end}/${row.size}`}:{})}});
 }
 let payload:ReadableStream<Uint8Array>|undefined;
 if(request.method!=='HEAD'){
  const first=Math.floor(start/CHUNK),last=Math.floor(end/CHUNK);
  // Only read tiny length metadata in bulk. Fetching all BLOBs with .all()
  // serializes the entire MP4 inside D1/Workers before playback can begin.
  const result=await db().prepare('SELECT chunk_index,length(data) AS size FROM generator_clip_chunks WHERE clip_id=? AND owner=? AND chunk_index BETWEEN ? AND ? ORDER BY chunk_index').bind(id.data,user.userId,first,last).all<{chunk_index:number;size:number}>();
  const parts=result.results||[];
  if(parts.length!==last-first+1||parts.some((part,i)=>part.chunk_index!==first+i||part.size!==Math.min(CHUNK,row.size-part.chunk_index*CHUNK)))return json({error:'Arquivo incompleto na base.'},503);
  let next=first,cancelled=false;
  const readPart=async(index:number)=>{
   const origin=index*CHUNK,from=Math.max(start,origin),to=Math.min(end+1,origin+CHUNK),length=to-from;
   // SQLite substr(BLOB) uses a 1-based offset. A small Range request only
   // retrieves its requested bytes, not a whole megabyte of unrelated data.
   const part=await db().prepare('SELECT hex(substr(data,?,?)) AS data FROM generator_clip_chunks WHERE clip_id=? AND owner=? AND chunk_index=?').bind(from-origin+1,length,id.data,user.userId,index).first<{data:string}>();
   if(!part||part.data==null)throw Error('Bloco do vídeo indisponível.');
   const bytes=Buffer.from(part.data,'hex');
   if(bytes.byteLength!==length)throw Error('Bloco do vídeo incompleto.');
   return bytes;
  };
  // Validate/read the first block before sending successful response headers.
  let initial:Uint8Array|undefined=await readPart(next++);
  payload=new ReadableStream<Uint8Array>({
   async pull(controller){
    try{
     const bytes=initial;initial=undefined;
     if(bytes){controller.enqueue(bytes);if(next>last)controller.close();return;}
     if(cancelled)return;
     if(next>last){controller.close();return;}
     const chunk=await readPart(next++);
     if(cancelled)return;
     controller.enqueue(chunk);if(next>last)controller.close();
    }catch(error){console.error('generator clip stream failed',id.data,error instanceof Error?error.message:String(error));if(!cancelled)controller.error(error);}
   },
   cancel(){cancelled=true;initial=undefined;}
  },{highWaterMark:0});
 }
 return new Response(payload?fixedMediaBody(payload,end-start+1):null,{status:partial?206:200,headers:{...headers,'Content-Length':String(end-start+1),'Content-Disposition':`${url.searchParams.get('download')==='1'?'attachment':'inline'}; filename="Jamal_${id.data}.mp4"`,...(partial?{'Content-Range':`bytes ${start}-${end}/${row.size}`}:{})}});
 }catch(error){const errorId=crypto.randomUUID();console.error('generator clip read failed',errorId,error instanceof Error?error.message:String(error));return json({error:'Não foi possível abrir o vídeo.',errorId},503)}}
export async function DELETE(request:Request){const user=await getChatGPTUser();if(!user)return json({error:'Entre na sua conta.'},401);try{
 const url=new URL(request.url),id=uuid.safeParse(url.searchParams.get('id'));if(!id.success)return json({error:'Arquivo inválido.'},400);
 const row=await db().prepare('SELECT r2_key FROM generator_clips WHERE id=? AND owner=?').bind(id.data,user.userId).first<{r2_key:string}>();if(!row)return json({error:'Arquivo não encontrado.'},404);
 if(!row.r2_key.startsWith('d1:')&&!row.r2_key.startsWith('d1parts:'))try{await env.BUCKET?.delete(row.r2_key)}catch{}
 await db().batch([db().prepare('DELETE FROM generator_clip_parts WHERE clip_id=? AND owner=?').bind(id.data,user.userId),db().prepare('DELETE FROM generator_clip_chunks WHERE clip_id=? AND owner=?').bind(id.data,user.userId),db().prepare('DELETE FROM generator_clips WHERE id=? AND owner=?').bind(id.data,user.userId)]);
 return json({ok:true});
 }catch{return json({error:'Não foi possível excluir o vídeo.'},503)}}
export const HEAD=GET;


