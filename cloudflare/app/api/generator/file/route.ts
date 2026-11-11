import {env} from 'cloudflare:workers';
import {byteRange,uploadBytes} from '@/lib/media';
import {z} from 'zod';
import {getChatGPTUser} from '../../../chatgpt-auth';
import {db,json,worker,claimed,uuid} from '@/lib/generator';
export const dynamic='force-dynamic';
const MAX=25*1024*1024;
const metadata=z.object({id:uuid,jobId:uuid,claim:uuid,title:z.string().min(1).max(180),start:z.number().min(0).max(86400),end:z.number().min(0).max(86400),duration:z.number().min(0.1).max(120)}).strict().refine(x=>x.end>x.start);
export async function POST(request:Request){try{
 const device=await worker(request);if(!device)return json({error:'Conector não autorizado.'},401);if(!env.BUCKET)return json({error:'Armazenamento de vídeos indisponível.'},503);
 const length=Number(request.headers.get('content-length')||0);if(!Number.isInteger(length)||length<100||length>MAX)return json({error:'Cada MP4 deve ter no máximo 25 MB.'},413);
 const header=request.headers.get('x-jamal-file')||'';if(header.length>3000)return json({error:'Metadados inválidos.'},400);
 const parsed=metadata.safeParse(JSON.parse(decodeURIComponent(header)));if(!parsed.success)return json({error:'Metadados inválidos.'},400);const data=parsed.data;
 if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
 const existing=await db().prepare('SELECT id FROM generator_clips WHERE id=? AND owner=? AND job_id=?').bind(data.id,device.owner,data.jobId).first();
 const count=await db().prepare('SELECT COUNT(*) AS n FROM generator_clips WHERE job_id=? AND owner=?').bind(data.jobId,device.owner).first<{n:number}>();if(!existing&&(count?.n||0)>=30)return json({error:'Limite de 30 arquivos por tarefa.'},409);
 const bytes=await uploadBytes(request.body,length,MAX);if(bytes.byteLength!==length||bytes.byteLength>MAX)return json({error:'Tamanho do arquivo inválido.'},413);
 if(String.fromCharCode(...new Uint8Array(bytes).slice(4,8))!=='ftyp')return json({error:'Envie um MP4 válido.'},400);
 if(!await claimed(device,data.jobId,data.claim))return json({error:'Tarefa não está ativa.'},409);
 const key=`generator/${device.owner}/${data.jobId}/${data.id}.mp4`;
 await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:'video/mp4'}});
 await db().prepare('INSERT INTO generator_clips (id,owner,job_id,title,start,end,duration,size,r2_key,created_at) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET size=excluded.size,duration=excluded.duration WHERE generator_clips.owner=excluded.owner AND generator_clips.job_id=excluded.job_id').bind(data.id,device.owner,data.jobId,data.title,data.start,data.end,data.duration,bytes.byteLength,key,Date.now()).run();
 return json({id:data.id});
 }catch{return json({error:'Não foi possível receber o vídeo.'},503)}}
export async function GET(request:Request){const user=await getChatGPTUser();if(!user)return json({error:'Entre na sua conta.'},401);try{
 const url=new URL(request.url),id=uuid.safeParse(url.searchParams.get('id'));if(!id.success)return json({error:'Arquivo inválido.'},400);
 const row=await db().prepare('SELECT r2_key,size FROM generator_clips WHERE id=? AND owner=?').bind(id.data,user.userId).first<{r2_key:string;size:number}>();if(!row||!env.BUCKET)return json({error:'Arquivo não encontrado.'},404);
 const selected=byteRange(request.headers.get('range'),row.size);if(!selected)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${row.size}`,'Cache-Control':'private, no-store'}});
 const {start,end,partial}=selected;
 const object=await env.BUCKET.get(row.r2_key,{range:{offset:start,length:end-start+1}});if(!object)return json({error:'Arquivo indisponível.'},404);
 return new Response(request.method==='HEAD'?null:object.body,{status:partial?206:200,headers:{'Content-Type':'video/mp4','Content-Length':String(end-start+1),'Accept-Ranges':'bytes','Cache-Control':'private, no-store','Content-Disposition':`${url.searchParams.get('download')==='1'?'attachment':'inline'}; filename="Jamal_${id.data}.mp4"`,...(partial?{'Content-Range':`bytes ${start}-${end}/${row.size}`}:{})}});
 }catch{return json({error:'Não foi possível abrir o vídeo.'},503)}}
export const HEAD=GET;
