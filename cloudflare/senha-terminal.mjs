import readline from 'node:readline';
import {Writable} from 'node:stream';

// Delegate editing, Windows CRLF handling and paste sequences to Node's
// terminal reader. Keep one interface for creation and every confirmation.
export async function confirmedPassword(input=process.stdin,output=process.stdout){
 if(!input.isTTY)throw Error('Execute esta publicação em um terminal interativo.');
 const silent=new Writable({write(_chunk,_encoding,callback){callback();}});
 const rl=readline.createInterface({input,output:silent,terminal:true,historySize:0,crlfDelay:Infinity});
 const ask=label=>new Promise((resolve,reject)=>{
  const cancelled=()=>{cleanup();reject(Error('Operação cancelada.'));};
  const cleanup=()=>{rl.off('SIGINT',cancelled);rl.off('close',cancelled);};
  rl.once('SIGINT',cancelled);rl.once('close',cancelled);
  output.write(label);
  rl.question('',value=>{cleanup();output.write(`\nRecebidos ${value.length} caracteres.\n`);resolve(value);});
 });
 try{
  let pass;
  for(;;){
   pass=await ask('Crie uma senha de 10 a 256 caracteres (entrada oculta): ');
   if(pass.length>=10&&pass.length<=256&&!/[\u0000-\u001f\u007f]/.test(pass))break;
   output.write('Use de 10 a 256 caracteres, sem quebras de linha ou controles. Tente novamente.\n');
  }
  for(;;){
   const again=await ask('Repita exatamente a senha: ');
   if(pass===again)return pass;
   output.write('A confirmação ficou diferente. Repita a primeira senha; o instalador continua aberto.\n');
  }
 }finally{rl.close();silent.end();}
}
