import {build} from 'esbuild';
await build({entryPoints:['worker/index.ts'],outfile:'dist-worker/index.js',bundle:true,format:'esm',platform:'neutral',target:'es2022',minify:true,external:['cloudflare:workers','node:async_hooks','node:buffer'],define:{'process.env.NODE_ENV':'"production"'},alias:{'@':process.cwd()}});

import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const files=[];async function scan(dir){for(const e of await readdir(dir,{withFileTypes:true})){const path=dir+'/'+e.name;if(e.isDirectory())await scan(path);else files.push(path)}}
await scan('dist');await scan('dist-worker');const integrity={};for(const p of files.sort())integrity[p]=createHash('sha256').update(await readFile(p)).digest('hex');await writeFile('integridade.json',JSON.stringify(integrity,null,2)+'\n');

