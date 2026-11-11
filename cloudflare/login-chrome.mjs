import {access} from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
export function chromeCandidates(env=process.env){return [env.PROGRAMFILES,env['PROGRAMFILES(X86)'],env.LOCALAPPDATA].filter(Boolean).map(base=>path.win32.join(base,'Google','Chrome','Application','chrome.exe'));}
export async function findChrome(){if(process.platform!=='win32')return null;for(const file of chromeCandidates()){try{await access(file);return file}catch{}}throw Error('Google Chrome não encontrado. Instale o Chrome e execute novamente.');}
export function deviceUrl(text){const clean=text.replace(/\x1b\[[0-9;]*m/g,'');return /https:\/\/dash\.cloudflare\.com\/oauth2\/device(?:\/verify)?(?=\s|$)/.exec(clean)?.[0]??null;}
export async function loginChrome(wrangler,root){
 const chrome=await findChrome();
 console.log('Autorize o código exibido abaixo no Google Chrome. Mantenha este terminal aberto.');
 await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[wrangler,'login','--device','--browser=false'],{cwd:root,stdio:['inherit','pipe','inherit'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
  let buffer='',opened=false,launch;
  child.stdout.on('data',chunk=>{process.stdout.write(chunk);buffer=(buffer+chunk.toString()).slice(-8192);const url=deviceUrl(buffer);if(url&&!opened){opened=true;if(chrome){launch=spawn(chrome,[url],{detached:true,stdio:'ignore',shell:false});launch.on('error',()=>console.error('Abra manualmente no Chrome o endereço de autorização mostrado acima.'));launch.unref();}else console.log('Abra no navegador o endereço acima e informe o código.');}});
  child.on('error',reject);child.on('close',code=>code===0?resolve():reject(Error('A autorização da Cloudflare não foi concluída. Gere um código novo executando novamente; não reutilize o link antigo.')));
 });
}
