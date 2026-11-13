import {z} from 'zod';
import {db,json,body,worker,claimed,uuid} from '@/lib/generator';
export const dynamic='force-dynamic';
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('poll')}).strict(),
 z.object({action:z.literal('progress'),id:uuid,claim:uuid,progress:z.number().min(0).max(100).nullable(),message:z.string().max(450)}).strict(),
 z.object({action:z.literal('retry'),id:uuid,claim:uuid,message:z.string().max(450)}).strict(),
 z.object({action:z.literal('finish'),id:uuid,claim:uuid,ok:z.boolean(),message:z.string().max(450)}).strict(),
]);
export async function POST(request:Request){try{
 const device=await worker(request);if(!device)return json({error:'Executor não autorizado ou expirado.'},401);const parsed=schema.safeParse(await body(request));if(!parsed.success)return json({error:'Solicitação inválida.'},400);
 const data=parsed.data,database=db(),now=Date.now();await database.prepare('UPDATE generator_devices SET last_seen=? WHERE id=? AND revoked=0').bind(now,device.id).run();
 if(data.action==='poll'){
  await database.prepare("UPDATE generator_jobs SET status='failed',message='A tarefa foi interrompida cinco vezes. Confira o executor e tente novamente.',updated_at=? WHERE owner=? AND status='running' AND lease_until<? AND attempts>=5").bind(now,device.owner,now).run();
  const claim=crypto.randomUUID();const job=await database.prepare("UPDATE generator_jobs SET status='running',attempts=attempts+1,device_id=?,claim=?,lease_until=?,message='Executor na nuvem iniciou a tarefa.',updated_at=? WHERE id=(SELECT id FROM generator_jobs WHERE owner=? AND attempts<5 AND (status='queued' OR (status='running' AND lease_until<?)) ORDER BY created_at LIMIT 1) RETURNING id,url,options").bind(device.id,claim,now+300000,now,device.owner,now).first<{id:string;url:string;options:string}>();
  const storage=job?await database.prepare('SELECT COALESCE(SUM(size),0) AS used FROM generator_clips WHERE owner=?').bind(device.owner).first<{used:number}>():null;
  return json({job:job?{...job,options:JSON.parse(job.options),claim,remainingMediaBytes:Math.max(0,300*1024*1024-(storage?.used||0))}:null});
 }
 if(data.action==='progress'){
  if(!await claimed(device,data.id,data.claim))return json({error:'Tarefa cancelada, expirada ou assumida por outra sessão.'},409);
  const updated=await database.prepare("UPDATE generator_jobs SET progress=?,message=?,updated_at=?,lease_until=? WHERE id=? AND owner=? AND device_id=? AND claim=? AND status='running'").bind(data.progress,data.message,now,now+300000,data.id,device.owner,device.id,data.claim).run();
  return json({active:updated.meta.changes===1});
 }
 if(data.action==='retry'){
  const updated=await database.prepare("UPDATE generator_jobs SET status='queued',attempts=MAX(0,attempts-1),device_id=NULL,claim=NULL,lease_until=NULL,progress=NULL,message=?,updated_at=? WHERE id=? AND owner=? AND device_id=? AND claim=? AND status='running'").bind(data.message,now,data.id,device.owner,device.id,data.claim).run();
  return json({ok:updated.meta.changes===1});
 }
 const finalStatus=data.ok?'completed':'failed';
 const updated=await database.prepare("UPDATE generator_jobs SET status=?,progress=?,message=?,updated_at=?,lease_until=NULL WHERE id=? AND owner=? AND device_id=? AND claim=? AND status='running'").bind(finalStatus,data.ok?100:null,data.message,now,data.id,device.owner,device.id,data.claim).run();
 if(updated.meta.changes===1)return json({ok:true});
 const prior=await database.prepare('SELECT status FROM generator_jobs WHERE id=? AND owner=? AND device_id=? AND claim=?').bind(data.id,device.owner,device.id,data.claim).first<{status:string}>();
 if(prior?.status===finalStatus)return json({ok:true,alreadyFinished:true});
 return json({error:'Tarefa cancelada, expirada ou assumida por outra sessão.'},409);
 }catch{return json({error:'Falha temporária no processamento da fila.'},503)}}

