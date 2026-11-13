// Use bounded Range requests so downloading an MP4 does not spend the CPU
// allowance of one Worker invocation on the entire file.
export async function downloadClip(id:string,size:number,onProgress?:(pct:number)=>void){
 const step=196608,parts=new Array<Blob>(Math.ceil(size/step));let next=0,received=0;
 await Promise.all(Array.from({length:3},async()=>{while(next<parts.length){
  const index=next++,start=index*step,end=Math.min(size-1,start+step-1);
  const r=await fetch(`/api/generator/file?id=${encodeURIComponent(id)}`,{headers:{Range:`bytes=${start}-${end}`},cache:'no-store'});
  if(r.status!==206||r.headers.get('content-range')!==`bytes ${start}-${end}/${size}`)throw Error('Não foi possível baixar o MP4 completo. Tente novamente.');
  const blob=await r.blob();if(blob.size!==end-start+1)throw Error('Download incompleto. Tente novamente.');
  parts[index]=blob;received+=blob.size;onProgress?.(Math.round(received/size*100));
 }}));
 const url=URL.createObjectURL(new Blob(parts,{type:'video/mp4'})),link=document.createElement('a');
 link.href=url;link.download=`Jamal_${id}.mp4`;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
