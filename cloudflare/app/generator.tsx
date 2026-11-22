'use client';
import {useEffect,useState} from 'react';
import {RefreshCw,Monitor,Scissors,Play,Check,X,Trash2,Film,Download,Search,ArrowUpRight} from 'lucide-react';
import type {Clip} from '@/lib/model';
import {downloadClip} from '@/lib/download-clip';
import ClipReview from './clip-review';
type Asset={id:string;job_id:string;title:string;caption:string;start:number;end:number;duration:number;size:number;created_at:number};
type Job={id:string;url:string;status:string;progress:number|null;message:string;created_at:number};
type Device={id:string;name:string;last_seen:number|null;expires_at:number};
type Data={jobs:Job[];clips:Asset[];devices:Device[];paired:boolean;cloudReady:boolean;now:number};
const labels:Record<string,string>={queued:'Na fila',running:'Processando',completed:'Concluído',failed:'Falhou',cancelled:'Cancelado'};
const mb=(size:number)=>(size/1048576).toFixed(1);
const PRESET_VODS=[
 {label:'Gravação · 55min16s',url:'https://kick.com/jama1bieber/videos/01a1d86f-7ab8-76fd-acb5-69048dadef0a'},
 {label:'Gravação · 2h04min55s',url:'https://kick.com/jama1bieber/videos/01a1d7f7-d9b8-7859-8c87-c1140f7c7163'},
];
function taskStage(job:Job){
 if(job.status==='queued')return 'Na fila';
 if(job.status==='failed')return 'Falhou';
 if(job.status==='completed')return 'Encerrada';
 if(job.status==='cancelled')return 'Cancelada';
 if(/enviando|retomando envio/i.test(job.message))return 'Enviando vídeos';
 if(/validando|conferindo resultado/i.test(job.message))return 'Conferindo resultado';
 if(/renderizando|exportando/i.test(job.message))return 'Exportando vídeos';
 if(/baixando/i.test(job.message))return /trecho/i.test(job.message)?'Baixando trecho':'Baixando gravação';
 if(/local|analisando|varredura|hud|movimentação/i.test(job.message))return 'Analisando a live';
 return 'Processando';
}
function taskPercent(job:Job){
 if(job.progress!==null)return Math.max(0,Math.min(100,job.progress));
 const match=job.message.match(/(?:Local\s+)?(\d{1,3}(?:[.,]\d+)?)%/i);
 return match?Math.max(0,Math.min(100,Number(match[1].replace(',','.')))):null;
}
function scanDetails(message:string){
 const match=message.match(/Local\s+[\d.,]+%\s*\|\s*([^|]+)\|\s*(\d+)\s+eventos\s*\|\s*decorrido\s+(.+)/i);
 return match?{scanned:match[1].trim(),events:match[2],elapsed:match[3].trim()}:null;
}
export default function Generator({preview,onAdd,cataloguedIds=[]}:{preview:boolean;onAdd:(clip:Clip)=>Promise<boolean>;cataloguedIds?:string[]}){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[pairingToken,setPairingToken]=useState(''),[copied,setCopied]=useState(false),[url,setUrl]=useState(''),[maxClips,setMaxClips]=useState(21),[preRoll,setPreRoll]=useState(25),[postRoll,setPostRoll]=useState(10),[format,setFormat]=useState<'vertical'|'horizontal'>('vertical'),[quality,setQuality]=useState<'1080p'|'720p'>('1080p'),[selected,setSelected]=useState<string|null>(null),[adding,setAdding]=useState<string|null>(null),[clipQuery,setClipQuery]=useState(''),[clipFilter,setClipFilter]=useState<'all'|'pending'|'catalogued'>('all');
 const [workbench,setWorkbench]=useState<'prepare'|'activity'|'review'>('prepare');
 async function refresh(){if(preview)return;try{const r=await fetch('/api/generator',{cache:'no-store'});if(!r.ok)throw Error(`O estúdio não confirmou os dados (HTTP ${r.status}). Os últimos registros foram mantidos. Tente atualizar novamente.`);const d=await r.json() as Data;setData(d);setError('')}catch(e){setError((e as Error).message)}}
 async function download(asset:Asset){setBusy(true);setError('');try{await downloadClip(asset.id,asset.size,pct=>setNotice(`Baixando MP4: ${pct}%`));setNotice('MP4 completo baixado.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(!document.hidden)void refresh()},5000);return()=>clearInterval(timer)},[preview]);
 useEffect(()=>{if(!data)return;if(!selected||!data.clips.some(c=>c.id===selected))setSelected(data.clips[0]?.id||null)},[data,selected]);
 async function action(body:unknown){const r=await fetch('/api/generator',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json() as {error?:string;config?:unknown;token?:string;expiresAt?:number};if(!r.ok)throw Error(d.error||'Falha na operação.');return d;}
 async function pair(){if(data?.paired&&!window.confirm('Gerar uma nova chave desconecta qualquer executor que use a chave atual. Continuar?'))return;setBusy(true);setError('');setPairingToken('');try{const d=await action({action:'pair'}) as {token?:string};if(!d.token)throw Error('O painel não confirmou a criação da chave.');setPairingToken(d.token);setCopied(false);setNotice('Chave criada. Configure-a diretamente como segredo JAMAL_WORKER_TOKEN na Hostless Cloud.');await refresh()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function copyPairingToken(){if(!pairingToken)return;try{await navigator.clipboard.writeText(pairingToken);setCopied(true)}catch{setError('Não foi possível copiar automaticamente. Selecione a chave e copie.')}}
 async function queue(){setBusy(true);setError('');try{await action({action:'queue',id:crypto.randomUUID(),url:url.trim(),options:{maxClips,preRoll,postRoll,format,quality}});setNotice(`Tarefa enviada em ${quality} (${format==='vertical'?'Vertical 9:16 TikTok/Reels':'Horizontal 16:9'}). Acompanhe o processamento e depois abra Revisar.`);setWorkbench('activity');await refresh()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function stop(id:string){setBusy(true);try{await action({action:'cancel',id});await refresh()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function remove(asset:Asset){if(!window.confirm('Excluir este MP4 do painel?'))return;setBusy(true);setError('');try{await action({action:'delete',id:asset.id});setSelected(current=>current===asset.id?null:current);setNotice('Vídeo excluído.');await refresh()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function add(asset:Asset){setAdding(asset.id);setError('');try{const c:Clip={id:`generated-${asset.id}`,assetId:asset.id,title:asset.title,platform:'TikTok',status:'Pronto',origin:'Não separado',date:new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}),time:'',url:'',duration:asset.duration,views:null,likes:null,comments:null,shares:null,followers:null,avgWatch:null,completion:null,spend:null,notes:`Gerado na nuvem. Tarefa ${asset.job_id}. Trecho ${asset.start.toFixed(1)}s–${asset.end.toFixed(1)}s da live. Catalogado pelo usuário; confira o vídeo antes de publicar.`,hook:asset.caption||'',metricsAt:''};if(await onAdd(c))setNotice('Corte catalogado com sucesso na biblioteca.')}catch(e){setError((e as Error).message)}finally{setAdding(null)}}
 const visibleClips=data?.clips.filter(c=>c.title.toLocaleLowerCase().includes(clipQuery.toLocaleLowerCase().trim())&&(clipFilter==='all'||(clipFilter==='catalogued')===cataloguedIds.includes(c.id)))||[];
 const active=data?.devices.find(d=>d.expires_at>data.now),online=Boolean(active?.last_seen&&data&&data.now-active.last_seen<45000),asset=data?.clips.find(c=>c.id===selected),activeJobs=data?.jobs.filter(job=>['queued','running'].includes(job.status))||[],history=data?.jobs.filter(job=>!['queued','running'].includes(job.status))||[];
 return <div className="generator generator-layout" data-view={workbench}>
 <nav className="generator-workbench-bar" aria-label="Áreas do gerador"><div role="tablist" aria-label="Fluxo do gerador" onKeyDown={event=>{const ids=['prepare','activity','review'] as const;if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;event.preventDefault();const index=(ids.indexOf(workbench)+(event.key==='ArrowRight'?1:2))%3;setWorkbench(ids[index]);event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[index]?.focus()}}>{([{id:'prepare',label:'Preparar',icon:Scissors},{id:'activity',label:'Acompanhar',icon:RefreshCw},{id:'review',label:'Revisar',icon:Film}] as const).map(item=><button key={item.id} id={`generator-tab-${item.id}`} role="tab" aria-selected={workbench===item.id} aria-controls={`generator-panel-${item.id}`} tabIndex={workbench===item.id?0:-1} onClick={()=>setWorkbench(item.id)}><item.icon size={16}/>{item.label}{item.id!=='prepare'&&<span>{data?(item.id==='activity'?activeJobs.length:data.clips.length):'—'}</span>}</button>)}</div><button className="generator-workbench-refresh" disabled={preview||busy} onClick={()=>void refresh()} aria-label="Atualizar estúdio"><RefreshCw size={15}/></button></nav>
 <div className="studio-production-summary" aria-label="Resumo do estúdio"><div><span><Film size={17}/></span><b>{data?data.clips.length:'—'}</b><small>Vídeos recebidos</small></div><div><span><RefreshCw size={17}/></span><b>{data?activeJobs.length:'—'}</b><small>Tarefas em andamento</small></div><div><span><Monitor size={17}/></span><b>{!data?'Não confirmado':online?'Online':'Sem sinal recente'}</b><small>Executor na nuvem</small></div></div>
 {preview&&<div className="generator-notice text-indigo-200">Prévia visual ativa. Os dados reais das tarefas ficam disponíveis após entrar na versão publicada.</div>}
 {error&&<p role="alert" className="generator-alert text-rose-200">{error}</p>}
 {notice&&<p role="status" className="generator-notice text-emerald-200">{notice}</p>}
 <section className="generator-panel generator-motor space-y-3">
  <div className="generator-heading">
   <div className="space-y-1">
    <h2><Monitor size={18} className="text-indigo-400"/> Conexão do estúdio</h2>
    <p className="text-xs text-slate-400">O processamento acontece na nuvem. Você pode acompanhar pelo computador ou celular.</p>
   </div>
   <span className={`generator-status ${online?'is-online':'is-waiting'}`}><i/>{!data?'Status ainda não confirmado':online?'Executor online na nuvem':data.cloudReady?'Aguardando executor':'Executor desconectado'}</span>
  </div>
  {data&&!data.cloudReady&&<div className="generator-inline-warning">{data.paired?'A chave está vinculada, mas o contêiner na Hostless Cloud ainda não enviou sinal de vida. Confira se o serviço está ativo com JAMAL_WORKER_TOKEN.':'Gere a chave do executor abaixo e adicione em JAMAL_WORKER_TOKEN no painel da Hostless Cloud.'}</div>}
  <details className="studio-connection-settings"><summary>Configuração do executor</summary><p>A chave conecta este painel ao executor Hostless existente. Gere outra somente quando precisar configurar ou recuperar a conexão.</p><div className="generator-motor-actions"><button className="generator-quiet" onClick={()=>void refresh()} disabled={preview||busy}><RefreshCw size={14}/> Atualizar status</button><button className="generator-quiet" onClick={()=>void pair()} disabled={preview||busy||!data}>{data?.paired?'Rotacionar chave do executor':'Gerar chave do executor'}</button></div></details>
  {pairingToken&&<div className="generator-pairing" role="status"><b>Chave do executor — exibida apenas uma vez</b><input className="generator-input" aria-label="Chave do executor" readOnly value={pairingToken}/><button className="primary" onClick={()=>void copyPairingToken()}>{copied?'Chave copiada!':'Copiar chave para Hostless Cloud'}</button><small>Cole no segredo JAMAL_WORKER_TOKEN da sua instância Docker na Hostless Cloud.</small></div>}
 </section>

 {!data&&<div className="studio-data-state" role="status"><RefreshCw size={17}/>{preview?'Entre no painel para consultar suas tarefas e vídeos reais.':error?'Aguardando resposta do estúdio. Os dados existentes não foram alterados.':'Consultando tarefas e vídeos…'}</div>}
 <div className="generator-workspace">
  <section className="generator-panel generator-analysis space-y-4" role="tabpanel" id="generator-panel-prepare" aria-labelledby="generator-tab-prepare">
   <div className="generator-section-heading"><div><span className="generator-kicker">DA LIVE AO DESTAQUE</span><h2 className="generator-section-title"><Scissors size={18} className="text-indigo-400"/> Nova análise de live</h2></div><span className="generator-step">01 / PREPARAR</span></div>
   <div className="space-y-2">
    <label className="block text-xs font-semibold text-slate-300 space-y-1.5">
     <span>Link da gravação (VOD) na Kick</span>
     <input className="generator-input w-full" placeholder="https://kick.com/jama1bieber/videos/…" value={url} onChange={e=>setUrl(e.target.value)}/>
    </label>
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
     <span className="text-[11px] text-slate-400 mr-1">Gravações de referência:</span>
     {PRESET_VODS.map(p=><button key={p.url} type="button" onClick={()=>setUrl(p.url)} className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--panel-hover)] border border-[var(--line)] text-[11px] font-medium text-slate-300 transition-colors">{p.label}</button>)}
    </div>
   </div>

   <fieldset className="studio-format-picker"><legend>Como você quer seu corte?</legend><div><button type="button" aria-pressed={format==='vertical'} onClick={()=>setFormat('vertical')}><span className="studio-aspect vertical"/><b>Vertical <small>9:16</small></b><span>TikTok & Reels</span></button><button type="button" aria-pressed={format==='horizontal'} onClick={()=>setFormat('horizontal')}><span className="studio-aspect horizontal"/><b>Horizontal <small>16:9</small></b><span>Vídeo em tela ampla</span></button></div></fieldset>
   <label className="generator-field">Resolução de saída<select className="generator-input mt-1 w-full" value={quality} onChange={e=>setQuality(e.target.value as '1080p'|'720p')}><option value="1080p">1080p · maior resolução de saída</option><option value="720p">720p · arquivo mais leve</option></select><small className="studio-resolution-note">A nitidez depende da gravação original. Exportar em 1080p não recupera detalhes ausentes na fonte.</small></label>
   <details className="studio-analysis-options"><summary>Ajustar quantidade e contexto dos cortes</summary>
   <div className="generator-options">
    {[{label:'Máx. Cortes',value:maxClips,set:setMaxClips,min:1,max:30},{label:' Segundos Antes',value:preRoll,set:setPreRoll,min:2,max:35},{label:'Segundos Depois',value:postRoll,set:setPostRoll,min:1,max:10}].map(f=><label key={f.label} className="generator-field">{f.label}<input className="generator-input mt-1 w-full tabular-nums" type="number" min={f.min} max={f.max} value={f.value} onChange={e=>f.set(Number(e.target.value))}/></label>)}
   </div>

   <p className="studio-resolution-note">O padrão seleciona até 21 candidatos, quando houver eventos suficientes. Cada corte recebe um título visual e uma legenda sugerida para revisar; o painel não publica automaticamente nem transcreve as falas.</p><p className="studio-resolution-note">O contexto solicitado respeita os limites de partida detectados. Revise a aproximação, a ação e o desfecho no vídeo final.</p></details>
   <button className="primary generator-start" disabled={preview||busy||!url.trim()||!data?.cloudReady} onClick={()=>void queue()}><Play size={15}/>{data?.cloudReady?`Iniciar análise em ${quality}`:'Aguardando conexão do executor'}</button>
  </section>

  <aside className="generator-setup-guide"><span className="studio-eyebrow">FORMATO DE SAÍDA</span><div className="generator-format-stage"><div className={`generator-format-frame is-${format}`}><Play size={25} strokeWidth={1.2}/><span>{format==='vertical'?'9:16':'16:9'}</span></div></div><div className="generator-format-caption"><b>{format==='vertical'?'Vertical para TikTok e Reels':'Horizontal em tela ampla'}</b><span>Resolução de saída: {quality}</span></div><ol><li><span>1</span><div><b>Escolha a gravação</b><p>Cole o link da live e defina o formato.</p></div></li><li><span>2</span><div><b>Acompanhe cada etapa</b><p>A fila mostra o progresso real informado pelo executor.</p></div></li><li><span>3</span><div><b>Revise antes de publicar</b><p>Confira a ação, o áudio e o desfecho no arquivo recebido.</p></div></li></ol></aside>

  <section className="generator-panel generator-activity" role="tabpanel" id="generator-panel-activity" aria-labelledby="generator-tab-activity">
   <div className="generator-section-heading"><div><span className="generator-kicker">FILA NA NUVEM</span><h2 className="generator-section-title"><RefreshCw size={17} className="text-indigo-400"/> Tarefas ativas</h2></div><span className="generator-count">{data?activeJobs.length:'—'}</span></div>
   <div className="generator-job-list">{activeJobs.map(job=>{const pct=taskPercent(job),scan=scanDetails(job.message),stage=taskStage(job),received=data?.clips.filter(c=>c.job_id===job.id).length||0;return <article className="generator-job-card" key={job.id}><div className="generator-job-top"><span className={`generator-job-state ${job.status==='queued'?'is-queued':'is-running'}`}><i/>{stage}</span>{job.status==='running'&&<button className="generator-cancel" disabled={busy} onClick={()=>void stop(job.id)}><X size={14}/> Cancelar</button>}</div><a className="generator-job-url" href={job.url} target="_blank" rel="noreferrer">Kick · jama1bieber <span>↗</span></a><div className="studio-task-phases" aria-label="Etapa atual da tarefa">{['Fonte','Análise','Conferência','Exportação','Envio'].map((phase,index)=>{const current=stage.includes('Baixando')?0:stage.includes('Analisando')?1:stage.includes('Conferindo')?2:stage.includes('Exportando')?3:stage.includes('Enviando')?4:-1;return <span key={phase} aria-current={index===current?'step':undefined}>{phase}</span>})}</div><p className="generator-job-message">{job.message}</p>{pct!==null?<progress className="generator-progress" max={100} value={pct} aria-label={`Progresso da etapa: ${stage}`}/>:<div className="generator-progress is-indeterminate" aria-label="Progresso em andamento"/>}{scan&&<div className="generator-scan-stats"><div><small>Varredura</small><b>{scan.scanned}</b></div><div><small>Eventos</small><b>{scan.events}</b></div><div><small>Decorrido</small><b>{scan.elapsed}</b></div></div>}<div className="generator-job-footer"><span>{received} {received===1?'vídeo recebido':'vídeos recebidos'}</span>{pct!==null&&<b>{pct.toLocaleString('pt-BR',{maximumFractionDigits:1})}%</b>}</div></article>})}{data&&!activeJobs.length&&<div className="generator-activity-empty"><span className="generator-activity-icon"><Check size={18}/></span><b>Nenhuma análise em andamento</b><small className="text-xs text-slate-400">Escolha uma gravação para começar. A etapa real de processamento aparece aqui.</small></div>}</div>
  </section>
 </div>

 <section className="generator-panel generator-clips space-y-3" role="tabpanel" id="generator-panel-review" aria-labelledby="generator-tab-review">
  <div className="generator-section-heading"><div><span className="generator-kicker">BIBLIOTECA DE CORTES</span><h2 className="generator-section-title"><Film size={18} className="text-indigo-400"/> Clipes prontos para revisão</h2></div><span className="generator-count">{data?data.clips.length:'—'}</span></div>
  <div className="review-collection-tabs" role="group" aria-label="Organização dos clipes">{([{id:'all',label:'Todos'},{id:'pending',label:'Para revisar'},{id:'catalogued',label:'Na biblioteca'}] as const).map(tab=><button key={tab.id} onClick={()=>setClipFilter(tab.id)} aria-pressed={clipFilter===tab.id}>{tab.label}</button>)}</div>
  <label className="studio-clip-search"><Search size={16}/><input value={clipQuery} onChange={e=>setClipQuery(e.target.value)} placeholder="Buscar um clipe recebido…" aria-label="Buscar clipes recebidos"/>{clipQuery&&<button onClick={()=>setClipQuery('')} aria-label="Limpar busca de clipes"><X size={14}/></button>}</label>
  <div className={`generator-clips-layout ${asset?'has-selection':''}`}>
   {asset&&workbench==='review'&&<ClipReview asset={asset} previous={data&&data.clips.indexOf(asset)>0?()=>setSelected(data.clips[data.clips.indexOf(asset)-1].id):undefined} next={data&&data.clips.indexOf(asset)<data.clips.length-1?()=>setSelected(data.clips[data.clips.indexOf(asset)+1].id):undefined}/>}
   <div className="generator-clip-column"><div className="generator-clip-list">{visibleClips.map(c=><article className={`generator-clip ${selected===c.id?'is-selected':''}`} key={c.id}><button className="generator-clip-main" onClick={()=>setSelected(c.id)} aria-label={`Assistir ${c.title}`}><span className="generator-play-icon"><Play size={15}/></span><span className="generator-clip-copy"><b>{c.title}</b><small>{c.duration.toFixed(1)}s · {mb(c.size)} MB · {new Date(c.created_at).toLocaleDateString('pt-BR')}</small></span></button><div className="generator-clip-actions"><button disabled={busy} onClick={()=>void download(c)} aria-label="Baixar MP4"><Download size={14}/><span>Baixar</span></button><button disabled={Boolean(adding)||cataloguedIds.includes(c.id)} onClick={()=>void add(c)}><Check size={14}/><span>{cataloguedIds.includes(c.id)?'Na biblioteca':adding===c.id?'Salvando…':'Catalogar'}</span></button><button className="danger" disabled={busy} onClick={()=>void remove(c)} aria-label="Excluir MP4"><Trash2 size={14}/></button></div></article>)}</div>{data&&data.clips.length>0&&!visibleClips.length&&<div className="generator-empty"><Search size={24}/><b>Nenhum clipe nesta seleção</b><button className="secondary" onClick={()=>{setClipQuery('');setClipFilter('all')}}>Limpar busca</button></div>}{data&&!data.clips.length&&<div className="generator-empty"><Film size={24} className="text-indigo-400"/><b>Seu próximo destaque vai aparecer aqui</b><span>Quando uma análise entregar vídeos, assista aqui, confira o resultado e leve os escolhidos para a biblioteca.</span></div>}</div>
  </div>
 </section>

 <details className="generator-panel generator-history"><summary>Histórico de tarefas na nuvem <span className="generator-count ml-auto">{history.length}</span></summary><div className="generator-history-list">{history.map(job=><article className="generator-history-row" key={job.id}><div className="generator-heading"><b className={`generator-history-state state-${job.status==='completed'&&!data?.clips.some(c=>c.job_id===job.id)?'empty':job.status}`}>{job.status==='completed'?'Análise encerrada':labels[job.status]||job.status}</b><small className="text-slate-400">{data?.clips.filter(c=>c.job_id===job.id).length||0} vídeos recebidos</small></div><a href={job.url} target="_blank" rel="noreferrer" className="text-indigo-300 hover:underline">{job.url}</a><p className="text-slate-300">{job.message}</p></article>)}{!history.length&&<p className="text-xs text-slate-400 p-2">O histórico aparece aqui após as tarefas terminarem.</p>}</div></details>
 </div>;
}


