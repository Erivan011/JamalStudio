import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Search,ArrowUpRight,Clapperboard,LayoutDashboard,Table2,CalendarDays,FlaskConical,X,Plus} from 'lucide-react';
type Tab='overview'|'generator'|'content'|'calendar'|'audience'|'tests';
type Target=Tab|'new';
const destinations=[
 {id:'new' as Target,label:'Novo conteúdo',description:'Registrar uma ideia ou publicação',icon:Plus},
 {id:'overview' as Tab,label:'Meu estúdio',description:'Produção e resultados',icon:LayoutDashboard},
 {id:'generator' as Tab,label:'Estúdio de cortes',description:'Analisar lives e revisar clipes',icon:Clapperboard},
 {id:'content' as Tab,label:'Biblioteca',description:'Vídeos, cartões e quadro de produção',icon:Table2},
 {id:'calendar' as Tab,label:'Agenda',description:'Planejar as próximas publicações',icon:CalendarDays},
 {id:'audience' as Tab,label:'Audiência e resultados',description:'Seguidores, visualizações e fontes',icon:LayoutDashboard},
 {id:'tests' as Tab,label:'Experimentos',description:'Comparar ideias e retenção',icon:FlaskConical},
];
export default function StudioCommand({onClose,onNavigate,onSearch,onNew}:{onClose:()=>void;onNavigate:(tab:Tab)=>void;onSearch:(query:string)=>void;onNew:()=>void}){
 const [query,setQuery]=useState(''),[active,setActive]=useState(0);
 const dialog=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
 const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const items=destinations.filter(item=>normalize(item.label+' '+item.description).includes(normalize(query)));
 const hasSearch=Boolean(query.trim());const count=items.length+(hasSearch?1:0);
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';input.current?.focus();
  return()=>{document.body.style.overflow=overflow;previous?.focus()};
 },[]);
 function choose(index:number){if(hasSearch&&index===items.length)onSearch(query.trim());else if(items[index]?.id==='new')onNew();else if(items[index])onNavigate(items[index].id as Tab);onClose()}
 return createPortal(<div className="studio-command-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="studio-command-dialog" role="dialog" aria-modal="true" aria-labelledby="studio-command-title" ref={dialog}
   onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();onClose()}
    if(e.key==='ArrowDown'){e.preventDefault();setActive(i=>(i+1)%Math.max(1,count))}
    if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>(i-1+count)%Math.max(1,count))}
    if(e.key==='Enter'&&e.target===input.current){e.preventDefault();choose(active)}
    if(e.key==='Tab'){
     const nodes=dialog.current?.querySelectorAll<HTMLElement>('input,button');
     if(!nodes?.length)return;const first=nodes[0],last=nodes[nodes.length-1];
     if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
     else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
   }}>
   <h2 id="studio-command-title" className="sr-only">Buscar no estúdio</h2>
   <div className="studio-command-search"><Search size={20}/><input ref={input} aria-label="Buscar telas ou conteúdos" value={query} placeholder="Para onde vamos?" onChange={e=>{setQuery(e.target.value);setActive(0)}}/><button onClick={onClose} aria-label="Fechar busca"><X size={18}/></button></div>
   <p className="studio-command-caption">ACESSO RÁPIDO</p>
   <div className="studio-command-results">{items.map((item,index)=><button key={item.id} className={index===active?'is-active':''} onClick={()=>choose(index)} onFocus={()=>setActive(index)}><item.icon size={19}/><span><b>{item.label}</b><small>{item.description}</small></span><ArrowUpRight size={16}/></button>)}
    {hasSearch&&<button className={active===items.length?'is-active':''} onClick={()=>choose(items.length)} onFocus={()=>setActive(items.length)}><Search size={19}/><span><b>Buscar “{query}”</b><small>Pesquisar títulos, ganchos e observações na biblioteca</small></span><ArrowUpRight size={16}/></button>}
   </div><footer><span>↑ ↓ navegar · Enter abrir</span><span>Esc para fechar</span></footer>
  </div>
 </div>,document.body);
}
