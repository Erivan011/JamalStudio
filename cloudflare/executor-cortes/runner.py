"""Executes only the bundled detector and FFmpeg; no shell or arbitrary remote commands.
Otimizado para Hostless Cloud (1024 MB RAM) + Máquina de Estados V11 (Anti-Espectador & Anti-Lobby):
1) Bloqueia qualquer kill/vitória enquanto o jogador estiver morto telando outra pessoa (DEAD_SPECTATING).
2) Trava o início do corte (match_floor) para NUNCA incluir partes antes de a partida começar (Lobby / Ilha de Espera / Ônibus).
3) Enquadra o início do corte onde o tiroteio começa (smart_combat_start) e exporta em Full HD 1080p (<450 MB RAM, <24 MB).
"""
import gc,sys,json,os,re,subprocess,uuid
from pathlib import Path

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'engine'))
job_path=Path(sys.argv[1]);folder=job_path.parent;job=json.loads(job_path.read_text(encoding='utf-8'))

def status(message,progress=None):
 temp=folder/'progress.tmp'
 temp.write_text(json.dumps({'message':message,'progress':progress},ensure_ascii=False),encoding='utf-8')
 temp.replace(folder/'progress.json')

def stop_child(process):
 if process.poll() is None:
  process.terminate()
  try:process.wait(timeout=5)
  except subprocess.TimeoutExpired:process.kill();process.wait()

def run_media_stage(command,log_path,label,duration,pct=None,stall_seconds=180,total_seconds=900):
 """Watch actual media timestamps, including when FFmpeg is alive but stuck."""
 import queue,threading,time
 messages=queue.Queue();started=time.monotonic();advanced=started;last_sec=0.0;reported=started
 print(f'[VIDEO] {label}: iniciando (prazo {total_seconds:g}s).',flush=True)
 with log_path.open('w',encoding='utf-8') as error_log:
  process=subprocess.Popen(command,stdout=subprocess.PIPE,stderr=error_log,text=True,bufsize=1)
  def relay():
   try:
    for line in process.stdout:messages.put(line.strip())
   finally:
    process.stdout.close();messages.put(None)
  reader=threading.Thread(target=relay,daemon=True);reader.start()
  try:
   while True:
    now=time.monotonic()
    if now-started>total_seconds:raise RuntimeError(f'{label}: prazo de {total_seconds:g}s excedido; nenhum arquivo parcial será enviado.')
    if now-advanced>stall_seconds:raise RuntimeError(f'{label}: sem avanço de vídeo por {stall_seconds:g}s; nenhum arquivo parcial será enviado.')
    try:line=messages.get(timeout=1)
    except queue.Empty:continue
    if line is None:break
    key,_,value=line.partition('=')
    if key=='out_time_us':
     try:sec=max(0,float(value)/1_000_000)
     except ValueError:continue
     if sec>last_sec:last_sec=sec;advanced=now
     if now-reported>=10:
      message=f'{label}: {min(100,100*sec/max(1,duration)):.1f}% | {sec:.1f}/{duration:.1f}s de vídeo.'
      status(message,pct);print('[VIDEO] '+message,flush=True);reported=now
   code=process.wait(timeout=10)
   if code:
    error_log.flush()
    with log_path.open('rb') as details:
     details.seek(max(0,log_path.stat().st_size-2000));tail=details.read().decode('utf-8','replace')
    print(f'[VIDEO] {label}: FFmpeg código {code}. {tail}',flush=True)
    raise RuntimeError(f'{label}: FFmpeg falhou (código {code}); detalhes nos logs do executor.')
   print(f'[VIDEO] {label}: processamento concluído.',flush=True)
  finally:
   stop_child(process);reader.join(timeout=2)

def download_hd_section(engine,url,work_folder,start,end,quality,tag,pct=None):
 """Seek the HLS before decoding; one decoder/encoder thread, bounded wait."""
 duration=end-start
 if duration<=0:raise ValueError('Intervalo de vídeo inválido.')
 target=work_folder/f'fonte_{tag}.mp4';partial=work_folder/f'fonte_{tag}.partial.mp4'
 partial.unlink(missing_ok=True)
 command=[sys.executable,'-m','yt_dlp','--no-playlist','--no-warnings','--skip-download',
          '--socket-timeout','20','--retries','2','--extractor-retries','2',
          '-f',f'best[height<={quality}]/best','--dump-single-json',url]
 print(f'[VIDEO] Obtendo fonte do trecho {tag} ({start:.1f}–{end:.1f}s).',flush=True)
 try:
  metadata=subprocess.run(command,capture_output=True,text=True,timeout=90,check=False)
 except subprocess.TimeoutExpired:
  raise RuntimeError('A fonte Kick não respondeu em 90s ao preparar o trecho.') from None
 if metadata.returncode:raise RuntimeError(f'Não foi possível obter a fonte Kick (yt-dlp código {metadata.returncode}).')
 info=json.loads(metadata.stdout);source=info.get('url','')
 if not source.startswith(('https://','http://')):raise RuntimeError('Fonte do trecho inválida.')
 headers=''.join(f'{k}: {v}\r\n' for k,v in (info.get('http_headers') or {}).items()
                 if '\r' not in str(k)+str(v) and '\n' not in str(k)+str(v))
 command=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',
          '-threads','1','-filter_threads','1','-rw_timeout','30000000']
 if headers:command+=['-headers',headers]
 command+=['-ss',str(start),'-i',source,'-t',str(duration),'-map','0:v:0','-map','0:a:0?',
           '-c:v','libx264','-threads','1','-preset','ultrafast','-crf','18',
           '-c:a','aac','-b:a','128k','-progress','pipe:1','-stats_period','5',
           '-movflags','+faststart',str(partial)]
 try:
  run_media_stage(command,work_folder/f'{tag}.download.log','Baixando trecho original',duration,pct,
                  total_seconds=max(300,min(1200,duration*15)))
  actual=engine.probe(partial)[0]
  if abs(actual-duration)>2:raise RuntimeError(f'Trecho incompleto: esperado {duration:.1f}s, recebido {actual:.1f}s.')
  partial.replace(target)
  return target
 finally:partial.unlink(missing_ok=True)

def download_analysis_proxy(engine,url,work_folder,max_mb=320,stall_seconds=180):
 """Stream the VOD into a bounded OCR proxy; never stage the full HLS download."""
 import yt_dlp,queue,threading,time
 proxy=work_folder/'scan_cloud_v1.mp4'
 marker=work_folder/'scan_cloud_v1.json'
 partial=work_folder/'scan_cloud_v1.partial.mp4'
 if proxy.is_file() and marker.is_file():
  try:
   saved=json.loads(marker.read_text(encoding='utf-8'))
   if saved.get('url')==url and saved.get('size')==proxy.stat().st_size:
    duration=engine.probe(proxy)[0]
    if duration>=saved['duration']-2:
     status('Retomando análise a partir do vídeo reduzido em cache.')
     return proxy
  except (ValueError,KeyError,OSError):pass
 # These are analysis files owned by this task, not exported clips.
 for old in work_folder.glob('scan_v6.*'):
  if old.is_file():old.unlink()
 proxy.unlink(missing_ok=True);marker.unlink(missing_ok=True);partial.unlink(missing_ok=True)
 with yt_dlp.YoutubeDL({'format':'best[height<=480]/bestvideo[height<=480]/best',
                       'quiet':True,'no_warnings':True,'noplaylist':True}) as dlp:
  info=dlp.extract_info(url,download=False)
 source=info.get('url','')
 if not source.startswith(('https://','http://')):raise RuntimeError('A fonte não retornou uma transmissão de vídeo válida.')
 duration=float(info.get('duration') or 0)
 if duration<=0:raise RuntimeError('A fonte não informou a duração da gravação.')
 # Reserve headroom for the MP4 index and bitrate bursts within the cache mount.
 rate=max(8,min(800,int(max_mb*1024*1024*8/duration*.85/1000)))
 http_headers=''.join(f'{k}: {v}\r\n' for k,v in (info.get('http_headers') or {}).items()
                      if '\r' not in str(k)+str(v) and '\n' not in str(k)+str(v))
 command=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',
          '-threads','1','-filter_threads','1','-rw_timeout','30000000',
          '-reconnect','1','-reconnect_streamed','1','-reconnect_delay_max','5']
 if http_headers:command+=['-headers',http_headers]
 command+=['-i',source,'-map','0:v:0','-an','-vf','fps=3,scale=640:-2',
           '-c:v','libx264','-threads','1','-preset','ultrafast','-crf','18','-maxrate',f'{rate}k',
           '-bufsize',f'{rate*2}k','-pix_fmt','yuv420p','-progress','pipe:1','-stats_period','10',
           '-movflags','+faststart',str(partial)]
 status('Preparando vídeo reduzido para o OCR, sem baixar a gravação completa.')
 print(f'[PROXY] Iniciando preparação de {duration:.0f} s, limite {max_mb} MB, 640 px e 3 quadros/s.',flush=True)
 process=None;reader=None
 try:
  process=subprocess.Popen(command,stdout=subprocess.PIPE,text=True,bufsize=1)
  messages=queue.Queue()
  def read_progress():
   try:
    for line in process.stdout:messages.put(line.strip())
   finally:
    process.stdout.close();messages.put(None)
  reader=threading.Thread(target=read_progress,daemon=True);reader.start()
  advanced=time.monotonic();last_sec=-1.0;last_report=0.0
  while True:
   try:line=messages.get(timeout=1)
   except queue.Empty:
    if time.monotonic()-advanced>stall_seconds:
     raise RuntimeError(f'Preparação sem avanço de vídeo por {stall_seconds:g} segundos. Confira os logs da fonte; nenhum clipe foi marcado como pronto.')
    continue
   if line is None:break
   key,_,value=line.partition('=')
   if key=='out_time_us':
    try:sec=max(0,float(value)/1_000_000)
    except ValueError:continue
    now=time.monotonic()
    if sec>last_sec:advanced=now;last_sec=sec
    if now-last_report>=10:
     pct=min(99.9,100*sec/duration)
     mb=partial.stat().st_size/1024/1024 if partial.exists() else 0
     message=f'Preparando análise: {pct:.1f}% | {sec:.0f}/{duration:.0f} s | {mb:.1f} MB.'
     status(message,pct);print('[PROXY] '+message,flush=True);last_report=now
    if partial.exists() and partial.stat().st_size>max_mb*1024*1024:
     raise RuntimeError('O vídeo de análise ultrapassou o orçamento de disco durante a preparação.')
  code=process.wait(timeout=30)
  if code:raise RuntimeError(f'FFmpeg não concluiu o vídeo de análise (código {code}). Confira os logs da fonte.')
  actual=engine.probe(partial)[0]
  if actual<duration-2:raise RuntimeError('O vídeo de análise ficou incompleto; a tarefa não será tratada como concluída.')
  if partial.stat().st_size>max_mb*1024*1024:raise RuntimeError('O vídeo de análise ultrapassou o orçamento de disco.')
  partial.replace(proxy)
  marker.write_text(json.dumps({'url':url,'duration':duration,'size':proxy.stat().st_size}),encoding='utf-8')
  return proxy
 except BaseException:
  if process is not None and process.poll() is None:
   process.terminate()
   try:process.wait(timeout=5)
   except subprocess.TimeoutExpired:process.kill();process.wait()
  if reader is not None:reader.join(timeout=2)
  partial.unlink(missing_ok=True)
  raise

def render_cloud_1080p(engine, raw_src, out_path, cfg, fmt_mode='vertical', max_mb=23.5, headline='MELHOR MOMENTO'):
 """Renderiza em Full HD 1080p dentro do orcamento de 1024 MB de RAM da Hostless Cloud e abaixo de 24 MB."""
 dur,w,h,audio=engine.probe(raw_src)
 import cv2,numpy as np
 headline=str(headline or 'MELHOR MOMENTO').strip().upper()[:64]
 overlay_path=out_path.with_name(out_path.stem+'.titulo.png')
 canvas_w,canvas_h=(1080,1920) if fmt_mode=='vertical' else (1920,1080)
 layer=np.zeros((canvas_h,canvas_w,4),dtype=np.uint8)
 left,top,right,bottom=(48,90,1032,178) if fmt_mode=='vertical' else (72,64,1848,150)
 cv2.rectangle(layer,(left,top),(right,bottom),(10,14,26,220),-1,cv2.LINE_AA)
 cv2.rectangle(layer,(left,top),(left+10,bottom),(40,210,255,255),-1)
 font=cv2.FONT_HERSHEY_DUPLEX;scale=1.25 if fmt_mode=='vertical' else 1.55
 while cv2.getTextSize(headline,font,scale,2)[0][0]>right-left-58 and scale>.55:scale-=.05
 text_size=cv2.getTextSize(headline,font,scale,2)[0]
 text_x=left+32;text_y=top+(bottom-top+text_size[1])//2-3
 cv2.putText(layer,headline,(text_x+2,text_y+2),font,scale,(0,0,0,255),5,cv2.LINE_AA)
 cv2.putText(layer,headline,(text_x,text_y),font,scale,(248,252,255,255),2,cv2.LINE_AA)
 if not cv2.imwrite(str(overlay_path),layer):raise RuntimeError('Não foi possível criar a faixa de título.')
 banner_len=float(cfg.get('banner_segundos',3.0)) if fmt_mode=='vertical' and engine.BANNER.is_file() else 0.0
 total_len=max(1.0,dur+banner_len)
 fps=int(cfg.get('fps_saida',30))
 total_kbits=max_mb*8192.0
 audio_kbps=128.0
 video_max_kbps=max(1100,min(4800,int((total_kbits/total_len)-audio_kbps)))
 bufsize_kbps=video_max_kbps*2

 if fmt_mode=='vertical' and engine.BANNER.is_file():
  fade=0.35
  offset=max(0.1,dur-fade)
  game_v=(
   f'[0:v]split=2[bgsrc][fgsrc];'
   f'[bgsrc]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,'
   f'boxblur=8:1,scale=1080:1920:flags=bicubic[bg];'
   f'[fgsrc]scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos[fg];'
   f'[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps={fps},format=yuv420p,'
   f'settb=expr=1/{fps},setpts=N,fade=t=out:st={offset:.3f}:d={fade}[game];'
   f'[1:v]scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos,'
   f'pad=1080:1920:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps},'
   f'trim=duration={banner_len:.3f},format=yuv420p,'
   f'settb=expr=1/{fps},setpts=N,fade=t=in:st=0:d={fade}[outro];'
   f'[game][outro]concat=n=2:v=1:a=0[v];'
   f'[2:v]format=rgba[title];[v][title]overlay=0:0:format=auto[vout];'
  )
  if audio:
   audio_filter=(f'[0:a]aresample=async=1:first_pts=0,'
                 f'afade=t=out:st={offset:.3f}:d={fade},apad=whole_dur={total_len:.3f}[a]')
   inputs=['-i',str(raw_src),'-loop','1','-framerate',str(fps),'-t',str(banner_len+0.6),'-i',str(engine.BANNER),'-loop','1','-framerate',str(fps),'-t',str(total_len),'-i',str(overlay_path)]
  else:
   audio_filter=f'[3:a]atrim=duration={total_len:.3f},asetpts=PTS-STARTPTS[a]'
   inputs=['-i',str(raw_src),'-loop','1','-framerate',str(fps),'-t',str(banner_len+0.6),'-i',str(engine.BANNER),'-loop','1','-framerate',str(fps),'-t',str(total_len),'-i',str(overlay_path),'-f','lavfi','-t',str(total_len),'-i','anullsrc=r=48000:cl=stereo']
  cmd=[
   'ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',
   '-threads','1','-filter_threads','1','-filter_complex_threads','1',
   *inputs,
   '-filter_complex',game_v+audio_filter,
   '-map','[vout]','-map','[a]','-t',f'{total_len:.3f}',
   '-c:v','libx264','-preset','veryfast','-crf','21',
   '-maxrate',f'{video_max_kbps}k','-bufsize',f'{bufsize_kbps}k',
   '-x264-params','rc-lookahead=10:ref=2:bframes=2:threads=1',
   '-pix_fmt','yuv420p','-r',str(fps),
   '-c:a','aac','-b:a','128k','-movflags','+faststart',str(out_path)
  ]
 else:
  vf=f'scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps},format=yuv420p'
  cmd=[
   'ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',
   '-threads','1','-filter_threads','1',
   '-i',str(raw_src),'-loop','1','-framerate',str(fps),'-t',str(total_len),'-i',str(overlay_path),
   '-filter_complex',f'[0:v]{vf}[base];[1:v]format=rgba[title];[base][title]overlay=0:0:format=auto[vout]',
   '-map','[vout]','-map','0:a:0?',
   '-c:v','libx264','-preset','veryfast','-crf','21',
   '-maxrate',f'{video_max_kbps}k','-bufsize',f'{bufsize_kbps}k',
   '-x264-params','rc-lookahead=10:ref=2:bframes=2:threads=1',
   '-pix_fmt','yuv420p','-r',str(fps),
   '-c:a','aac','-b:a','128k','-movflags','+faststart',str(out_path)
  ]
 cmd[-1:-1]=['-progress','pipe:1','-stats_period','5']
 run_media_stage(cmd,out_path.with_suffix('.render.log'),'Renderizando Full HD',total_len,
                 total_seconds=max(300,min(1800,total_len*20)))
 overlay_path.unlink(missing_ok=True)
 if out_path.stat().st_size>min(24.8,max_mb*1.01)*1024*1024:
  tight_kbps=max(800,int(video_max_kbps*0.72))
  reencoded=out_path.with_suffix('.reencode.mp4')
  recompress=[
   'ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-threads','1',
   '-i',str(out_path),'-c:v','libx264','-preset','veryfast',
   '-b:v',f'{tight_kbps}k','-maxrate',f'{tight_kbps}k','-bufsize',f'{tight_kbps*2}k',
   '-x264-params','rc-lookahead=8:ref=1:threads=1',
   '-c:a','aac','-b:a','96k','-movflags','+faststart',str(reencoded)
  ]
  recompress[-1:-1]=['-progress','pipe:1','-stats_period','5']
  try:
   run_media_stage(recompress,out_path.with_suffix('.reencode.log'),'Ajustando tamanho Full HD',total_len,
                   total_seconds=max(300,min(1800,total_len*20)))
   reencoded.replace(out_path)
  finally:reencoded.unlink(missing_ok=True)

try:
 results_file=folder/'results.json';assets=[];reused=False;policy='approved-results-v12-title-caption-editor'
 if results_file.exists():
  try:
   saved=json.loads(results_file.read_text(encoding='utf-8'));candidate_assets=saved['clips'] if saved.get('policy')==policy else None
   if isinstance(candidate_assets,list) and all(folder.resolve() in Path(item['path']).resolve().parents and Path(item['path']).suffix.lower()=='.mp4' and Path(item['path']).is_file() for item in candidate_assets):
    assets=candidate_assets;reused=True
  except (KeyError,TypeError,ValueError,OSError):assets=[];reused=False
 if reused:status(f'Retomando envio: {len(assets)} candidatos em Full HD já exportados.',100)
 if not reused:
  import jamal_v6 as engine
  import detector_local
  import motion_highlights
  import hd_validation
  engine.tools_ok(True)
  opts=job.get('options') or {}
  cfg=engine.read_config()
  cfg['max_clipes_por_live']=int(opts.get('maxClips',12))
  # Preserve the clips already in the panel. Share the remaining free
  # storage across this job's requested slots while keeping 1080p output.
  remaining_mb=float(job.get('remainingMediaBytes',300*1024*1024))/1024/1024
  render_budget_mb=min(23.5,max(1.0,(remaining_mb-1)/max(1,cfg['max_clipes_por_live'])*.95))
  if render_budget_mb<5.0:raise RuntimeError('Espaço insuficiente para manter os clipes anteriores e novos em Full HD. Libere espaço antes de analisar outra live.')
  cfg['qualidade_analise']=480
  # O contador de eliminações permanece no HUD; 1,5 s entre amostras mantém
  # três confirmações sem obrigar o OCR a varrer a VOD em 960 px.
  cfg['largura_scan']=640
  cfg['intervalo_local_seg']=1.5
  cfg['processos_ocr']=1
  target_quality=1080 if str(opts.get('quality',os.environ.get('JAMAL_RENDER_QUALITY','1080'))).startswith('1080') else 720
  fmt_mode=str(opts.get('format',os.environ.get('JAMAL_RENDER_FORMAT','vertical'))).lower()
  if fmt_mode not in ('vertical','horizontal'):fmt_mode='vertical'
  cfg['qualidade_render']=target_quality

  src=download_analysis_proxy(engine,job['url'],folder)
  duration,*_=engine.probe(src)
  status('Analisando HUD com filtro Anti-Lobby e Anti-Modo Espectador (HUD2 V13).')
  original_say=engine.say
  def report(message,level='INFO'):
   original_say(message,level)
   if 'http' not in str(message).lower():status(str(message)[-350:])
  engine.say=report
  # O áudio nunca confirma uma eliminação. Decodificar a faixa inteira de uma
  # VOD de duas horas consome tempo e CPU do worker sem melhorar a validação
  # do HUD; a análise em nuvem usa somente eventos confirmados pelo detector.
  import numpy as np
  db=np.zeros(int(duration)+1,dtype=np.float32);flux=np.zeros(int(duration)+1,dtype=np.float32)

  events,_=engine.scan_events(src,duration,db,flux,folder,cfg)
  approved,review,extra=engine.build_clips(events,duration,cfg)
  status('Conferindo movimentação ligada a abates ou vitórias confirmados; sem exportar movimento isolado.')
  try:
   movement=motion_highlights.scan(engine,src,duration,folder,cfg,excluded=approved+review+extra)
  except Exception as error:
   engine.say(f'Movimentação indisponível nesta análise ({type(error).__name__}); mantendo os abates confirmados.','AVISO')
   movement=[]

  min_combat=float(cfg.get('limite_combate_para_kill_unica',32.0))
  valid_pool=[
   row for row in approved+review+extra
   if row.get('tipo')=='VITORIA'
   or str(row.get('motivo','')).startswith('Derrubada confirmada em partida ativa')
   or int(row.get('kills',0))>=2
   or str(row.get('motivo','')).startswith('Abate confirmado em partida ativa')
   or float(row.get('combate',0))>=min_combat
  ]
  if not valid_pool:
   valid_pool=approved[:int(opts.get('maxClips',12))]

  ranked=sorted(
   valid_pool,
   key=lambda row:(row.get('tipo')=='VITORIA',int(row.get('kills',0))>=2,int(row.get('kills',0)),float(row.get('combate',0))),
   reverse=True
  )
  # Movement requires a confirmed result in the same match. Optical flow alone
  # must never fill empty slots with looting or arbitrary camera movement.
  slots=int(opts.get('maxClips',12))
  if slots<3:movement=movement[:max(0,slots-len(ranked))]
  ranked=ranked[:max(0,slots-len(movement))]+movement+ranked[max(0,slots-len(movement)):]
  candidates=[]
  for row in ranked:
   instant=float(row.get('instante',row.get('inicio',0)))
   if not any(abs(instant-float(other.get('instante',other.get('inicio',0))))<18.0 for other in candidates):
    candidates.append(row)
   # Rejected proxy candidates must not consume a slot that could contain
   # a later genuine result. The HD pass stops after maxClips approvals.
   if len(candidates)>=min(60,int(opts.get('maxClips',12))*3):break

  planned_cuts=[]
  for index,row in enumerate(candidates):
   instant=float(row.get('instante',row.get('inicio',0)))
   match_floor=float(row.get('match_floor',0.0))
   event_start=max(match_floor,float(row.get('inicio',instant)))
   event_end=float(row.get('fim',instant))
   raw_pre=max(match_floor,min(event_start,instant-float(opts.get('preRoll',25))))
   # Garante que o início do corte nunca invada o lobby/ônibus (match_floor) e comece na ação
   smart_start=(float(row['inicio']) if row.get('tipo')=='MOVIMENTACAO' else
    detector_local.smart_combat_start(instant,raw_pre,db,flux,match_floor=match_floor)
    if row.get('tipo')!='VITORIA'
    else max(match_floor,instant-min(32.0,float(opts.get('preRoll',25))))
   )
   end=min(duration,event_end if row.get('tipo')=='MOVIMENTACAO' else max(event_end,instant+float(opts.get('postRoll',10))))
   if end-smart_start>=6.0:
    kills_label=f" ({row.get('kills',1)} kills)" if int(row.get('kills',0))>=2 else ''
    planned_cuts.append({
     'index':index,
     'start':smart_start,
     'end':end,
     'instant':instant,
     'kind':row.get('tipo','ELIMINACAO'),
     'headline':({'VITORIA':'VITORIA ROYALE!','MULTIKILL':'MULTIKILL!','ELIMINACAO':'ABATE CONFIRMADO','ELIMINACAO_PROVAVEL':'JOGADA PARA REVISAR','VITORIA_POSSIVEL':'POSSIVEL VITORIA'}.get(row.get('tipo'),'MELHOR MOMENTO')),
     'caption':('Vitoria Royale no Fortnite! Assiste ate o final. #Fortnite #VictoryRoyale #Jamal' if row.get('tipo')=='VITORIA' else 'Multikill no Fortnite! Qual foi a melhor eliminacao? #Fortnite #Multikill #Jamal' if row.get('tipo')=='MULTIKILL' else 'Abate confirmado no Fortnite! Confere o corte e diz o que achou. #Fortnite #Gameplay #Jamal'),
     'title':f"HD VALIDADO · {row.get('tipo','MOMENTO')}{kills_label} — {engine.seconds(instant)}"
    })

  del db,flux,events
  gc.collect()

  assets=[]
  for pos,cut in enumerate(planned_cuts):
   if len(assets)>=int(opts.get('maxClips',12)):break
   start,end,instant=cut['start'],cut['end'],cut['instant']
   file_id=str(uuid.uuid5(uuid.UUID(job['id']),str(cut['index'])))
   target=folder/(file_id+'.mp4')
   ready=folder/(file_id+'.ready.json')
   signature={'start':start,'end':end,'quality':target_quality,'format':fmt_mode,'version':5,'maxMb':render_budget_mb}
   reusable=False
   if target.is_file() and ready.is_file():
    try:
     saved=json.loads(ready.read_text(encoding='utf-8'))
     reusable=(saved.get('hdVerified') is True and saved.get('signature')==signature and saved.get('size')==target.stat().st_size
               and abs(engine.probe(target)[0]-saved['duration'])<0.5)
    except (ValueError,KeyError,OSError):pass
   pct=round((pos/max(1,len(planned_cuts)))*100,1)
   status(f"Baixando trecho {pos+1}/{len(planned_cuts)} em {target_quality}p Full HD ({engine.seconds(start)}–{engine.seconds(end)}).",pct)
   if not reusable:
    raw_slice=download_hd_section(engine,job['url'],folder,start,end,target_quality,f'hd_{file_id}',pct)
    local_fallback=folder/f'fallback_{file_id}.mp4'
    if raw_slice is None or not raw_slice.is_file():
     raise RuntimeError('Não foi possível baixar o trecho original. O vídeo reduzido do OCR não será enviado como clipe.')
    status(f'Validando resultado no trecho original HD {pos+1}/{len(planned_cuts)}.',pct)
    proof=hd_validation.verify(raw_slice,instant-start,cut['kind'],engine.normalize)
    gc.collect()
    (folder/(file_id+'.proof.json')).write_text(json.dumps(proof,ensure_ascii=False),encoding='utf-8')
    if not proof['ok']:
     print(f"[HD REJEITADO] {engine.seconds(instant)} | {proof['reason']}",flush=True)
     raw_slice.unlink(missing_ok=True)
     continue
    print(f"[HD CONFIRMADO] {engine.seconds(instant)} | {proof['reason']}",flush=True)
    status(f"Renderizando candidato {pos+1}/{len(planned_cuts)} em {target_quality}p ({fmt_mode}).",pct)
    try:
     rendering=target.with_suffix('.partial.mp4')
     try:
      render_cloud_1080p(engine,raw_slice,rendering,cfg,fmt_mode=fmt_mode,max_mb=render_budget_mb,headline=cut['headline'])
      expected=engine.probe(raw_slice)[0]+(float(cfg.get('banner_segundos',3.0)) if fmt_mode=='vertical' and engine.BANNER.is_file() else 0)
      rendered=engine.probe(rendering)[0]
      if abs(rendered-expected)>2:raise RuntimeError('Renderização incompleta; arquivo parcial não será enviado.')
      if rendering.stat().st_size>25*1024*1024:raise RuntimeError('Candidato acima do limite de 25 MB; não será enviado.')
      rendering.replace(target)
      ready.write_text(json.dumps({'signature':signature,'size':target.stat().st_size,'duration':rendered,'hdVerified':True}),encoding='utf-8')
      print(f'[VIDEO] Candidato {pos+1}/{len(planned_cuts)} validado e salvo para retomada.',flush=True)
     finally:rendering.unlink(missing_ok=True)
    finally:
     if raw_slice and raw_slice.is_file() and raw_slice!=src:
      raw_slice.unlink(missing_ok=True)
     local_fallback.unlink(missing_ok=True)
     gc.collect()
   if target.stat().st_size>25*1024*1024:raise RuntimeError('Um candidato ultrapassou 25 MB mesmo após ajuste de bitrate.')
   actual_duration=engine.probe(target)[0]
   assets.append({'id':file_id,'path':str(target.resolve()),'title':cut['title'],'caption':cut['caption'],'start':start,'end':end,'duration':actual_duration})

  if src and src.is_file():
   src.unlink(missing_ok=True)
  (folder/'results.json').write_text(json.dumps({'policy':policy,'clips':assets},ensure_ascii=False),encoding='utf-8')
  status(f'Análise encerrada: {len(assets)} cortes Full HD ({target_quality}p) validados e exportados.',100)
except Exception as error:
 status(f'Falha no motor na nuvem: {type(error).__name__}: {str(error)[-280:]}');raise





