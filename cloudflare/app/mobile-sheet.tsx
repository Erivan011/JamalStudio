import {useEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
export default function MobileSheet({title,onClose,children,footer}:{title:string;onClose:()=>void;children:ReactNode;footer?:ReactNode}){
 const panel=useRef<HTMLElement>(null),close=useRef<HTMLButtonElement>(null),touchStart=useRef<number|null>(null);
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';close.current?.focus();
  return()=>{document.body.style.overflow=overflow;if(previous?.isConnected&&previous.getClientRects().length)previous.focus();else document.querySelector<HTMLElement>('.studio-view-modes button[aria-pressed="true"]')?.focus()};
 },[]);
 return createPortal(<div className="mobile-sheet-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <section ref={panel} className="mobile-sheet" role="dialog" aria-modal="true" aria-label={title} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose()}
   if(e.key==='Tab'){
    const nodes=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),video[controls]')||[]).filter(node=>node.getClientRects().length);
    if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
   }
  }}><div className="mobile-sheet-top" onTouchStart={e=>{touchStart.current=e.touches[0]?.clientY??null}} onTouchEnd={e=>{const end=e.changedTouches[0]?.clientY;if(touchStart.current!==null&&end!==undefined&&end-touchStart.current>70)onClose();touchStart.current=null}}><span className="mobile-sheet-handle" aria-hidden="true"/><header><h2>{title}</h2><button ref={close} aria-label={`Fechar ${title}`} onClick={onClose}><X size={20}/></button></header></div><div className="mobile-sheet-content">{children}</div>{footer&&<footer className="mobile-sheet-footer">{footer}</footer>}</section>
 </div>,document.body);
}
