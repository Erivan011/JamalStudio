import React,{useEffect,useState,lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight,Clapperboard,CalendarDays,ChartNoAxesCombined,LockKeyhole} from 'lucide-react';
const Dashboard=lazy(()=>import('./app/dashboard'));
import Pwa from './app/pwa';
import './app/globals.css';
function App(){
 const [session,setSession]=useState<boolean|null>(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch('/api/auth/session',{cache:'no-store'}).then(r=>setSession(r.ok)).catch(()=>setError('Servidor indisponível. Confira sua conexão.'))},[]);
 async function login(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{
   const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
   const data=await r.json().catch(()=>({})) as {error?:string};
   if(!r.ok)throw Error(data.error||(r.status>=500?'O servidor está indisponível. Tente entrar novamente em instantes.':'Não foi possível entrar.'));
   setPassword('');setSession(true);
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 if(session===null)return <main className="access" aria-busy={!error}><div className="brandmark">J</div><h1 className="text-xl font-extrabold tracking-tight">JAMAL STUDIO</h1><p role="status">{error||'Abrindo seu estúdio privado…'}</p>{error&&<button className="secondary" onClick={()=>window.location.reload()}>Tentar novamente</button>}</main>;
 return <><Pwa independent/>{session?<Suspense fallback={<main className="access" role="status"><div className="brandmark">J</div><p>Abrindo seu estúdio…</p></main>}><Dashboard preview={false}/></Suspense>:<main className="studio-access-page">
  <section className="studio-access-story" aria-label="Jamal Studio"><a href="/" className="studio-access-brand"><span>J</span><b>JAMAL STUDIO<small>SEU ESPAÇO DE CRIAÇÃO</small></b></a><div className="studio-access-message"><span className="studio-eyebrow">DO JOGO PARA O MUNDO</span><h1>Grandes momentos.<br/><em>Seu próximo destaque.</em></h1><p>Um lugar para transformar suas lives, organizar o conteúdo e acompanhar cada resultado.</p><div className="studio-access-features"><span><Clapperboard size={17}/> Crie</span><span><CalendarDays size={17}/> Planeje</span><span><ChartNoAxesCombined size={17}/> Evolua</span></div></div><span className="studio-access-footer">JAMAL / CREATOR WORKSPACE</span><div className="studio-access-orbit" aria-hidden="true"/></section>
  <section className="studio-access-entry"><form onSubmit={login} aria-busy={busy}><span className="studio-login-lock"><LockKeyhole size={21}/></span><span className="studio-eyebrow">ACESSO PRIVADO</span><h2>De volta ao estúdio.</h2><p>Entre na sua conta para continuar criando.</p><label>E-mail<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Seu e-mail de acesso"/></label><label>Senha<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha"/></label>{error&&<p role="alert" className="studio-login-error">{error}</p>}<button disabled={busy} className="primary">{busy?'Entrando…':<>Entrar no estúdio <ArrowRight size={16}/></>}</button><small><LockKeyhole size={12}/> Acesso restrito à sua conta.</small></form><span className="studio-entry-footer">Seu conteúdo. Seu ritmo. Seu estúdio.</span></section>
 </main>}</>;
}
createRoot(document.getElementById('root')!).render(<App/>);
