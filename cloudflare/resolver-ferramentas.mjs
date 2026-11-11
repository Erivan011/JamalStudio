import {createRequire} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
export function resolveWrangler(root){
 const require=createRequire(path.join(root,'package.json'));
 let manifest;try{manifest=require.resolve('wrangler/package.json')}catch{throw Error('Wrangler ausente. Execute novamente PUBLICAR_NO_WINDOWS.cmd para instalar as dependências locais.');}
 const local=path.relative(root,manifest);if(!local.startsWith('node_modules'+path.sep))throw Error('A ferramenta encontrada está fora da pasta deste projeto. Execute novamente PUBLICAR_NO_WINDOWS.cmd.');
 const pkg=JSON.parse(readFileSync(manifest,'utf8'));
 const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin?.wrangler;
 if(typeof bin!=='string')throw Error('A instalação do Wrangler não informou um executável válido.');
 const packageRoot=path.dirname(manifest),entry=path.resolve(packageRoot,bin),relative=path.relative(packageRoot,entry);
 if(relative.startsWith('..')||path.isAbsolute(relative)||!existsSync(entry))throw Error('O executável local do Wrangler está incompleto. Execute novamente PUBLICAR_NO_WINDOWS.cmd.');
 return entry;
}
export function validateLock(root){
 const lock=JSON.parse(readFileSync(path.join(root,'package-lock.json'),'utf8'));
 for(const [key,p] of Object.entries(lock.packages||{})){
  if(p.link||key.startsWith('../')||typeof p.resolved==='string'&&!/^https:\/\//.test(p.resolved))throw Error('O arquivo de dependências tem uma referência local inválida. Use o pacote corrigido.');
 }
 return true;
}
