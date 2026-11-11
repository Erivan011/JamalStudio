import {readFile,writeFile,copyFile,readdir} from 'node:fs/promises';
import path from 'node:path';
const WORKER='jamal-estudio-4904fc',EMPTY='00000000-0000-4000-8000-000000000000';
const uuid=v=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v)&&v!==EMPTY;
const account=v=>typeof v==='string'&&/^[a-f\d]{32}$/i.test(v);
const json=async p=>JSON.parse((await readFile(p,'utf8')).replace(/^\uFEFF/,''));
export function validConfig(c){return c?.name===WORKER&&account(c.account_id)&&uuid(c.d1_databases?.find(d=>d.binding==='DB')?.database_id);}
export async function recoverFrom(folder){
 try{const c=await json(path.join(folder,'wrangler.json'));if(validConfig(c))return c;}catch{}
 try{const r=await json(path.join(folder,'.deploy','instalado.json')),b=await json(path.join(folder,'.deploy','bootstrap.json'));
  if(r.name!==WORKER||b.name!==r.name||!uuid(r.database)||!account(b.account_id))return null;
  return {name:r.name,account_id:b.account_id,d1_databases:[{binding:'DB',database_name:r.name,database_id:r.database}]};
 }catch{return null;}
}
export async function ensurePublishedConfig(root){
 const file=path.join(root,'wrangler.json'),current=await json(file);if(validConfig(current))return current;
 if(current.name!==WORKER&&current.name!=='jamal-estudio')throw Error('Esta pasta identifica outro Worker. Nada foi alterado.');
 const candidates=[],direct=await recoverFrom(root);if(direct)candidates.push(direct);
 if(!candidates.length){let seen=0;
  async function scan(dir,depth){if(depth>3||seen++>1500)return;const found=await recoverFrom(dir);if(found)candidates.push(found);if(depth===3)return;let entries;try{entries=await readdir(dir,{withFileTypes:true});}catch{return;}for(const e of entries)if(e.isDirectory()&&!e.isSymbolicLink()&&!e.name.startsWith('.')&&!['node_modules','AppData','Windows','Program Files','Program Files (x86)'].includes(e.name))await scan(path.join(dir,e.name),depth+1);}
  await scan(path.dirname(path.dirname(root)),0);
 }
 const unique=new Map(candidates.map(c=>[c.account_id+':'+c.d1_databases.find(d=>d.binding==='DB').database_id,c]));
 if(unique.size===0)throw Error('Modelo detectado. Não encontrei os registros nas pastas próximas. Envie .deploy/instalado.json e .deploy/bootstrap.json da pasta que publicou o painel. Não execute PUBLICAR para recuperar.');
 if(unique.size!==1)throw Error('Encontrei bases diferentes para este Worker. Nada foi alterado; execute na pasta original.');
 const selected=[...unique.values()][0],db=selected.d1_databases.find(d=>d.binding==='DB');
 const restored={...current,name:WORKER,account_id:selected.account_id,d1_databases:current.d1_databases.map(d=>d.binding==='DB'?{...d,database_name:db.database_name,database_id:db.database_id}:d)};
 if(!validConfig(restored))throw Error('Registros incompletos. Nada foi alterado.');
 await copyFile(file,file+'.antes-recuperacao-'+Date.now()+'.bak');await writeFile(file,JSON.stringify(restored,null,2)+'\n');
 console.log('Configuração da publicação recuperada; modelo anterior guardado em backup.');return restored;
}
