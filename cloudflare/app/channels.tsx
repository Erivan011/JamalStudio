'use client';
import {useEffect,useRef,useState} from 'react';
import {Activity,ArrowUpRight,Clapperboard,RefreshCw,Users,Eye,TrendingUp,Settings2} from 'lucide-react';
import {ageLabel,ChannelSnapshot,channelSnapshot} from '@/lib/channels';
import {dailyObservation,DailyObservation,evidenceFor,summarizeChannels} from '@/lib/channel-insights';
const fmt=(v:number|null)=>v===null?'—':v.toLocaleString('pt-BR');
const dayMs=86400000;
const shortDate=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'UTC'});

function FollowerHistory({rows,network}:{rows:DailyObservation[];network:string}){
 const observations=rows.flatMap(row=>row.followers===null?[]:[{day:row.day,value:row.followers}]);
 if(!observations.length)return <div className="audience-spark"><div><TrendingUp size={18}/><span>Nenhum total de seguidores registrado neste período.</span></div></div>;
 const first=observations[0];
 const last=observations[observations.length-1];
 const min=Math.min(...observations.map(row=>row.value));
 const max=Math.max(...observations.map(row=>row.value));
 const start=Date.parse(first.day);
 const range=Date.parse(last.day)-start;
 const points=observations.map(row=>({...row,
  x:range?6+(Date.parse(row.day)-start)/range*228:120,
  y:max===min?28:46-(row.value-min)/(max-min)*36,
 }));
 const delta=last.value-first.value;
 return <figure className="audience-spark">
  <figcaption><strong>Histórico de seguidores</strong>{observations.length>1&&<span>{delta>0?'+':''}{fmt(delta)} entre coletas</span>}</figcaption>
  <svg viewBox="0 0 240 56" preserveAspectRatio="none" role="img" aria-label={`Seguidores no ${network}, ${observations.length} dias com registros`}>
   <path d="M6 10H234 M6 28H234 M6 46H234" stroke="currentColor" opacity=".17" fill="none"/>
   {points.map((point,index)=>{
    const prior=points[index-1];
    return <g key={point.day}>
     {prior&&Date.parse(point.day)-Date.parse(prior.day)===dayMs&&<line x1={prior.x} y1={prior.y} x2={point.x} y2={point.y} stroke="currentColor" strokeWidth="1.75" vectorEffect="non-scaling-stroke"/>}
     <circle cx={point.x} cy={point.y} r="2.4" fill="currentColor"><title>{shortDate.format(Date.parse(point.day))} · {fmt(point.value)} seguidores</title></circle>
    </g>;
   })}
  </svg>
  <div className="audience-history-axis"><time dateTime={first.day}>{shortDate.format(start)}</time><span>{observations.length} {observations.length===1?'dia registrado':'dias registrados'}</span>{range>0&&<time dateTime={last.day}>{shortDate.format(Date.parse(last.day))}</time>}</div>
 </figure>;
}
export default function Channels({preview,onCuts}:{preview:boolean;onCuts:()=>void}){
 const [snapshots,setSnapshots]=useState<ChannelSnapshot[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[now,setNow]=useState(Date.now()),[kickConnected,setKickConnected]=useState(false),[kickConfigured,setKickConfigured]=useState(false),[kickBusy,setKickBusy]=useState(false),[kickMessage,setKickMessage]=useState(''),[metricoolConnected,setMetricoolConnected]=useState(false),[metricoolBusy,setMetricoolBusy]=useState(false),[metricoolMessage,setMetricoolMessage]=useState('');const pending=useRef(false);
 const [days,setDays]=useState(30);
 const [lastGood,setLastGood]=useState<ChannelSnapshot[]>([]),[history,setHistory]=useState<DailyObservation[]>([]),[network,setNetwork]=useState('Todas');
 async function kickStatus(){try{const r=await fetch('/api/kick/status',{cache:'no-store'}),d=await r.json() as {connected?:boolean;configured?:boolean};if(r.ok){setKickConnected(Boolean(d.connected));setKickConfigured(Boolean(d.configured))}}catch{}}
 async function metricoolStatus(){try{const r=await fetch('/api/metricool/status',{cache:'no-store'}),d=await r.json() as {connected?:boolean};if(r.ok)setMetricoolConnected(Boolean(d.connected))}catch{}}
 async function metricoolSync(){setMetricoolBusy(true);setMetricoolMessage('');try{const r=await fetch('/api/metricool/sync',{method:'POST'}),d=await r.json() as {error?:string;message?:string;ok?:boolean};if(!r.ok||d.ok===false)throw Error(d.error||d.message||'A consulta da Metricool não foi confirmada.');setMetricoolMessage(d.message||'Consulta concluída.');await refresh()}catch(e){setMetricoolMessage((e as Error).message)}finally{setMetricoolBusy(false);await metricoolStatus()}}
 async function kickConnect(){setKickBusy(true);setKickMessage('');try{const r=await fetch('/api/kick/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),d=await r.json() as {url?:string;error?:string};if(!r.ok||!d.url)throw Error(d.error||'Não foi possível iniciar a autorização da Kick.');window.location.assign(d.url)}catch(e){setKickMessage((e as Error).message)}finally{setKickBusy(false)}}
 async function kickSync(){setKickBusy(true);setKickMessage('');try{const r=await fetch('/api/kick/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error||'A consulta Kick não foi confirmada.');setKickMessage('Consulta oficial concluída.');await refresh()}catch(e){setKickMessage((e as Error).message)}finally{setKickBusy(false)}}
 async function kickDisconnect(){if(!window.confirm('Remover a conexão da Kick deste painel?'))return;setKickBusy(true);try{const r=await fetch('/api/kick/disconnect',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error('A desconexão não foi confirmada.');setKickConnected(false);setKickMessage('Conexão removida do painel.')}catch(e){setKickMessage((e as Error).message)}finally{setKickBusy(false)}}
 useEffect(()=>{void kickStatus();void metricoolStatus();if(new URLSearchParams(window.location.search).has('kick')){const result=new URLSearchParams(window.location.search).get('kick');setKickMessage(result==='connected'?'Kick conectada. Atualize a coleta para conferir os dados.':'A autorização Kick não foi concluída. Confira o app e tente novamente.');window.history.replaceState({},'',window.location.pathname)}},[]);
 async function refresh(){if(preview||pending.current)return;pending.current=true;setBusy(true);try{const r=await fetch('/api/channels',{cache:'no-store'}),data=await r.json() as {error?:string;snapshots:unknown[];lastGood?:unknown[];history?:unknown[]};if(!r.ok)throw Error(data.error||'Não foi possível consultar os canais.');const parsed=channelSnapshot.array().safeParse(data.snapshots);if(!parsed.success)throw Error('A coleta recebida precisa de revisão.');setSnapshots(parsed.data);const good=channelSnapshot.array().safeParse(data.lastGood||[]),daily=dailyObservation.array().safeParse(data.history||[]);if(good.success)setLastGood(good.data);if(daily.success)setHistory(daily.data);setError('');}catch(e){setError((e as Error).message);}finally{pending.current=false;setBusy(false);setNow(Date.now());}}
 useEffect(()=>{void refresh();const timer=setInterval(()=>{setNow(Date.now());if(!document.hidden){void refresh();void metricoolStatus();void kickStatus()}},15000);const visible=()=>{if(!document.hidden){void refresh();void metricoolStatus()}};document.addEventListener('visibilitychange',visible);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible)}},[preview]);
 const networks=['Instagram','TikTok','Kick',...(['Twitch','YouTube'] as const).filter(n=>snapshots.some(s=>s.network===n))];
 const today=new Date(now).toISOString().slice(0,10);
 const cutoff=new Date(Date.parse(today)-(days-1)*dayMs).toISOString().slice(0,10);
 const displayed=networks.filter(n=>network==='Todas'||network===n);
 const records=displayed.map(n=>({network:n,...evidenceFor(n,snapshots,lastGood)}));
 const summary=summarizeChannels(records.flatMap(r=>r.evidence?[r.evidence]:[]));
 const historical=records.some(r=>r.historical),followerPartial=summary.followerSources<displayed.length;
 const dates=(value:string|null|undefined)=>value?new Date(value).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'não informada';
 return <section className="audience-hub" aria-label="Central dos canais">
  <header className="audience-header"><div><h2>Últimas coletas por rede</h2><p>Os totais abaixo vêm das publicações e dos canais devolvidos pelas fontes.</p></div><button className="secondary" disabled={preview||busy} onClick={()=>void refresh()}><RefreshCw size={15}/>{busy?'Conferindo…':'Atualizar painel'}</button></header>
  <div className="audience-controls"><div className="audience-tabs" role="group" aria-label="Rede das métricas">{['Todas',...networks].map(n=><button key={n} aria-pressed={network===n} onClick={()=>setNetwork(n)}>{n}</button>)}</div>
   <label>Histórico de seguidores (UTC) <select value={days} onChange={event=>setDays(Number(event.target.value))}><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option></select></label>
  </div>
  {error&&<p role="alert" className="generator-alert">{error} Os últimos registros recebidos continuam disponíveis.</p>}
  {historical&&<p className="audience-caution">Há dados históricos nesta seleção: a consulta mais recente não confirmou uma atualização. As datas abaixo identificam a última evidência válida.</p>}
  <div className="audience-summary"><article><Users size={18}/><small>Seguidores {followerPartial?'· total parcial':''}</small><b>{fmt(summary.followers)}</b><span>{summary.followerSources} de {displayed.length} canais com total informado</span></article><article><Eye size={18}/><small>Visualizações dos posts recebidos</small><b>{fmt(summary.views)}</b><span>{summary.measuredPosts} posts com visualizações informadas · não é o total de hoje</span></article><article><Activity size={18}/><small>Publicações na coleta</small><b>{summary.posts||records.some(r=>r.evidence)?summary.posts:'—'}</b><span>Posts devolvidos pela fonte, sem somar o catálogo novamente</span></article></div>
  <div className="audience-network-grid">{records.map(({network:n,attempt,evidence,historical:old})=>{
   const rows=history.filter(h=>h.network===n&&h.day>=cutoff&&h.day<=today&&h.followers!==null).sort((a,b)=>a.day.localeCompare(b.day));
   const stale=Boolean(evidence?.sourceAsOf&&now-Date.parse(evidence.sourceAsOf)>48*3600000);
   const recent=Boolean(attempt?.status==='available'&&now-Date.parse(attempt.checkedAt)<90*60000&&!stale);
   return <article className="audience-network" key={n}><header><span className={`audience-network-logo network-${n.toLowerCase()}`}>{n.slice(0,1)}</span><h3>{n}</h3><span className={`audience-health ${recent?'is-fresh':''}`}>{old?'Último dado válido':attempt?.status==='error'?'Falha na consulta':!evidence?'Sem dados confirmados':stale?'Fonte com atraso':recent?'Coleta recente':'Consulta anterior'}</span></header>
    <div className="audience-followers"><b>{fmt(evidence?.followers??null)}</b><span>{evidence?.followers==null?'seguidores indisponíveis':'seguidores informados'}</span></div>
    <div className="audience-change"><span>Ganhos <b>{fmt(evidence?.gained??null)}</b></span><span>Perdas <b>{fmt(evidence?.lost??null)}</b></span><small>No período consultado pela fonte</small></div>
    <FollowerHistory rows={rows} network={n}/>
    <footer><span>Data da fonte <b>{dates(evidence?.sourceAsOf)}</b></span><span>Última evidência <b>{evidence?ageLabel(evidence.checkedAt,now):'não confirmada'}</b></span></footer>
    <details className="studio-channel-details"><summary>Origem e diagnóstico</summary><p>{attempt?.message||'Aguardando uma coleta confirmada.'}</p>{old&&<p>A última tentativa falhou ou não trouxe dados utilizáveis. Os números exibidos pertencem à coleta válida anterior.</p>}<p>Fonte: {evidence?.source||attempt?.source||'não confirmada'}. Consulta: {attempt?new Date(attempt.checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'não confirmada'}.</p><p>Ganhos e perdas não são calculados pelo gráfico. “—” indica informação ausente.</p>{rows.length>0&&<div className="audience-history-records"><b>Seguidores registrados por dia de coleta</b>{rows.slice().reverse().map(row=><span key={row.day}><time dateTime={row.day}>{dates(row.day+'T12:00:00Z')}</time><strong>{fmt(row.followers)}</strong></span>)}</div>}</details>
   </article>;
  })}</div>
  <section className="audience-ranking"><header><div><h3>Publicações com mais visualizações</h3></div><span>Dentro dos posts devolvidos pela fonte</span></header>{summary.ranking.length?summary.ranking.map((post,i)=><a href={post.url} key={post.network+post.url} target="_blank" rel="noreferrer"><span className="audience-rank">{String(i+1).padStart(2,'0')}</span><span><b>{post.title||'Publicação sem título'}</b><small>{post.network}</small></span><strong>{fmt(post.views)}<small>visualizações</small></strong><ArrowUpRight size={16}/></a>):<div className="audience-ranking-empty"><Eye size={22}/><p>Sem publicações com visualizações confirmadas nesta seleção.</p></div>}</section>
  <details className="audience-connections"><summary><Settings2 size={16}/> Conexões, atualização e diagnóstico</summary><div><div className="audience-connection-row"><span><b>Instagram & TikTok</b><small>{metricoolConnected?'Conexão autorizada. A data dos dados depende da Metricool.':'A conexão ainda não foi confirmada.'}</small></span><button className="secondary" disabled={preview||!metricoolConnected||metricoolBusy} onClick={()=>void metricoolSync()}><RefreshCw size={14}/>{metricoolBusy?'Consultando…':'Consultar Metricool'}</button></div>{metricoolMessage&&<p role="status">{metricoolMessage}</p>}<div className="audience-connection-row"><span><b>Kick · jama1bieber</b><small>{kickConnected?'Conectada. Esta API não informa o total de seguidores.':kickConfigured?'Conecte para consultar as informações oficiais disponíveis.':'Configuração da API oficial pendente.'}</small></span>{kickConnected?<><button className="secondary" disabled={kickBusy} onClick={()=>void kickSync()}>Atualizar Kick</button><button className="secondary" disabled={kickBusy} onClick={()=>void kickDisconnect()}>Desconectar</button></>:<button className="secondary" disabled={preview||kickBusy||!kickConfigured} onClick={()=>void kickConnect()}>Conectar Kick</button>}</div>{kickMessage&&<p role="status">{kickMessage}</p>}<p>Atualizar o painel relê o banco. Consultar a fonte solicita dados novos, mas não antecipa a atualização da rede.</p><button className="secondary" onClick={onCuts}><Clapperboard size={14}/> Abrir estúdio de cortes</button></div></details>
 </section>;
}
