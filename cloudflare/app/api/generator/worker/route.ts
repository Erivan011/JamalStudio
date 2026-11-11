import {z} from 'zod';
import {db,json,body,worker,claimed,uuid} from '@/lib/generator';
export const dynamic='force-dynamic';
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('poll')}).strict(),
 z.object({action:z.literal('progress'),id:uuid,claim:uuid,progress:z.number().min(0).max(100).nullable(),message:z.string().max(450)}).strict(),
 z.object({action:z.literal('finish'),id:uuid,claim:uuid,ok:z.boolean(),message:z.string().max(450)}).strict(),
]);
export async function POST(request:Request){try{
 const device=await worker(request);if(!device)return json({error:'Executor não autorizado ou expirado.'},401);const parsed=schema.safeParse(await body(request));if(!parsed.success)return json({error:'Solicitação inválida.'},400);
 const data=parsed.data,database=db(),now=Date.now();await database.prepare('UPDATE generator_devices SET last_seen=? WHERE id=? AND revoked=0').bind(now,device.id).run();
 if(data.action==='poll'){
  await database.prepare("UPDATE generator_jobs SET status='failed',message='A tarefa foi interrompida três vezes. Envie novamente após conferir o executor.',updated_at=? WHERE owner=? AND status='running' AND lease_until<? AND attempts>=3").bind(now,device.owner,now).run();
  const claim=crypto.randomUUID();const job=await database.prepare("UPDATE generator_jobs SET status='running',attempts=attempts+1,device_id=?,claim=?,lease_until=?,message='Executor na nuvem iniciou a tarefa.',updated_at=? WHERE id=(SELECT id FROM generator_jobs WHERE owner=? AND attempts<3 AND (status='queued' OR (status='running' AND lease_until<?)) ORDER BY created_at LIMIT 1) RETURNING id,url,options").bind(device.id,claim,now+120000,now,device.owner,now).first<{id:string;url:string;options:string}>();
  return json({job:job?{...job,options:JSON.parse(job.options),claim}:null});
 }
 if(!await claimed(device,data.id,data.claim))return json({error:'Tarefa cancelada, expirada ou assumida por outra sessão.'},409);
 if(data.action==='progress'){
  const updated=await database.prepare("UPDATE generator_jobs SET progress=?,message=?,updated_at=?,lease_until=? WHERE id=? AND owner=? AND device_id=? AND claim=? AND status='running'").bind(data.progress,data.message,now,now+120000,data.id,device.owner,device.id,data.claim).run();
  return json({active:updated.meta.changes===1});
 }
 await database.prepare("UPDATE generator_jobs SET status=?,progress=?,message=?,updated_at=?,lease_until=NULL WHERE id=? AND owner=? AND device_id=? AND claim=? AND status='running'").bind(data.ok?'completed':'failed',data.ok?100:null,data.message,now,data.id,device.owner,device.id,data.claim).run();return json({ok:true});
 }catch{return json({error:'Falha temporária no processamento da fila.'},503)}}
