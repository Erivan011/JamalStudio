import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { stateSchema } from '@/lib/model';
import { seed } from '@/lib/seed';
export const dynamic='force-dynamic';
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 const user=await getChatGPTUser(); if(!user)return response({error:'Entre na sua conta para acessar seus dados.'},401);
 if(!env.DB)return response({error:'Armazenamento temporariamente indisponível.'},503);
 try{const row=await env.DB.prepare('SELECT payload, revision, updated_at FROM dashboards WHERE owner = ?').bind(user.userId).first<{payload:string;revision:number;updated_at:string}>();
 return response(row?{state:JSON.parse(row.payload),revision:row.revision,updatedAt:row.updated_at}:{state:seed,revision:0,updatedAt:null});
 }catch{return response({error:'Não foi possível carregar os dados salvos. Tente novamente.'},503);}
}
export async function PUT(request:Request){
 const user=await getChatGPTUser();if(!user)return response({error:'Entre na sua conta para salvar seus dados.'},401);
 if(request.headers.get('origin')!==new URL(request.url).origin)return response({error:'Origem não autorizada.'},403);
 if(Number(request.headers.get('content-length')||0)>1_000_000)return response({error:'Arquivo muito grande.'},413);
 if(!env.DB)return response({error:'Armazenamento temporariamente indisponível.'},503);
 try{const text=await request.text();if(text.length>1_000_000)return response({error:'Arquivo muito grande.'},413);
 const body=JSON.parse(text);const parsed=stateSchema.safeParse(body.state);if(!parsed.success || !Number.isInteger(body.revision)||body.revision<0)return response({error:parsed.success?'Versão inválida.':parsed.error.issues[0]?.message||'Dados inválidos.'},400);
 const payload=JSON.stringify(parsed.data), now=new Date().toISOString();
 const result=body.revision===0?
 await env.DB.prepare('INSERT INTO dashboards (owner,payload,revision,updated_at) VALUES (?,?,1,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload, revision=1, updated_at=excluded.updated_at WHERE dashboards.revision=0').bind(user.userId,payload,now).run():
 await env.DB.prepare('UPDATE dashboards SET payload=?, revision=revision+1, updated_at=? WHERE owner=? AND revision=?').bind(payload,now,user.userId,body.revision).run();
 if(result.meta.changes!==1)return response({error:'Outra sessão alterou o painel. Recarregue os dados antes de salvar.'},409);
 return response({revision:body.revision+1,updatedAt:now});
 }catch{return response({error:'Não foi possível salvar. Seus dados na tela foram mantidos.'},500);}
}
