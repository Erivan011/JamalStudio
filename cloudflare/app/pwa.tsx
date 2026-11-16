'use client';
import {useEffect,useState,useRef} from 'react';
import {X,Smartphone} from 'lucide-react';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
export default function Pwa({independent=false}:{independent?:boolean}){
 const bar=useRef<HTMLElement>(null);
 const [install,setInstall]=useState<InstallEvent|null>(null),[offline,setOffline]=useState(false),[standalone,setStandalone]=useState(true),[help,setHelp]=useState(false),[busy,setBusy]=useState(false),[dismissed,setDismissed]=useState(false);
 useEffect(()=>{
  try{setDismissed(localStorage.getItem('jamal_install_dismissed')==='true')}catch{}
  const mode=window.matchMedia('(display-mode: standalone)');const check=()=>setStandalone(mode.matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone));check();mode.addEventListener('change',check);
  setOffline(!navigator.onLine);const on=()=>setOffline(false),off=()=>setOffline(true),ready=(e:Event)=>{e.preventDefault();setInstall(e as InstallEvent)},installed=()=>{setInstall(null);setStandalone(true)};
  window.addEventListener('online',on);window.addEventListener('offline',off);window.addEventListener('beforeinstallprompt',ready);window.addEventListener('appinstalled',installed);
  if('serviceWorker' in navigator&&!import.meta.env.DEV)void navigator.serviceWorker.register('/sw.js').catch(()=>{});
  return()=>{mode.removeEventListener('change',check);window.removeEventListener('online',on);window.removeEventListener('offline',off);window.removeEventListener('beforeinstallprompt',ready);window.removeEventListener('appinstalled',installed)};
 },[]);
 useEffect(()=>{const element=bar.current;if(!element){document.documentElement.style.setProperty('--pwa-offset','0px');return;}const update=()=>document.documentElement.style.setProperty('--pwa-offset',element.getBoundingClientRect().height+'px');const observer=new ResizeObserver(update);observer.observe(element);update();return()=>{observer.disconnect();document.documentElement.style.setProperty('--pwa-offset','0px')}},[standalone,dismissed]);
 async function requestInstall(){if(!install){setHelp(!help);return;}setBusy(true);try{await install.prompt();const choice=await install.userChoice;if(choice.outcome!=='accepted')setHelp(true);}catch{setHelp(true)}finally{setInstall(null);setBusy(false)}}
 return <>
 {offline&&<div className="connection-banner" role="status">Sem conexão. Reconecte para abrir ou salvar seus dados privados.</div>}
 {!standalone&&!dismissed&&<section ref={bar} className="app-install-bar" aria-label="Instalação do app Jamal"><div><Smartphone size={15}/><b>Jamal no seu dispositivo</b><span>Acesso rápido ao seu estúdio</span></div><button className="primary" onClick={()=>void requestInstall()} disabled={busy}>{busy?'Preparando…':install?'Instalar app':'Como instalar'}</button>
 <button className="app-install-dismiss" aria-label="Dispensar aviso de instalação" onClick={()=>{setDismissed(true);try{localStorage.setItem('jamal_install_dismissed','true')}catch{}}}><X size={15}/></button>
 {help&&<div className="app-install-help"><b>Instale a partir do navegador</b><p><strong>Android:</strong> abra este site no Chrome → menu ⋮ → Instalar app ou Adicionar à tela inicial.</p><p><strong>PC:</strong> no Chrome ou Edge, use o ícone de instalação na barra de endereço ou a opção Instalar no menu.</p><p><strong>iPhone:</strong> no Safari, toque em Compartilhar → Adicionar à Tela de Início.</p><p>{independent?'Entre com sua conta do estúdio nos dois aparelhos.':'Entre com a mesma conta do ChatGPT nos dois aparelhos.'} É um app web instalável (PWA); usa a mesma base de dados do site e precisa de internet para os dados privados.</p><button onClick={()=>setHelp(false)} className="primary">Entendi</button></div>}
 </section>}
 </>;
}

