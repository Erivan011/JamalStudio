export type LiveSnapshot={state:unknown;revision:number;updatedAt:string|null};
// One bounded connection per foreground tab; private state is never shared or cached.
export function liveStateStream(read:()=>Promise<LiveSnapshot>,signal:AbortSignal,interval=2000,lifetime=55000){
 const encoder=new TextEncoder();let closed=false,timer:ReturnType<typeof setTimeout>|undefined,deadline:ReturnType<typeof setTimeout>|undefined,stop=()=>{};
 return new ReadableStream<Uint8Array>({
  start(controller){
   stop=()=>{if(closed)return;closed=true;clearTimeout(timer);clearTimeout(deadline);signal.removeEventListener('abort',stop);try{controller.close()}catch{}};
   signal.addEventListener('abort',stop,{once:true});if(signal.aborted){stop();return;}
   controller.enqueue(encoder.encode('retry: 3000\n\n'));
   let revision=-1;
   async function tick(){
    if(closed)return;
    try{const snapshot=await read();if(closed)return;
     if(snapshot.revision!==revision){revision=snapshot.revision;controller.enqueue(encoder.encode(`event: state\nid: ${revision}\ndata: ${JSON.stringify(snapshot)}\n\n`));}
     else controller.enqueue(encoder.encode(': alive\n\n'));
    }catch{if(!closed)controller.enqueue(encoder.encode('event: unavailable\ndata: {}\n\n'));stop();return;}
    if(!closed)timer=setTimeout(()=>void tick(),interval);
   }
   deadline=setTimeout(stop,lifetime);void tick();
  },cancel(){stop();}
 });
}
