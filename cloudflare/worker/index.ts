import {env} from 'cloudflare:workers';
import {privateIdentity} from '@/app/chatgpt-auth';
import * as state from '@/app/api/state/route';
import * as live from '@/app/api/live/route';
import * as channels from '@/app/api/channels/route';
import * as generator from '@/app/api/generator/route';
import * as jobs from '@/app/api/generator/worker/route';
import * as media from '@/app/api/generator/file/route';
import {ingestChannels} from '@/lib/channel-writer';
import {metricoolRoute,collectMetrics} from './metricool';
import {kickRoute,collectKick} from './kick';
import {authRoute,json,userFor,sameOrigin,sha} from './auth';
async function handle(r:Request){const path=new URL(r.url).pathname;
 if(path.startsWith('/api/auth/'))return authRoute(r,path);
 if(path==='/api/channels/collect'&&r.method==='POST'){
  const bearer=r.headers.get('authorization')?.replace(/^Bearer /,'')||'';
  if(!env.JAMAL_METRICS_TOKEN||!/^[a-f0-9]{64}$/.test(bearer)||await sha(bearer)!==await sha(env.JAMAL_METRICS_TOKEN))return json({error:'Coletor não autorizado.'},401);
  return ingestChannels(r);
 }
 if(path==='/api/generator/worker'&&r.method==='POST')return jobs.POST(r);
 if(path==='/api/generator/file'&&r.method==='POST')return media.POST(r);
 const user=await userFor(r);
 if(path.startsWith('/api/')&&!user)return json({error:'Entre para acessar os dados privados.'},401);
 if(path.startsWith('/api/')&&!['GET','HEAD'].includes(r.method)&&!sameOrigin(r))return json({error:'Origem não autorizada.'},403);
 return privateIdentity.run(user,async()=>{
  if(path.startsWith('/api/kick/'))return kickRoute(r,path);
  if(path.startsWith('/api/metricool/'))return metricoolRoute(r,path);
  if(path==='/api/state'){if(r.method==='GET')return state.GET();if(r.method==='PUT')return state.PUT(r)}
  if(path==='/api/live'&&r.method==='GET')return live.GET(r);
  if(path==='/api/channels'&&r.method==='GET')return channels.GET();
  if(path==='/api/generator'){if(r.method==='GET')return generator.GET();if(r.method==='POST')return generator.POST(r)}
  if(path==='/api/generator/file'&&r.method==='DELETE')return media.DELETE(r);
  if(path==='/api/generator/file'&&['GET','HEAD'].includes(r.method))return media.GET(r);
  if(path.startsWith('/api/'))return json({error:'Rota não encontrada.'},404);
  return env.ASSETS.fetch(r);
 });
}
export default {scheduled(_event:ScheduledController,_bindings:Cloudflare.Env,ctx:ExecutionContext){ctx.waitUntil(Promise.all([collectMetrics(),collectKick()]))},async fetch(r:Request){try{
 const response=await handle(r);const result=new Response(response.body,response);result.headers.set('X-Content-Type-Options','nosniff');result.headers.set('Referrer-Policy','same-origin');result.headers.set('X-Frame-Options','DENY');return result;
}catch{return json({error:'Não foi possível concluir. Confira a configuração da hospedagem.'},503)}}};
