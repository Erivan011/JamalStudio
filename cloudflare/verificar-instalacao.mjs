import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {resolveWrangler,validateLock} from './resolver-ferramentas.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
try{validateLock(root);const result=spawnSync(process.execPath,[resolveWrangler(root),'--version'],{cwd:root,stdio:'ignore',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});if(result.error||result.status!==0)process.exitCode=1;}catch{process.exitCode=1;}
