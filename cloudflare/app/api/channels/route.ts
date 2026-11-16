import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {ingestChannels} from '@/lib/channel-writer';
import {hash,json} from '@/lib/generator';
export const dynamic='force-dynamic';
export async function GET(){const user=await getChatGPTUser();if(!user)return json({error:'Entre para ver os canais.'},401);if(!env.DB)return json({error:'Armazenamento indisponível.'},503);try{
 await env.DB.prepare('INSERT INTO channel_owner (id,owner) VALUES (1,?) ON CONFLICT(id) DO NOTHING').bind(user.userId).run();
 const rows=await env.DB.prepare('SELECT payload FROM channel_snapshots WHERE owner=? ORDER BY network').bind(user.userId).all<{payload:string}>();
 const [good,history]=await Promise.all([
  env.DB.prepare('SELECT payload FROM channel_last_good WHERE owner=? ORDER BY network').bind(user.userId).all<{payload:string}>(),
  env.DB.prepare('SELECT payload FROM channel_daily WHERE owner=? ORDER BY day DESC,network LIMIT 450').bind(user.userId).all<{payload:string}>(),
 ]);
 return json({snapshots:rows.results.map(r=>JSON.parse(r.payload)),lastGood:good.results.map(r=>JSON.parse(r.payload)),history:history.results.map(r=>JSON.parse(r.payload)),now:Date.now(),collection:'metricool_oauth',intervalSeconds:300});
}catch{return json({error:'Não foi possível conferir os canais. Os registros anteriores foram mantidos.'},503);}}
export async function POST(request:Request){
 const token=request.headers.get('x-jamal-device')||'';
 if(!env.JAMAL_CLOUD_TOKEN||!/^[a-f0-9]{64}$/.test(token)||await hash(token)!==await hash(env.JAMAL_CLOUD_TOKEN))return json({error:'Coletor não autorizado.'},401);
 return ingestChannels(request);
}

