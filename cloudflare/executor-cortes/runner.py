"""Executes only the bundled detector and FFmpeg; no shell or arbitrary remote commands."""
import sys,json,os,re,subprocess,uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'engine'))
job_path=Path(sys.argv[1]);folder=job_path.parent;job=json.loads(job_path.read_text(encoding='utf-8'))
def status(message,progress=None):
 temp=folder/'progress.tmp';temp.write_text(json.dumps({'message':message,'progress':progress},ensure_ascii=False),encoding='utf-8');temp.replace(folder/'progress.json')
try:
 results_file=folder/'results.json';assets=[];reused=False;policy='approved-kill-window-v2'
 if results_file.exists():
  try:
   saved=json.loads(results_file.read_text(encoding='utf-8'));candidate_assets=saved['clips'] if saved.get('policy')==policy else None
   if isinstance(candidate_assets,list) and all(folder.resolve() in Path(item['path']).resolve().parents and Path(item['path']).suffix.lower()=='.mp4' and Path(item['path']).is_file() for item in candidate_assets):
    assets=candidate_assets;reused=True
  except (KeyError,TypeError,ValueError,OSError):assets=[];reused=False
 if reused:status(f'Retomando envio: {len(assets)} candidatos já exportados.',100)
 if not reused:
  import jamal_v6 as engine
  engine.tools_ok(True)
  cfg=engine.read_config();cfg['max_clipes_por_live']=job['options']['maxClips'];cfg['qualidade_analise']=480
  # O worker gratuito tem 0.5 vCPU. Analisa a 640px e 1.5s por quadro para
  # reduzir throttling; o contador de abates permanece visível durante vários segundos.
  cfg['largura_scan']=640;cfg['intervalo_local_seg']=1.5;cfg['processos_ocr']=1
  status('Baixando a gravação de análise. A duração depende do tamanho da live.')
  src=engine.download_low_res(job['url'],folder,480)
  duration,*_=engine.probe(src)
  status('Analisando quadros reais do HUD. Isso pode levar bastante tempo.')
  original_say=engine.say
  def report(message,level='INFO'):
   original_say(message,level)
   if 'http' not in str(message).lower():status(str(message)[-350:])
  engine.say=report
  # O áudio só ordena candidatos e não confirma eliminações. No worker de
  # baixo CPU, decodificar a faixa inteira da live aumenta throttling sem ajudar
  # a confirmar o HUD. Mantemos essa pontuação zerada no caminho em nuvem.
  import numpy as np
  db=np.zeros(int(duration)+1,dtype=np.float32);flux=np.zeros(int(duration)+1,dtype=np.float32)
  events,_=engine.scan_events(src,duration,db,flux,folder,cfg)
  approved,review,extra=engine.build_clips(events,duration,cfg)
  personal_counter=[row for row in review+extra if row.get('motivo')=='Contador pessoal confirmado em 3 quadros']
  ranked=sorted(approved+personal_counter,key=lambda row:(row.get('tipo')=='VITORIA',int(row.get('kills',0)),float(row.get('combate',0))),reverse=True)
  candidates=[]
  for row in ranked:
   instant=float(row.get('instante',row.get('inicio',0)))
   if not any(abs(instant-float(other.get('instante',other.get('inicio',0))))<3 for other in candidates):candidates.append(row)
   if len(candidates)>=job['options']['maxClips']:break
  assets=[]
  for index,row in enumerate(candidates):
   instant=float(row.get('instante',row.get('inicio',0)))
   # O detector já calculou o começo/fim do confronto. Antes, o runner ignorava
   # esses limites e recortava só 8 s antes/depois do contador aparecer, muitas
   # vezes deixando o abate fora do vídeo. Mantemos o maior contexto entre os
   # limites do evento e os valores escolhidos no painel.
   event_start=float(row.get('inicio',instant));event_end=float(row.get('fim',instant))
   start=max(0,min(event_start,instant-job['options']['preRoll']))
   end=min(duration,max(event_end,instant+job['options']['postRoll']))
   if end-start<.1:continue
   file_id=str(uuid.uuid5(uuid.UUID(job['id']),str(index)))
   target=folder/(file_id+'.mp4');status(f'Exportando candidato {index+1} de {len(candidates)}.',index/len(candidates)*100)
   if not target.exists():
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-ss',str(start),'-i',str(src),'-t',str(end-start),'-map','0:v:0','-map','0:a:0?','-c:v','libx264','-threads','1','-preset','fast','-crf','22','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',str(target)],check=True)
   if target.stat().st_size>25*1024*1024:raise RuntimeError('Um candidato ultrapassou 25 MB. Reduza o intervalo do corte.')
   actual_duration=engine.probe(target)[0]
   assets.append({'id':file_id,'path':str(target.resolve()),'title':f"{row.get('tipo','Momento')} — {engine.seconds(instant)}",'start':start,'end':end,'duration':actual_duration})
  (folder/'results.json').write_text(json.dumps({'policy':policy,'clips':assets},ensure_ascii=False),encoding='utf-8')
  status(f'Análise encerrada: {len(assets)} cortes validados exportados.',100)
except Exception as error:
 status(f'Falha no motor local: {type(error).__name__}: {str(error)[-280:]}');raise

