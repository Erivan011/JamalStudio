import {spawn} from 'node:child_process';
import {loginChrome} from './login-chrome.mjs';
import {confirmedPassword} from './senha-terminal.mjs';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {randomBytes,pbkdf2Sync,createHash} from 'node:crypto';
import readline from 'node:readline';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolveWrangler,validateLock} from './resolver-ferramentas.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));process.chdir(root);
let wrangler;
async function run(args,{capture=false,input}={}){return new Promise((resolve,reject)=>{const p=spawn(process.execPath,[wrangler,...args],{cwd:root,stdio:[input?'pipe':'inherit',capture?'pipe':'inherit',capture?'pipe':'inherit'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});let out='',errors='';if(capture){p.stdout.on('data',c=>{out+=c});p.stderr.on('data',c=>{errors+=c})}if(input)p.stdin.end(input);p.on('error',reject);p.on('close',code=>{if(code){if(errors)console.error(errors);reject(Error('A etapa da Cloudflare falhou. Confira a mensagem acima e execute novamente.'));}else resolve(out)})})}
async function question(label){const rl=readline.createInterface({input:process.stdin,output:process.stdout});try{return await new Promise(resolve=>rl.question(label,resolve))}finally{rl.close()}}
async function configureOwner(){const email=String(await question('Seu e-mail para entrar no painel: ')).trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error('E-mail inválido.');const pass=await confirmedPassword();const salt=randomBytes(16);return {JAMAL_OWNER_EMAIL:email,JAMAL_OWNER_CREDENTIAL:'pbkdf2-sha256$100000$'+salt.toString('hex')+'$'+pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex')}}
try{
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Instale o Node.js 22 ou superior e abra novamente.');
 validateLock(root);wrangler=resolveWrangler(root);await access(wrangler);await access('dist/index.html');await access('dist-worker/index.js');
 const manifest=JSON.parse(await readFile('integridade.json','utf8'));for(const [file,expected] of Object.entries(manifest)){const actual=createHash('sha256').update(await readFile(file)).digest('hex');if(actual!==expected)throw Error('Os arquivos compilados foram alterados. Recompile e atualize a integridade antes de publicar.');}
 console.log('\nJAMAL — Publicação na sua conta Cloudflare\nO PC autoriza e envia os arquivos. Depois o painel roda na nuvem.\nNão ativa R2, servidor de vídeo ou plano pago.\n');
 await loginChrome(wrangler,root);
 const identity=JSON.parse(await run(['whoami','--json'],{capture:true}));const accounts=identity.accounts;if(!Array.isArray(accounts)||!accounts.length)throw Error('A Cloudflare não informou uma conta disponível.');
 let config=JSON.parse(await readFile('wrangler.json','utf8'));if(!config.account_id){if(accounts.length===1)config.account_id=accounts[0].id;else{console.log('Escolha a conta da publicação:');accounts.forEach((a,i)=>console.log(`${i+1}. ${a.name}`));const selected=Number(await question('Número da conta: '))-1;if(!Number.isInteger(selected)||!accounts[selected])throw Error('Conta não selecionada.');config.account_id=accounts[selected].id;}await writeFile('wrangler.json',JSON.stringify(config,null,2)+'\n');}else if(!accounts.some(a=>a.id===config.account_id))throw Error('O login atual não tem acesso à conta desta instalação.');await mkdir('.deploy',{recursive:true});let installed=false;try{await access('.deploy/instalado.json');installed=true}catch{}
 if(config.d1_databases[0].database_id==='00000000-0000-4000-8000-000000000000'){
  if(config.name==='jamal-estudio')config.name='jamal-estudio-'+randomBytes(3).toString('hex');config.d1_databases[0].database_name=config.name;await writeFile('wrangler.json',JSON.stringify(config,null,2)+'\n');
  const bootstrap={name:config.name,account_id:config.account_id,compatibility_date:config.compatibility_date};await writeFile('.deploy/bootstrap.json',JSON.stringify(bootstrap));
  console.log('Criando a base privada do painel…');
  const list=JSON.parse(await run(['d1','list','--json','--config','.deploy/bootstrap.json'],{capture:true}));const existing=Array.isArray(list)?list.find(d=>d.name===config.name):null;
  const output=existing?String(existing.uuid||existing.id||''):await run(['d1','create',config.name,'--config','.deploy/bootstrap.json','--update-config=false'],{capture:true});
  const id=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(output)?.[0];if(!id)throw Error('A criação não informou o identificador da base. Confira sua conta antes de tentar criar novamente.');config.d1_databases[0].database_id=id;await writeFile('wrangler.json',JSON.stringify(config,null,2)+'\n');
 }
 await run(['d1','migrations','apply','DB','--remote']);
 const reset=process.argv.includes('--reset-login');let owner;if(!installed||reset)owner=await configureOwner();
 console.log('Publicando o aplicativo…');await run(['deploy','--no-bundle']);
 if(owner){const secrets={...owner,...(!installed?{JAMAL_ENCRYPTION_KEY:randomBytes(32).toString('hex'),JAMAL_CLOUD_TOKEN:randomBytes(32).toString('hex'),JAMAL_METRICS_TOKEN:randomBytes(32).toString('hex')}:{})};console.log('Salvando o acesso privado na hospedagem…');await run(['secret','bulk'],{input:JSON.stringify(secrets)});}
 await writeFile('.deploy/instalado.json',JSON.stringify({name:config.name,database:config.d1_databases[0].database_id,installedAt:new Date().toISOString()},null,2));
 console.log('\nPUBLICAÇÃO CONCLUÍDA. Abra o link workers.dev mostrado pela Cloudflare.\n1. Entre com o e-mail e a senha que acabou de criar.\n2. Clique em Conectar Metricool e aprove a leitura da sua conta.\n3. Clique em Buscar métricas agora. Confira o resultado por rede.\nA coleta será repetida a cada 5 minutos, mesmo com este PC desligado.\nO executor dos cortes continua aguardando hospedagem própria.');
}catch(e){console.error('\nPublicação interrompida: '+e.message);process.exitCode=1}
