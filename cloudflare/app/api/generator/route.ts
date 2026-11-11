import {env} from 'cloudflare:workers';
import {z} from 'zod';
import * as media from './file/route';
import {getChatGPTUser} from '../../chatgpt-auth';
import {db,json,body,sameOrigin,hash,uuid,vod,jobOptions} from '@/lib/generator';
export const dynamic='force-dynamic';
export async function GET(){const user=await getChatGPTUser();if(!user)return json({error:'Entre na sua conta.'},401);try{
 const database=db();const [devices,jobs,clips]=await Promise.all([
 database.prepare('SELECT id,name,last_seen,expires_at FROM generator_devices WHERE owner=? AND revoked=0 ORDER BY created_at DESC LIMIT 5').bind(user.userId).all(),
 database.prepare('SELECT id,url,status,progress,message,options,created_at,updated_at FROM generator_jobs WHERE owner=? ORDER BY created_at DESC LIMIT 20').bind(user.userId).all(),
 database.prepare('SELECT id,job_id,title,start,end,duration,size,created_at FROM generator_clips WHERE owner=? ORDER BY created_at DESC LIMIT 100').bind(user.userId).all()]);
 return json({devices:devices.results,jobs:jobs.results,clips:clips.results,cloudReady:env.JAMAL_CLOUD_DEPLOYED==='1',now:Date.now()});
 }catch{return json({error:'Não foi possível carregar o gerador.'},503)}}
const action=z.discriminatedUnion('action',[
 z.object({action:z.literal('queue'),id:uuid,url:vod,options:jobOptions}).strict(),
 z.object({action:z.literal('cancel'),id:uuid}).strict(),
 z.object({action:z.literal('delete'),id:uuid}).strict(),
]);
export async function POST(request:Request){const user=await getChatGPTUser();if(!user)return json({error:'Entre na sua conta.'},401);if(!sameOrigin(request))return json({error:'Origem não autorizada.'},403);try{
 const parsed=action.safeParse(await body(request));if(!parsed.success)return json({error:parsed.error.issues[0]?.message||'Revise os campos.'},400);const data=parsed.data,database=db(),now=Date.now();
 if(data.action==='queue'){
  if(env.JAMAL_CLOUD_DEPLOYED!=='1'||!env.JAMAL_CLOUD_TOKEN)return json({error:'O executor de vídeo na nuvem ainda precisa ser implantado. O painel já está online.'},503);
  const tokenHash=await hash(env.JAMAL_CLOUD_TOKEN);
  await database.prepare('INSERT INTO generator_devices (id,owner,name,token_hash,created_at,expires_at,revoked) VALUES (?,?,?,?,?,?,0) ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,revoked=0 WHERE generator_devices.owner=excluded.owner').bind('cloud-worker',user.userId,'Motor na nuvem',tokenHash,now,now+365*86400000).run();

  const existing=await database.prepare('SELECT id FROM generator_jobs WHERE owner=? AND id=?').bind(user.userId,data.id).first();if(existing)return json({id:data.id});
  const result=await database.prepare("INSERT INTO generator_jobs (id,owner,url,status,message,options,created_at,updated_at) SELECT ?,?,?,'queued','Aguardando o executor na nuvem.',?,?,? WHERE (SELECT COUNT(*) FROM generator_jobs WHERE owner=? AND status IN ('queued','running'))<3").bind(data.id,user.userId,data.url,JSON.stringify(data.options),now,now,user.userId).run();
  if(result.meta.changes!==1)return json({error:'Há três tarefas ativas. Aguarde ou cancele uma delas.'},409);return json({id:data.id});
 }
 if(data.action==='delete'){const req=new Request(new URL('/api/generator/file?id='+encodeURIComponent(data.id),request.url),{method:'DELETE',headers:{origin:new URL(request.url).origin,cookie:request.headers.get('cookie')||''}});return media.DELETE(req)}
 if(data.action==='cancel'){await database.prepare("UPDATE generator_jobs SET status='cancelled',message='Cancelado pelo usuário.',updated_at=? WHERE owner=? AND id=? AND status IN ('queued','running')").bind(now,user.userId,data.id).run();return json({ok:true});}
 return json({error:'Operação inválida.'},400);
 }catch{return json({error:'Não foi possível concluir a operação. Nenhuma confirmação de sucesso foi enviada.'},500)}}
