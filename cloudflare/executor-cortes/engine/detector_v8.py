"""Deteccao por aviso central, confirmacao temporal e cortes curtos.
Nao e um modelo treinado com videos da internet.
"""
import difflib
import hashlib
import json
import math
import re
import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
import pytesseract


def classify(raw, normalize):
    t = normalize(raw)
    if any(x in t for x in ('FOI ELIMINADO', 'WERE ELIMINATED', 'ELIMINATED BY',
                              'SPECTATING', 'NIVEL DA CONTA', 'ACCOUNT LEVEL', 'PASSE DE BATALHA')):
        return None
    if re.search(r'\b(?:VI[CCT]TORY|VICTORY|VITORIA)\s+ROYALE\b',t):
        return 'VITORIA', 'win'
    # Aviso de quem realizou a eliminacao; nao aceita ELIMINATION generico/XP.
    for line in raw.splitlines():
        line = normalize(line)
        # Central knock notice, not generic kill-feed or XP/shield damage.
        if re.fullmatch(r'(?:ATORDOAMENTO|KNOCKED DOWN)[!\s]*',line):
            return 'DERRUBADA', 'knock'
        m = re.match(r'^(?:ELIMINADO|ELIMINOU|ELIMINATED)\s+(.{2,60})$',line)
        if m and not re.search(r'\b(?:POR|BY|XP|EXP|VOCE|YOU)\b',m[1]):
            return 'ELIMINACAO', m[1]
    return None


def scan(j, src, duration, db, flux, folder, cfg):
    interval=float(cfg.get('intervalo_scan_seg',1))
    if not .25 <= interval <= 3: raise ValueError('intervalo_scan_seg invalido')
    limit=min(duration,float(cfg.get('amostra_minutos',duration/60))*60)
    rois=[cfg.get('regiao_vitoria',[.18,.04,.85,.40]),
          cfg.get('regiao_eliminacao',[.25,.54,.82,.87])]
    for roi in rois:
        if len(roi)!=4 or not (0<=roi[0]<roi[2]<=1 and 0<=roi[1]<roi[3]<=1):
            raise ValueError('Regiao OCR invalida no config.json')
    stamp={'version':'8.3-real-HUD','path':str(src.resolve()),'size':src.stat().st_size,
           'mtime':src.stat().st_mtime_ns,'interval':interval,'width':cfg['largura_scan'],
           'limit':limit,'rois':rois}
    digest=hashlib.sha256(json.dumps(stamp,sort_keys=True).encode()).hexdigest()[:12]
    cache_path=folder/f'ocr_v8_{digest}.jsonl'
    evidence=folder/'evidencias_v8';evidence.mkdir(exist_ok=True)
    cache={}
    if cache_path.exists():
        for line in cache_path.read_text(encoding='utf-8').splitlines():
            try:
                row=json.loads(line);cache[row['i']]=row
            except (ValueError,KeyError): pass
    workers=max(1,min(4,int(cfg.get('processos_ocr',2))))
    def inspect(item):
        i,sec,frame=item
        if i in cache: return cache[i]
        readings=[]
        blocked=False
        for region in rois:
            h,w=frame.shape[:2];x0,y0,x1,y1=region
            crop=frame[int(h*y0):int(h*y1),int(w*x0):int(w*x1)]
            # Preserva letras brancas/amarelas e remove grande parte do cenario.
            hsv=cv2.cvtColor(crop,cv2.COLOR_BGR2HSV)
            white=cv2.inRange(hsv,np.array([0,0,155]),np.array([180,100,255]))
            yellow=cv2.inRange(hsv,np.array([15,80,140]),np.array([40,255,255]))
            mask=255-cv2.bitwise_or(white,yellow)
            mask=cv2.resize(mask,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)
            mask=cv2.copyMakeBorder(mask,12,12,12,12,cv2.BORDER_CONSTANT,value=255)
            raw=pytesseract.image_to_string(mask,lang='eng',config='--psm 6',timeout=8)
            upper=j.normalize(raw)
            blocked = blocked or any(x in upper for x in ('MODO ESPECTADOR','ESPECTADOR','SPECTATING','AGUARDANDO JOGADORES','WAITING FOR PLAYERS'))
            event=classify(raw,j.normalize)
            if not event:
                # Segundo tratamento para texto candidato ou ROI pouco legivel.
                # Em vitoria, amostra a cada 3s; eliminacao, a cada 2s.
                cadence=3 if region is rois[0] else 2
                if i % max(1,round(cadence/interval))==0:
                    raw=j.ocr_crop(frame,tuple(region),11)
                    upper=j.normalize(raw)
                    blocked = blocked or any(x in upper for x in ('MODO ESPECTADOR','ESPECTADOR','SPECTATING','AGUARDANDO JOGADORES','WAITING FOR PLAYERS'))
                    event=classify(raw,j.normalize)
            if event: readings.append({'kind':event[0],'key':event[1],'raw':raw})
        if blocked: readings=[]
        row={'i':i,'sec':sec,'readings':readings,'blocked':blocked,'state_detected':blocked}
        # Diagnostico ao longo da live permite verificar posicao real do HUD.
        if readings or i % max(1,round(300/interval))==0:
            f=evidence/f'{digest}_{i:07d}.jpg'
            overlay=frame.copy()
            if not readings:
                h,w=overlay.shape[:2]
                for roi in rois:
                    cv2.rectangle(overlay,(int(w*roi[0]),int(h*roi[1])),
                                  (int(w*roi[2]),int(h*roi[3])),(0,255,255),2)
            cv2.imwrite(str(f),overlay);row['evidence']=str(f.resolve())
        return row
    events=[];pending=[];confirmed=[];last_progress=0;started=time.monotonic();blocked_until=-1
    def same(a,b):
        return a['kind']==b['kind'] and (a['kind']=='VITORIA' or
               difflib.SequenceMatcher(None,a['key'],b['key']).ratio()>=.85)
    def consume(rows,log):
        nonlocal last_progress, blocked_until
        for row in rows:
            if row.get("state_detected",row.get("blocked",False)): blocked_until=row["sec"]+4
            if row["sec"]<=blocked_until:
                row={**row,"readings":[],"blocked":True}
                pending.clear()
            if row['i'] not in cache: log.write(json.dumps(row,ensure_ascii=False)+'\n')
            sec=row['sec']
            for found in row['readings']:
                found={**found,'sec':sec,'evidence':row.get('evidence','')}
                if any(same(found,e) and sec-e['sec']< (60 if found['kind']=='VITORIA' else 12) for e in confirmed):continue
                prev=next((e for e in reversed(pending) if same(found,e) and 0<sec-e['sec']<=3.1),None)
                if prev:
                    events.append(j.Event(prev['sec'],found['kind'],j.normalize(prev['raw']),
                                          j.activity_at(prev['sec'],db,flux),prev['evidence']))
                    confirmed.append(found)
                    j.say(f"[{found['kind']} em 2 quadros] {j.seconds(prev['sec'])}")
                pending.append(found)
            pending[:]=[e for e in pending if sec-e['sec']<=3.1]
            if time.monotonic()-last_progress>10:
                elapsed=time.monotonic()-started
                j.say(f'Analise {100*sec/max(1,limit):.1f}% | {j.seconds(sec)}/{j.seconds(limit)} | '
                      f'{len(events)} eventos confirmados | decorrido {j.seconds(elapsed)}')
                last_progress=time.monotonic()
        log.flush()
    j.say(f'OCR V8: {len(cache)} amostras em cache. Audio nao veta eliminacoes.')
    with ThreadPoolExecutor(max_workers=workers) as pool, cache_path.open('a',encoding='utf-8') as log:
        batch=[]
        for i,(sec,frame) in enumerate(j.capture_stream_frames(src,interval,cfg['largura_scan'],limit)):
            batch.append((i,sec,frame))
            if len(batch)>=workers*3:
                consume(pool.map(inspect,batch),log);batch.clear()
        if batch:consume(pool.map(inspect,batch),log)
    events.sort(key=lambda e:e.sec)
    # Uma unica leitura e preservada para revisao, nunca exportada silenciosamente.
    single=[]
    # Le o diario, incluindo amostras produzidas nesta execucao.
    for line in cache_path.read_text(encoding='utf-8').splitlines():
        try: row=json.loads(line)
        except ValueError: continue
        for r in row['readings']:
            if not any(e.kind==r['kind'] and abs(e.sec-row['sec'])<4 for e in events):
                if not any(x['kind']==r['kind'] and abs(x['sec']-row['sec'])<10 for x in single):
                    single.append({'sec':row['sec'],**r,'evidence':row.get('evidence','')})
    (folder/'eventos_leitura_unica_revisar.json').write_text(json.dumps(single,indent=2,ensure_ascii=False),encoding='utf-8')
    if not events:j.say('Nenhum evento confirmado. Confira evidencias_v8: as caixas devem cobrir os avisos do jogo.','AVISO')
    return events,[]


def clips(j,events,duration,cfg):
    groups=[]
    for e in sorted(events,key=lambda e:e.sec):
        if groups and e.sec-groups[-1][-1].sec<=12 and e.sec-groups[-1][0].sec<=35:
            groups[-1].append(e)
        else:groups.append([e])
    out=[]
    for group in groups:
        win=any(e.kind=='VITORIA' for e in group)
        kills=sum(e.kind=='ELIMINACAO' for e in group)
        downs=sum(e.kind=='DERRUBADA' for e in group)
        first,last=group[0].sec,group[-1].sec
        start=max(0,first-(25 if win else 14));end=min(duration,last+(8 if win else 5))
        if end-start<6:continue
        out.append({'tipo':'VITORIA' if win else 'MULTIKILL' if kills>=2 else 'ELIMINACAO' if kills else 'DERRUBADA',
                    'inicio':round(start,2),'fim':round(end,2),'instante':last,'kills':kills,'derrubadas':downs,
                    'combate':max(e.combat for e in group),'ocr':' | '.join(e.ocr for e in group),
                    'evidencias':[e.evidence for e in group],
                    'motivo':'Aviso central reconhecido em dois quadros; confira a jogada no MP4'})
    out.sort(key=lambda r:(r['tipo']!='VITORIA',-r['kills'],-r['combate']))
    selected=[];extra=[]
    for row in out:
        if any(min(row['fim'],x['fim'])-max(row['inicio'],x['inicio'])>5 for x in selected):
            extra.append(row)
        elif len(selected)<int(cfg['max_clipes_por_live']): selected.append(row)
        else:extra.append(row)
    return selected,[],extra


def parse_ranges(text):
    def sec(value):
        fields=value.strip().split(':')
        if len(fields)>3: raise ValueError('Horario invalido')
        nums=[float(x) for x in fields]
        if any(not math.isfinite(x) or x<0 for x in nums) or any(x>=60 for x in nums[1:]):raise ValueError('Horario invalido')
        return sum(x*60**i for i,x in enumerate(reversed(nums)))
    result=[]
    for pair in text.split(','):
        a,b=pair.strip().split('-');a,b=sec(a),sec(b)
        if b<=a or b-a>180:raise ValueError('Corte deve durar entre 0 e 180 segundos')
        result.append((a,b))
    return result

