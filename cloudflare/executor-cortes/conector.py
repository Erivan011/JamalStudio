"""Outbound-only Jamal connector. No listening ports, tunnels or remote command execution.
Inclui Garbage Collector automático de disco para contêineres na nuvem (Hostless Cloud) e modo --once.
"""
import json,os,re,signal,shutil,subprocess,sys,threading,time,urllib.request,urllib.error,urllib.parse
from pathlib import Path

ROOT=Path(__file__).resolve().parent
EXPECTED='https://jamal-estudio-4904fc.jamalstudio.workers.dev'

class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None

OPENER=urllib.request.build_opener(NoRedirect)

def valid_url(value):
 clean=str(value or '').strip().split('?')[0].rstrip('/')
 return bool(re.fullmatch(r'https://kick\.com/jama1bieber/videos/[a-fA-F0-9-]{36}',clean))

def workdir_root():
 configured=Path(os.environ.get('JAMAL_WORKDIR','/tmp/jamal'))
 # Hostless /tmp is limited to 500 MiB; the cache mount permits 2 GiB.
 if os.name!='nt' and configured==Path('/tmp/jamal'):
  return Path('/app/.cache/jamal')
 return configured

def cleanup_stale_workspaces(active_job_id=None,max_age_sec=7*86400):
 """Remove somente checkpoints realmente antigos; tarefas retomáveis são preservadas."""
 base=workdir_root()
 if not base.exists():return
 now=time.time()
 for item in base.iterdir():
  try:
   if active_job_id and item.name==active_job_id:continue
   if item.is_dir():
    age=now-item.stat().st_mtime
    if age>max_age_sec:
     shutil.rmtree(item,ignore_errors=True)
  except OSError:
   pass

def load_config():
 origin=os.environ.get('JAMAL_ORIGIN',EXPECTED).rstrip('/')
 if origin!=EXPECTED and not re.fullmatch(r'https://[a-zA-Z0-9.-]+',origin):raise ValueError('JAMAL_ORIGIN precisa ser uma origem HTTPS sem caminho.')
 cfg={'site':origin,'deviceToken':os.environ.get('JAMAL_WORKER_TOKEN','')}
 if not re.fullmatch('[a-f0-9]{64}',cfg['deviceToken']):raise ValueError('JAMAL_WORKER_TOKEN ausente ou inválido.')
 return cfg

class Api:
 def __init__(self,cfg):self.cfg=cfg
 def request(self,path,data,extra=None,retries=4,timeout=60):
  headers={'Content-Type':'application/json','User-Agent':'JamalExecutor/2.0','X-Jamal-Device':self.cfg['deviceToken']}
  headers.update(extra or {})
  raw=json.dumps(data).encode() if isinstance(data,dict) else data
  retryable={408,425,429,500,502,503,504}
  for attempt in range(retries+1):
   req=urllib.request.Request(self.cfg['site']+path,data=raw,headers=headers,method='POST')
   try:
    with OPENER.open(req,timeout=timeout) as res:return json.load(res)
   except urllib.error.HTTPError as error:
    if error.code not in retryable:raise
    if attempt>=retries:
     try:
      detail=' '.join(error.read(800).decode('utf-8','replace').split())
      if detail:print(f'API {path} HTTP {error.code}: {detail[:500]}',flush=True)
     except Exception:pass
     raise
    try:
     retry_after=float(error.headers.get('Retry-After',''))
     delay=max(0,min(30,retry_after))
    except (TypeError,ValueError):delay=min(20,2**attempt)
    error.close();time.sleep(delay)
   except (urllib.error.URLError,TimeoutError,ConnectionError,OSError):
    if attempt>=retries:raise
    time.sleep(min(20,2**attempt))
  raise RuntimeError('A comunicação falhou após as tentativas temporárias.')
 def action(self,data,**kwargs):return self.request('/api/generator/worker',data,**kwargs)
 def upload(self,path,meta,on_progress=None):
  # A small idempotent request per part gives each transfer its own CPU budget.
  # The panel publishes metadata only after all parts have been confirmed.
  size=path.stat().st_size;part_size=196608
  headers={'Content-Type':'video/mp4','X-Jamal-File':urllib.parse.quote(json.dumps(meta)),
           'X-Jamal-Upload':'parts-v1','X-Jamal-Total-Size':str(size)}
  with path.open('rb') as source:
   index=0
   while True:
    part=source.read(part_size)
    if not part:break
    stored=self.request('/api/generator/file',part,{**headers,'X-Jamal-Part':str(index)},retries=6,timeout=45)
    if stored.get('id')!=meta['id']:raise RuntimeError('O painel não confirmou o bloco do MP4.')
    if stored.get('alreadyStored'):return stored
    if stored.get('part')!=index or stored.get('size')!=len(part):raise RuntimeError('Confirmação de bloco inválida.')
    index+=1
    if on_progress:on_progress(min(size,index*part_size),size)
  stored=self.request('/api/generator/file',b'',{**headers,'X-Jamal-Part':'complete'},retries=6,timeout=45)
  if stored.get('id')!=meta['id'] or not (stored.get('complete') or stored.get('alreadyStored')):
   raise RuntimeError('O painel não confirmou a publicação do MP4 completo.')
  return stored

def terminate(process):
 if process.poll() is not None:return
 if os.name=='nt':subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=False)
 else:
  try:os.killpg(process.pid,signal.SIGTERM)
  except ProcessLookupError:pass
 try:process.wait(timeout=10)
 except subprocess.TimeoutExpired:process.kill()

def relay_output(process,log_path):
 # A thread owns the log handle for its entire lifetime, including shutdown.
 if process.stdout is None:return
 with log_path.open('a',encoding='utf-8') as log:
  try:
   for line in process.stdout:
    log.write(line);log.flush();print('Motor Jamal: '+line.rstrip(),flush=True)
  finally:
   process.stdout.close()

def execute(api,job):
 raw_url=str(job.get('url','')).strip().split('?')[0].rstrip('/')
 if not valid_url(raw_url):raise ValueError('A tarefa não contém uma VOD permitida.')
 job['url']=raw_url
 if not re.fullmatch('[a-f0-9-]{36}',job.get('id','')):raise ValueError('ID da tarefa inválido.')
 cleanup_stale_workspaces(active_job_id=job['id'],max_age_sec=7*86400)
 folder=workdir_root()/job['id'];folder.mkdir(parents=True,exist_ok=True);job_file=folder/'job.json';job_file.write_text(json.dumps(job),encoding='utf-8')
 cancelled=threading.Event();finished=threading.Event()
 def heartbeat():
  failures=0
  while not finished.wait(8):
   try:
    try:progress=json.loads((folder/'progress.json').read_text(encoding='utf-8'))
    except (FileNotFoundError,ValueError):progress={'message':'Motor na nuvem em execução.','progress':None}
    result=api.action({'action':'progress','id':job['id'],'claim':job['claim'],'message':str(progress['message'])[:450],'progress':progress.get('progress')},retries=2,timeout=15)
    if not result.get('active'):cancelled.set();return
    failures=0
   except urllib.error.HTTPError as error:
    if error.code in (401,403,409):cancelled.set();return
    failures+=1
   except Exception:failures+=1
   if failures>=3:
    print('Sinal do painel instável; mantendo a análise e tentando renovar a conexão.',flush=True);failures=0
 thread=threading.Thread(target=heartbeat,daemon=True);thread.start();process=None;output_thread=None;completed=False;transient_err=False
 try:
  kwargs={'creationflags':subprocess.CREATE_NEW_PROCESS_GROUP} if os.name=='nt' else {'start_new_session':True}
  process=subprocess.Popen([sys.executable,'-u',str(ROOT/'runner.py'),str(job_file)],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',bufsize=1,**kwargs)
  output_thread=threading.Thread(target=relay_output,args=(process,folder/'execucao.log'),daemon=True);output_thread.start()
  while process.poll() is None:
   if cancelled.wait(.5):terminate(process);raise RuntimeError('Tarefa interrompida: cancelamento, conexão revogada ou comunicação indisponível.')
  output_thread.join(timeout=3)
  if process.returncode:raise RuntimeError('O detector falhou. Confira execucao.log na pasta da tarefa.')
  clips=json.loads((folder/'results.json').read_text(encoding='utf-8'))['clips']
  for i,clip in enumerate(clips):
   if cancelled.is_set():raise RuntimeError('Tarefa interrompida antes do envio.')
   path=Path(clip.pop('path')).resolve()
   if folder.resolve() not in path.parents or path.suffix.lower()!='.mp4':raise ValueError('Arquivo gerado inválido.')
   if not 100<=path.stat().st_size<=25*1024*1024:raise ValueError('Arquivo fora do limite permitido.')
   meta={**clip,'jobId':job['id'],'claim':job['claim']}
   api.action({'action':'progress','id':job['id'],'claim':job['claim'],'message':f'Enviando vídeo Full HD {i+1} de {len(clips)} para o painel.','progress':i/max(1,len(clips))*100})
   def upload_progress(sent,total):
    temp=folder/'progress.tmp'
    temp.write_text(json.dumps({'message':f'Enviando vídeo Full HD {i+1} de {len(clips)}: {sent/total*100:.1f}% confirmado no painel.','progress':(i+sent/total)/max(1,len(clips))*100},ensure_ascii=False),encoding='utf-8')
    temp.replace(folder/'progress.json')
   stored=api.upload(path,meta,upload_progress)
   if stored.get('id')!=clip['id']:
    raise RuntimeError('O painel não confirmou o armazenamento do MP4.')
  if cancelled.is_set():raise RuntimeError('Tarefa interrompida.')
  result=api.action({'action':'finish','id':job['id'],'claim':job['claim'],'ok':True,'message':f'{len(clips)} cortes Full HD validados enviados. Revise antes de publicar.' if clips else 'Análise concluída sem cortes aprovados. Nenhum MP4 foi enviado.'})
  if not result.get('ok'):raise RuntimeError('O painel não confirmou a conclusão da tarefa.')
  completed=True
 except KeyboardInterrupt:
  if process:terminate(process)
  if output_thread:output_thread.join(timeout=2)
  try:
   api.action({'action':'retry','id':job['id'],'claim':job['claim'],'message':'Executor interrompido pela plataforma; tarefa devolvida à fila para retomada.'},retries=1,timeout=8)
   print('Tarefa devolvida à fila após interrupção do executor.',flush=True)
  except Exception as retry_error:
   print('Não foi possível devolver a tarefa à fila antes do encerramento:',str(retry_error),flush=True)
  raise
 except Exception as error:
  if process:terminate(process)
  if output_thread:output_thread.join(timeout=2)
  transient_err=(isinstance(error,urllib.error.HTTPError) and error.code in (408,425,429,500,502,503,504)) or isinstance(error,(urllib.error.URLError,TimeoutError,ConnectionError,OSError))
  if transient_err:
   print('Comunicação temporariamente indisponível; a tarefa será retomada sem ser marcada como falha:',str(error))
   try:
    result=api.action({'action':'retry','id':job['id'],'claim':job['claim'],'message':'Falha temporária de comunicação; tarefa devolvida à fila com checkpoints preservados.'},retries=1,timeout=8)
    if result.get('ok'):print('Tarefa devolvida à fila para retomar do último checkpoint.',flush=True)
   except Exception as retry_error:
    print('O painel não confirmou a devolução à fila; a concessão expirará e permitirá nova tentativa:',str(retry_error),flush=True)
  else:
   try:api.action({'action':'finish','id':job['id'],'claim':job['claim'],'ok':False,'message':str(error)[:450]})
   except Exception:pass
   print('Tarefa não concluída:',str(error))
 finally:
  finished.set();thread.join(timeout=2)
  # Limpa a pasta se concluiu ou se falhou definitivamente (evita vazamento de disco na Hostless Cloud)
  if completed and (output_thread is None or not output_thread.is_alive()):
   shutil.rmtree(folder,ignore_errors=True)

def main():
 once='--once' in sys.argv
 cfg=load_config();api=Api(cfg)
 cleanup_stale_workspaces()
 print('JAMAL — Executor privado Full HD na nuvem (Hostless 1024 MB). Aguardando tarefas do painel.')
 while True:
  try:
   reply=api.action({'action':'poll'});job=reply.get('job')
   if job:
    print('Processando tarefa',job['id'])
    execute(api,job)
    if once:return
   else:
    if once:return
    time.sleep(5)
  except urllib.error.HTTPError as error:
   if error.code in (401,403):
    detail='sem detalhe'
    try:
     payload=error.read(4096).decode('utf-8','replace')
     try:
      parsed=json.loads(payload);value=parsed.get('error') or parsed.get('message')
      if isinstance(value,str):detail=' '.join(value.split())[:180]
     except ValueError:
      code=re.search(r'(?i)(?:error code|code)\\s*[:#]?\\s*(\\d{4})',payload)
      title=re.search(r'(?is)<title[^>]*>(.*?)</title>',payload)
      if code:detail='código '+code.group(1)
      elif title:detail=' '.join(re.sub(r'<[^>]+>',' ',title.group(1)).split())[:120]
    except Exception:pass
    print(f'Painel recusou a conexão (HTTP {error.code}; servidor={error.headers.get("server","-")}; desafio={error.headers.get("cf-mitigated","-")}; cf-ray={error.headers.get("cf-ray","-")}; resposta={detail}).');time.sleep(15);continue
   print('Servidor indisponível. Nova tentativa em 15s.');time.sleep(15)
  except KeyboardInterrupt:print('Executor encerrado.');return
  except Exception:print('Comunicação interrompida. Nova tentativa em 15s.');time.sleep(15)

def shutdown(signum,frame):
 print(f'Encerramento solicitado ao executor: {signal.Signals(signum).name}. Preservando a tarefa para retomada.',flush=True)
 raise KeyboardInterrupt

if __name__=='__main__':
 signal.signal(signal.SIGTERM,shutdown)
 try:main()
 except KeyboardInterrupt:pass
 except Exception as error:print(str(error));sys.exit(1)


