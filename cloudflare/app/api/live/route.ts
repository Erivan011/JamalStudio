import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {seed} from '@/lib/seed';
import {liveStateStream} from '@/lib/live-stream';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const user=await getChatGPTUser();
 if(!user)return Response.json({error:'Entre na sua conta para acessar seus dados.'},{status:401,headers:{'Cache-Control':'private, no-store'}});
 const db=env.DB;if(!db)return Response.json({error:'Armazenamento indisponível.'},{status:503,headers:{'Cache-Control':'private, no-store'}});
 const stream=liveStateStream(async()=>{
  const row=await db.prepare('SELECT payload, revision, updated_at FROM dashboards WHERE owner = ?').bind(user.userId).first<{payload:string;revision:number;updated_at:string}>();
  return row?{state:JSON.parse(row.payload),revision:row.revision,updatedAt:row.updated_at}:{state:seed,revision:0,updatedAt:null};
 },request.signal);
 return new Response(stream,{headers:{'Content-Type':'text/event-stream;charset=utf-8','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no'}});
}
