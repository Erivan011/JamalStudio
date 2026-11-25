import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Clapperboard,Plus,CalendarDays,Layers,Check,BarChart3,Search,LayoutGrid,List,X,Link2,Film,ArrowDownWideNarrow} from 'lucide-react';
import MobileSheet from './mobile-sheet';
import {platforms,statuses,type Clip,type State} from '@/lib/model';
type Screen='generator'|'content'|'calendar'|'audience';
function Cover({clip,preview=false}:{clip:Clip;preview?:boolean}){
 const [failed,setFailed]=useState(false);
 return <div className={`media-cover platform-${clip.platform.toLowerCase()}`}>
  {clip.assetId&&preview&&!failed?<video src={`/api/generator/file?id=${clip.assetId}#t=0.1`} muted playsInline preload="metadata" onError={()=>setFailed(true)}/>:<><span className="media-cover-monogram">{clip.platform==='Instagram'?'IG':clip.platform==='TikTok'?'TK':'K'}</span><span className="media-cover-format">{clip.assetId?'VÍDEO DO ESTÚDIO':'PUBLICAÇÃO / '+clip.platform.toUpperCase()}</span></>}
  <span className="media-cover-type">{clip.assetId?<Film size={12}/>:<Link2 size={12}/>} {clip.assetId?'MP4':'Link'}</span>
  {clip.duration!==null&&<span className="media-cover-duration">{Math.floor(clip.duration/60)}:{Math.floor(clip.duration%60).toString().padStart(2,'0')}</span>}
 </div>;
}
export default function StudioHome({state,loading,weeklyCount,onOpen,onEdit,onNew,onStage}:{state:State;loading:boolean;weeklyCount:number;onOpen:(screen:Screen)=>void;onEdit:(clip:Clip)=>void;onNew:()=>void;onStage:(stage:Clip['status'])=>void}){
 const [query,setQuery]=useState(''),[stage,setStage]=useState('Todos'),[view,setView]=useState<'grid'|'list'>('grid'),[sort,setSort]=useState('date'),[selected,setSelected]=useState<string|null>(null),[limit,setLimit]=useState(12);
 const [network,setNetwork]=useState<(typeof platforms)[number]|'Todas'>('Todas');
 const workspace=useRef<HTMLDivElement>(null);
 const [compact,setCompact]=useState(false);
 useEffect(()=>{const node=workspace.current;if(!node)return;const update=()=>setCompact(node.getBoundingClientRect().width<=800);const observer=new ResizeObserver(update);observer.observe(node);update();return()=>observer.disconnect()},[]);
 useEffect(()=>{try{if(localStorage.getItem('jamal_workspace_view')==='list')setView('list')}catch{}},[]);
 const clip=state.clips.find(c=>c.id===selected);
 const collection=state.clips.filter(clip=>network==='Todas'||clip.platform===network);
 const search=query.trim().toLocaleLowerCase('pt-BR');
 const matches=collection.filter(c=>(stage==='Todos'||c.status===stage)&&
  `${c.title} ${c.hook} ${c.platform} ${c.notes}`.toLocaleLowerCase('pt-BR').includes(search)
 ).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'pt-BR'):sort==='views'?(b.views??-1)-(a.views??-1):(b.date+b.time).localeCompare(a.date+a.time));
 const counts=(status:string)=>loading?'—':status==='Todos'?collection.length:collection.filter(c=>c.status===status).length;
 const dateFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'});
 const timeFormatter=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const now=new Date();
 const today=dateFormatter.format(now);
 const time=timeFormatter.format(now);
 const scheduled=state.clips.filter(c=>c.status==='Agendado').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const overdue=scheduled.filter(c=>c.date<today||(c.date===today&&c.time&&c.time<time));
 const upcoming=scheduled.find(c=>c.date>today||(c.date===today&&(!c.time||c.time>=time)));
 const production=[
  {status:'Em edição',label:'Em edição',icon:Layers},
  {status:'Pronto',label:'Prontos',icon:Check},
  {status:'Agendado',label:'Agendados',icon:CalendarDays},
  {status:'Publicado',label:'Publicados',icon:BarChart3},
 ] as const;
 const filtersActive=Boolean(search||stage!=='Todos'||network!=='Todas');
 function resetFilters(){setQuery('');setStage('Todos');setNetwork('Todas');setLimit(12)}
 function selectStage(status:string){setStage(status);setLimit(12);setSelected(null)}
 function changeView(next:'grid'|'list'){setView(next);try{localStorage.setItem('jamal_workspace_view',next)}catch{}}
 const inspectorContent=<>
   <header><span>{clip?'Detalhes do conteúdo':'Detalhes do acervo'}</span>{clip?<button aria-label="Fechar detalhes do conteúdo" onClick={()=>setSelected(null)}><X size={15}/></button>:<Layers size={15}/>}</header>
   {clip?<><div className="media-inspector-preview">{clip.assetId?<video key={clip.id} src={`/api/generator/file?id=${clip.assetId}`} controls playsInline preload="metadata"/>:<Cover key={clip.id} clip={clip}/>}</div><div className="media-inspector-content"><h2>{clip.title}</h2><span className="media-asset-status" data-status={clip.status}><i/>{clip.status}</span><dl><div><dt>Rede</dt><dd>{clip.platform}</dd></div><div><dt>Data</dt><dd>{new Date(clip.date+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</dd></div><div><dt>Duração</dt><dd>{clip.duration===null?'Não informada':`${clip.duration.toLocaleString('pt-BR')} s`}</dd></div><div><dt>Visualizações registradas</dt><dd>{clip.views===null?'Não informadas':clip.views.toLocaleString('pt-BR')}</dd></div><div><dt>Origem</dt><dd>{clip.origin}</dd></div></dl>{clip.hook&&<p><b>Gancho</b>{clip.hook}</p>}{clip.notes&&<p><b>Observações</b>{clip.notes}</p>}<button className="primary" onClick={()=>{if(compact)setSelected(null);onEdit(clip)}}>Editar conteúdo <ArrowUpRight size={14}/></button>{clip.url&&<a className="secondary" href={clip.url} target="_blank" rel="noreferrer">Abrir publicação <ArrowUpRight size={13}/></a>}</div></>:<div className="media-inspector-content">
    <p className="media-inspector-hint">Selecione um conteúdo para conferir os dados e abrir a edição.</p>
    <button className="media-inspector-analytics" onClick={()=>onOpen('audience')}><BarChart3 size={16}/><span>Audiência e resultados<small>Seguidores, views e datas da fonte</small></span><ArrowUpRight size={14}/></button>
   </div>}
  </>;
 return <div className="media-workspace" ref={workspace}>
  <section className="studio-desk" aria-label="Painel de produção">
   <header className="studio-desk-intro">
    <h1>Mesa de produção</h1>
    <p>Organize seus conteúdos, revise os cortes e planeje a próxima publicação.</p>
    <div className="studio-desk-actions">
     <button className="primary" onClick={()=>onOpen('generator')}><Clapperboard size={17}/> Analisar live</button>
     <button className="secondary" onClick={onNew} disabled={loading}><Plus size={17}/> Novo conteúdo</button>
    </div>
   </header>
   <section className="studio-desk-agenda" aria-label="Agenda de produção">
    <div className="studio-desk-agenda-heading"><h2><CalendarDays size={17}/> Próxima publicação</h2><button className="studio-desk-link" onClick={()=>onOpen('calendar')}>Ver agenda <ArrowUpRight size={15}/></button></div>
    {loading?<p role="status">Carregando agenda…</p>:upcoming?<button className="studio-desk-next" onClick={()=>onEdit(upcoming)}>
     <span className="studio-desk-date"><b>{upcoming.date.slice(8)}</b><small>{new Intl.DateTimeFormat('pt-BR',{month:'short',timeZone:'UTC'}).format(new Date(upcoming.date+'T12:00:00Z')).replace('.','')}</small></span>
     <span className="studio-desk-event"><b>{upcoming.title}</b><small>{upcoming.platform}{upcoming.time?' · '+upcoming.time+' BRT':''}</small></span><ArrowUpRight size={16}/>
    </button>:<p>Nenhuma publicação futura na agenda.</p>}
    {!loading&&overdue.length>0&&<p className="studio-desk-overdue">{overdue.length} {overdue.length===1?'agendamento com horário passado':'agendamentos com horário passado'}</p>}
    <div className="studio-desk-goal"><span>Meta de agendamentos da semana <b>{loading?'—':weeklyCount} / {state.weeklyGoal}</b></span>
     <progress aria-label="Meta de agendamentos da semana" max={state.weeklyGoal} value={loading?undefined:Math.min(weeklyCount,state.weeklyGoal)}/></div>
   </section>
  </section>
  <section className="studio-stage-strip" aria-label="Etapas da produção">
   {production.map(({status,label,icon:Icon})=><button key={status} onClick={()=>onStage(status)}>
    <Icon size={17}/><span>{label}</span><b>{loading?'—':state.clips.filter(c=>c.status===status).length}</b><ArrowUpRight size={15}/>
   </button>)}
  </section>
  <div className={`media-workspace-body ${compact?'is-compact':''}`}><section className="media-browser" aria-label="Acervo do estúdio">
   <div className="studio-desk-library-heading"><h2>Acervo do estúdio</h2><button className="studio-desk-link" onClick={()=>onOpen('content')}>Abrir biblioteca <ArrowUpRight size={15}/></button></div>
   <div className="media-collection-tabs" role="group" aria-label="Etapa no acervo">{(['Todos',...statuses] as const).map(item=><button key={item} onClick={()=>selectStage(item)} aria-pressed={stage===item}>{item}<span>{counts(item)}</span></button>)}</div>
   <div className="media-toolbar"><label><Search size={15}/><input aria-label="Buscar no workspace" placeholder="Buscar no estúdio…" value={query} onChange={e=>{setQuery(e.target.value);setLimit(12);setSelected(null)}}/>{query&&<button aria-label="Limpar busca do workspace" onClick={()=>{setQuery('');setLimit(12)}}><X size={13}/></button>}</label><div><select className="media-network-select" aria-label="Rede no acervo" value={network} onChange={e=>{setNetwork(e.target.value as typeof network);setLimit(12);setSelected(null)}}><option>Todas</option>{platforms.map(item=><option key={item}>{item}</option>)}</select><label className="media-sort"><ArrowDownWideNarrow size={14}/><select aria-label="Ordenar conteúdos do workspace" value={sort} onChange={e=>setSort(e.target.value)}><option value="date">Data do conteúdo</option><option value="title">Título A–Z</option><option value="views">Visualizações</option></select></label><div className="media-view-toggle" role="group" aria-label="Visualização do workspace"><button aria-label="Ver em grade" aria-pressed={view==='grid'} onClick={()=>changeView('grid')}><LayoutGrid size={15}/></button><button aria-label="Ver em lista" aria-pressed={view==='list'} onClick={()=>changeView('list')}><List size={16}/></button></div></div></div>
   <div className={`media-result-count ${!filtersActive?'is-unfiltered':''}`} role="status">{loading?'Carregando acervo…':`${matches.length} ${matches.length===1?'conteúdo':'conteúdos'}`}</div>
   <div className={`media-assets is-${view}`}>
    {matches.slice(0,limit).map((c,i)=><button className={`media-asset ${selected===c.id?'is-selected':''}`} key={c.id} aria-label={`Selecionar ${c.title}`} aria-pressed={selected===c.id} onClick={()=>setSelected(c.id)} onDoubleClick={()=>onEdit(c)}><Cover key={c.assetId} clip={c} preview={i<6&&view==='grid'}/><span className="media-asset-copy"><b>{c.title}</b><small>{c.platform} · {new Date(c.date+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small></span><span className="media-asset-status" data-status={c.status}><i/>{c.status}</span></button>)}
    {!filtersActive&&<button className="media-new-asset" onClick={onNew} disabled={loading}><span><Plus size={24} strokeWidth={1}/></span><b>Adicionar conteúdo</b><small>Registrar uma ideia ou publicação</small></button>}
   </div>
   {!loading&&!matches.length&&filtersActive&&<div className="media-no-results"><Search size={24}/><h2>Nenhum conteúdo encontrado</h2><p>Experimente outro título ou volte para todos os conteúdos.</p><button className="secondary" onClick={resetFilters}>Limpar filtros</button></div>}
   {!loading&&matches.length>limit&&<button className="media-load-more secondary" onClick={()=>setLimit(n=>n+12)}>Mostrar mais conteúdos</button>}
  </section>
  {compact&&clip?<MobileSheet title="Detalhes do conteúdo" onClose={()=>setSelected(null)} footer={<button className="primary" onClick={()=>{setSelected(null);onEdit(clip)}}>Editar conteúdo <ArrowUpRight size={16}/></button>}><div className="media-inspector-details">{inspectorContent}</div></MobileSheet>:<aside className="media-inspector" aria-label="Detalhes do workspace">{inspectorContent}</aside>}</div>
 </div>;
}
