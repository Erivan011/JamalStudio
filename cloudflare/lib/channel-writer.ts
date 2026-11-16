import {env} from 'cloudflare:workers';
import {channelSnapshot,postKey} from '@/lib/channels';
import {stateSchema} from '@/lib/model';
import {seed} from '@/lib/seed';
import {summarizeChannels} from '@/lib/channel-insights';
import {uploadBytes} from '@/lib/media';
import {json} from '@/lib/generator';
export async function ingestChannels(request:Request){
 if(!env.DB)return json({error:'Armazenamento indisponível.'},503);
 try{const length=Number(request.headers.get('content-length'));if(!Number.isSafeInteger(length)||length<1||length>200000)return json({error:'Limite de envio excedido.'},413);const raw=new TextDecoder().decode(await uploadBytes(request.body,length,200000));const parsed=channelSnapshot.safeParse(JSON.parse(raw));if(!parsed.success)return json({error:'Métricas inválidas.'},400);const data=parsed.data;
 const stamp=Date.parse(data.checkedAt);if(stamp>Date.now()+120000||stamp<Date.now()-7*86400000)return json({error:'Data de consulta inválida.'},400);
 let row=await env.DB.prepare('SELECT owner FROM channel_owner WHERE id=1').first<{owner:string}>();
 if(!row){const owners=await env.DB.prepare('SELECT owner FROM dashboards LIMIT 2').all<{owner:string}>();if(owners.results.length!==1)return json({error:'Abra o painel autenticado uma vez para vincular a coleta.'},409);row=owners.results[0];await env.DB.prepare('INSERT INTO channel_owner(id,owner) VALUES(1,?) ON CONFLICT(id) DO NOTHING').bind(row.owner).run();}
 const owner=row.owner;
 await env.DB.prepare('INSERT INTO dashboards(owner,payload,revision,updated_at) VALUES(?,?,0,?) ON CONFLICT(owner) DO NOTHING').bind(owner,JSON.stringify(seed),new Date().toISOString()).run();
 await env.DB.prepare('INSERT INTO channel_snapshots(owner,network,payload,checked_at) VALUES(?,?,?,?) ON CONFLICT(owner,network) DO UPDATE SET payload=excluded.payload,checked_at=excluded.checked_at WHERE channel_snapshots.checked_at<excluded.checked_at').bind(owner,data.network,JSON.stringify(data),data.checkedAt).run();
 if(data.status==='available'){
  const summary=summarizeChannels([data]);
  const daily={network:data.network,day:data.checkedAt.slice(0,10),checkedAt:data.checkedAt,sourceAsOf:data.sourceAsOf,
   followers:data.followers,views:summary.views,
   measuredPosts:summary.measuredPosts,posts:summary.posts};
  await env.DB.batch([
   env.DB.prepare('INSERT INTO channel_last_good(owner,network,payload,checked_at) VALUES(?,?,?,?) ON CONFLICT(owner,network) DO UPDATE SET payload=excluded.payload,checked_at=excluded.checked_at WHERE channel_last_good.checked_at<excluded.checked_at').bind(owner,data.network,JSON.stringify(data),data.checkedAt),
   env.DB.prepare('INSERT INTO channel_daily(owner,network,day,payload,checked_at) VALUES(?,?,?,?,?) ON CONFLICT(owner,network,day) DO UPDATE SET payload=excluded.payload,checked_at=excluded.checked_at WHERE channel_daily.checked_at<excluded.checked_at').bind(owner,data.network,daily.day,JSON.stringify(daily),data.checkedAt),
  ]);
 }
 // Update matching publications only, preserving the user's plan and all fields
 // not actually returned by the source. Revision comparison protects concurrent edits.
 let merged=false;
 if(data.status==='available'&&data.posts.length)for(let attempt=0;attempt<3;attempt++){
  const current=await env.DB.prepare('SELECT payload,revision FROM dashboards WHERE owner=?').bind(owner).first<{payload:string;revision:number}>();if(!current)break;
  const state=stateSchema.safeParse(JSON.parse(current.payload));if(!state.success)break;
  let changed=false;const posts=new Map(data.posts.map(p=>[postKey(p.url),p]));
  const clips=state.data.clips.map(c=>{const p=posts.get(postKey(c.url));if(c.platform!==data.network||!p||Date.parse(c.metricsAt||'')>stamp)return c;const patch:Record<string,number>={};for(const key of ['views','likes','comments','shares'] as const)if(p[key]!==null)patch[key]=p[key];if(!Object.keys(patch).length)return c;changed=true;return {...c,...patch,metricsAt:data.checkedAt};});
  if(!changed)break;const result=await env.DB.prepare('UPDATE dashboards SET payload=?,revision=revision+1,updated_at=? WHERE owner=? AND revision=?').bind(JSON.stringify({...state.data,clips}),new Date().toISOString(),owner,current.revision).run();if(result.meta.changes===1){merged=true;break;}
 }
 return json({ok:true,network:data.network,merged,checkedAt:data.checkedAt});
 }catch{return json({error:'A coleta não foi confirmada.'},503);}
}

