"""Motor local gratuito. Nao envia frames a APIs; pesos distribuidos pelo RapidOCR."""
import os
os.environ["ORT_DISABLE_TELEMETRY"]="1"
import hashlib,json,time,difflib,re
from pathlib import Path
import cv2
import numpy as np
import onnxruntime
onnxruntime.disable_telemetry_events()
from rapidocr import RapidOCR
from detector_v8 import classify,clips as base_clips


class Reader:
    def __init__(self):
        self.engine=RapidOCR(params={
            'EngineConfig.onnxruntime.intra_op_num_threads':1,
            'EngineConfig.onnxruntime.inter_op_num_threads':1,
            'Global.use_cls':False,'Global.log_level':'error',
            'Det.limit_type':'max','Det.limit_side_len':640})
        self.skull=np.load(Path(__file__).with_name('hud_skull_mask.npy'),allow_pickle=False)
    def read(self,frame,roi):
        h,w=frame.shape[:2];x,y,r,b=roi
        crop=frame[int(y*h):int(b*h),int(x*w):int(r*w)]
        if crop.size==0:return []
        out=self.engine(crop)
        return [(str(t),float(s)) for t,s in zip(out.txts or (),out.scores or ()) if float(s)>=.65]

    def counter(self,frame,roi):
        h,w=frame.shape[:2];x,y,r,b=roi
        # Confere o icone de caveira, para nao ler numeros de menus/XP como kills.
        icon=frame[int(h*.025):int(h*.065),int(w*.829):int(w*.845)]
        if not icon.size:return None
        hsv=cv2.cvtColor(icon,cv2.COLOR_BGR2HSV)
        mask=cv2.inRange(hsv,(0,0,170),(180,100,255))
        mask=cv2.resize(mask,(24,32),interpolation=cv2.INTER_NEAREST)>0
        inter=float(np.logical_and(mask,self.skull).sum())
        if inter/max(1,float(self.skull.sum()))<.65 or inter/max(1,float(mask.sum()))<.40:return None
        crop=frame[int(y*h):int(b*h),int(x*w):int(r*w)]
        if not crop.size:return None
        crop=cv2.resize(crop,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)
        out=self.engine(crop,use_det=False,use_cls=False)
        if not out.txts:return None
        text=str(out.txts[0]).strip()
        confidence=float(out.scores[0])
        if re.fullmatch(r'[0-9]{1,2}',text) and confidence>=.94 and int(text)<=50:
            return int(text)
        return None


def clips(j,events,duration,cfg):
    auto,review,extra=base_clips(j,events,duration,cfg)
    for row in auto+review+extra:
        # Multikills podem ser creditadas ao finalizar inimigos derrubados;
        # mais contexto preserva o confronto que levou ao resultado.
        pre=35 if row['kills']>=2 or row['tipo']=='VITORIA' else 20
        base_padding=47 if row['tipo']=='VITORIA' else 24 if row['kills']>=2 else 30
        original_first=max(0,row['inicio']+base_padding)
        row['inicio']=round(max(0,original_first-pre),2)
        row['motivo']='Contador pessoal confirmado em 3 quadros' if row['kills'] else 'Vitoria confirmada em quadros distintos'
    return auto,review,extra


def scan(j,src,duration,db,flux,folder,cfg):
    interval=float(cfg.get('intervalo_local_seg',1))
    if not .25<=interval<=3:raise ValueError('intervalo_local_seg deve estar entre .25 e 3')
    limit=min(duration,float(cfg.get('amostra_minutos',duration/60))*60)
    rois={'status':[.32,0,.82,.18],'kill':[.24,.64,.82,.87],'win':[.18,.08,.86,.43],
          'counter':cfg.get('contador_pessoal',[.802,.025,.825,.065])}
    stamp={'v':'9.4-gap-tolerant-multikill-window','path':str(src.resolve()),'size':src.stat().st_size,'mtime':src.stat().st_mtime_ns,'interval':interval,'limit':limit,'rois':rois,'width':cfg['largura_scan']}
    signature=hashlib.sha256(json.dumps(stamp,sort_keys=True).encode()).hexdigest()[:12]
    journal=folder/f'local_{signature}.jsonl';donefile=folder/f'local_{signature}_concluido.json'
    evidence=folder/'evidencias_local';evidence.mkdir(exist_ok=True)
    cache={}
    if journal.exists():
        for line in journal.read_text(encoding='utf-8').splitlines():
            try:r=json.loads(line);cache[r['i']]=r
            except (ValueError,KeyError):pass
    events=[];pending=[];confirmed=[];blocked_until=-1;last_log=0
    base=None;candidate=None;candidate_sec=None;streak=0;last_count_sec=-1
    def consume(row):
        nonlocal blocked_until,pending,base,candidate,candidate_sec,streak,last_count_sec
        sec=row['sec']
        if row['blocked']:blocked_until=sec+4
        if sec<=blocked_until:
            pending=[];base=None;candidate=None;streak=0;return
        value=row.get('counter')
        if value is None:
            # OCR às vezes perde um quadro mesmo com o contador visível. Um
            # único vazio não deve apagar uma confirmação em andamento.
            if last_count_sec<0 or sec-last_count_sec>interval*2.5:
                candidate=None;candidate_sec=None;streak=0;last_count_sec=-1
        else:
            if last_count_sec>=0 and sec-last_count_sec>interval*2.5: candidate=None;streak=0
            last_count_sec=sec
            if value==candidate:streak+=1
            else:candidate=value;streak=1;candidate_sec=sec
            if streak>=3:
                delta=value-base if base is not None else 0
                combat=j.activity_at(candidate_sec,db,flux)
                if delta==1:
                    events.append(j.Event(candidate_sec,'ELIMINACAO',f'CONTADOR PESSOAL {base} -> {value} (abate confirmado)',combat,row.get('evidence','')))
                    j.say(f'[ABATE CONFIRMADO] {j.seconds(candidate_sec)} | contador pessoal {base} -> {value}')
                elif delta==2:
                    # Dois abates confirmados pelo contador são agrupados num
                    # único confronto; não inventamos instantes separados.
                    for kill in range(1,3):
                        events.append(j.Event(candidate_sec,'ELIMINACAO',f'CONTADOR PESSOAL {base} -> {value} (abate {kill}/2 confirmado)',combat,row.get('evidence','')))
                    j.say(f'[MULTIKILL CONFIRMADO] {j.seconds(candidate_sec)} | contador pessoal {base} -> {value}; um trecho agrupado')
                elif delta>2:
                    # Saltos maiores que 2 costumam ser erro de leitura do HUD;
                    # atualizamos a referência sem produzir cortes falsos.
                    j.say(f'[CONTADOR IGNORADO] salto de {base} para {value}; diferença acima do limite confiável de 2.')
                base=value
        for found in row['found']:
            found={**found,'sec':sec,'evidence':row.get('evidence','')}
            def same(other):
                return found['kind']==other['kind'] and (found['kind']=='VITORIA' or difflib.SequenceMatcher(None,found['key'],other['key']).ratio()>=.82)
            if any(same(e) and sec-e['sec']<(60 if found['kind']=='VITORIA' else 10) for e in confirmed):continue
            prev=next((e for e in reversed(pending) if same(e) and 0<sec-e['sec']<=3.1),None)
            if prev:
                events.append(j.Event(prev['sec'],found['kind'],prev['raw'],0,prev['evidence']))
                confirmed.append(found)
                j.say(f"[{found['kind']}] {j.seconds(prev['sec'])}")
            pending.append(found)
        pending[:]=[e for e in pending if sec-e['sec']<=3.1]
    # Resultado completo reutilizado sem sequer decodificar a live novamente.
    if donefile.exists():
        complete=json.loads(donefile.read_text())
        if complete.get('stamp')==stamp:
            j.say('Analise local completa em cache: pulando video e OCR.')
            for row in sorted(cache.values(),key=lambda r:r["sec"]):consume(row)
            return sorted(events,key=lambda e:e.sec),[]
    reader=None;started=time.monotonic();blocked_samples=0;new_samples=0
    cap=None
    def read_frame(sec):
        nonlocal cap
        if cap is None:
            cap=cv2.VideoCapture(str(src))
            if not cap.isOpened():raise RuntimeError('Nao abriu video para confirmar evento')
        cap.set(cv2.CAP_PROP_POS_MSEC,sec*1000);ok,frame=cap.read()
        return frame if ok else None
    def inspect(i,sec,frame,verify=False):
        nonlocal reader,blocked_samples
        if reader is None:reader=Reader()
        found=[];raw_status=[]
        # Confere estado a cada 3s, e sempre ao confirmar um candidato.
        if verify or i%max(1,round(3/interval))==0:
            raw_status=reader.read(frame,rois['status'])
        status=j.normalize(' '.join(t for t,s in raw_status))
        blocked=any(x in status for x in ('ESPECTADOR','SPECTATING','AGUARDANDO JOGADORES','WAITING FOR PLAYERS'))
        if blocked or sec<=blocked_until:
            blocked_samples+=1
            return {'i':i,'sec':sec,'found':[],'blocked':blocked,'status':status}
        # Recorte de um numero: somente reconhecimento, sem deteccao de texto.
        counter=reader.counter(frame,rois['counter'])
        # Vitoria tem aviso maior; amostra a cada 3s e confirma imediatamente o candidato.
        if verify or i%max(1,round(3/interval))==0:
            readings=reader.read(frame,rois['win'])
            text='\n'.join(t for t,s in readings)
            event=classify(text,j.normalize)
            if event and event[0]=='VITORIA':found.append({'kind':event[0],'key':'win','raw':text,'confidence':min(s for t,s in readings)})
        row={'i':i,'sec':sec,'found':found,'blocked':blocked,'status':status,'counter':counter}
        if found or (counter is not None and counter!=base):
            file=evidence/f'{signature}_{sec:010.2f}.jpg';cv2.imwrite(str(file),frame);row['evidence']=str(file.resolve())
        return row
    # Cache identifica video e configuracao; interrupcoes preservam as amostras concluidas.
    try:
        with journal.open('a',encoding='utf-8') as log:
            for i,(sec,frame) in enumerate(j.capture_stream_frames(src,interval,cfg['largura_scan'],limit)):
                if i in cache:
                    consume(cache[i])
                    if -(i+1) in cache:consume(cache[-(i+1)])
                    continue
                row=inspect(i,sec,frame)
                log.write(json.dumps(row,ensure_ascii=False)+'\n');log.flush();cache[i]=row;new_samples+=1
                consume(row)
                # Uma leitura promissora ganha conferencia a +0.4s, em vez de aumentar
                # o custo de TODA a gravacao para 2fps. Quadros reais distintos.
                if row['found'] and sec+.4<limit:
                    verify_index=-(i+1)
                    second=cache.get(verify_index)
                    if second is None:
                        vf=read_frame(sec+.4)
                        if vf is not None:
                            second=inspect(verify_index,sec+.4,vf,True)
                            log.write(json.dumps(second,ensure_ascii=False)+'\n');log.flush();cache[verify_index]=second
                    if second:consume(second)
                if time.monotonic()-last_log>=10:
                    elapsed=time.monotonic()-started
                    j.say(f'Local {100*sec/max(1,limit):.1f}% | {j.seconds(sec)}/{j.seconds(limit)} | {len(events)} eventos | decorrido {j.seconds(elapsed)}')
                    last_log=time.monotonic()
        # Ordem temporal inclui as confirmacoes intermediarias ao restaurar cache.
        donefile.write_text(json.dumps({'stamp':stamp,'elapsed':time.monotonic()-started,'new_samples':new_samples,'blocked_samples':blocked_samples}),encoding='utf-8')
    finally:
        if cap is not None:cap.release()
    return sorted(events,key=lambda e:e.sec),[]

