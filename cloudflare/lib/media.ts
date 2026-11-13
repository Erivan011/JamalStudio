export function byteRange(header:string|null,size:number):{start:number;end:number;partial:boolean}|null{
 if(!Number.isSafeInteger(size)||size<1)return null;
 if(!header)return {start:0,end:size-1,partial:false};
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);if(!match||(!match[1]&&!match[2]))return null;
 let start=0,end=size-1;
 if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(Number(match[2]),end)}
 else {const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return null;start=Math.max(0,size-suffix)}
 return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<size&&end>=start?{start,end,partial:true}:null;
}
export function fixedMediaBody(stream:ReadableStream<Uint8Array>,length:number){
 // Workers ignores Content-Length for an ordinary ReadableStream. A fixed
 // stream retains it and rejects premature EOF instead of serving a short MP4.
 const fixed=new FixedLengthStream(length);
 void stream.pipeTo(fixed.writable).catch(error=>console.error('MP4 transfer interrupted',error instanceof Error?error.message:String(error)));
 return fixed.readable;
}
export async function uploadBytes(stream:ReadableStream<Uint8Array>|null,expected:number,max:number){
 if(!stream||!Number.isSafeInteger(expected)||expected<1||expected>max)throw Error('Tamanho inválido.');
 const buffer=new Uint8Array(expected),reader=stream.getReader();let count=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(count+value.byteLength>expected)throw Error('Arquivo maior que o tamanho informado.');buffer.set(value,count);count+=value.byteLength;}if(count!==expected)throw Error('Arquivo incompleto.');return buffer.buffer;}
 catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock()}
}

