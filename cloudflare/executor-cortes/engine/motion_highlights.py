"""Lightweight visual candidates, never evidence of an elimination.

Uses the detector's alive timeline; camera motion alone is insufficient.
No model training, audio API, or extra full-resolution download.
"""
import bisect,json,math,time
from collections import deque
import cv2
import numpy as np

VERSION='movement-confirmed-context-v2'

def confirmed_context(excluded):
    """Only a confirmed result can anchor exportable movement footage.

    Optical flow also scores pickaxe swings, containers and looting highly.
    It cannot certify either an elimination or a good movement highlight.
    """
    return [row for row in excluded
            if row.get('tipo')=='VITORIA' or
            (int(row.get('kills',0))>0 and
             str(row.get('motivo','')).startswith(('Abate confirmado em partida ativa','Multikill (')))]

def leads_to_result(start,end,floor,anchors):
    return any(float(row.get('match_floor',0))==floor
               and start<=float(row['instante'])
               and 0<=float(row['instante'])-end<=12
               for row in anchors)

def features(previous,current):
    # Ignore webcam, minimap, counters and bottom inventory. Flow runs on a
    # tiny gameplay crop rather than on blurred vertical-video backgrounds.
    a=cv2.cvtColor(cv2.resize(previous,(160,90)),cv2.COLOR_BGR2GRAY)[18:74,18:130]
    b=cv2.cvtColor(cv2.resize(current,(160,90)),cv2.COLOR_BGR2GRAY)[18:74,18:130]
    hist_a=cv2.calcHist([a],[0],None,[32],[0,256]);cv2.normalize(hist_a,hist_a)
    hist_b=cv2.calcHist([b],[0],None,[32],[0,256]);cv2.normalize(hist_b,hist_b)
    cut=cv2.compareHist(hist_a,hist_b,cv2.HISTCMP_BHATTACHARYYA)>.55 or abs(float(a.mean())-float(b.mean()))>50
    if cut:return {'cut':True,'speed':0.,'detail':0.,'active':0.,'coherence':1.}
    flow=cv2.calcOpticalFlowFarneback(a,b,None,.5,2,15,2,5,1.1,0)
    mag=np.linalg.norm(flow,axis=2);median=np.median(flow,axis=(0,1))
    residual=np.linalg.norm(flow-median,axis=2)
    mean=float(mag.mean())
    return {'cut':False,'speed':float(np.percentile(mag,75)),
            'detail':float(np.percentile(residual,75)),
            'active':float((mag>.7).mean()),
            'coherence':min(1.,float(np.linalg.norm(flow.mean(axis=(0,1))))/max(.01,mean))}

def window_score(samples):
    if len(samples)<12 or any(x.get('cut') for x in samples):return 0.
    speed=np.array([x['speed'] for x in samples]);detail=np.array([x['detail'] for x in samples])
    active=np.array([x['active'] for x in samples]);coherence=np.array([x['coherence'] for x in samples])
    moving=float(((speed>1.1)&(active>.25)).mean())
    complex_motion=float(((detail>.8)&(coherence<.93)).mean())
    variation=float(speed.std()/max(.5,float(speed.mean())))
    # Reject static screens, an isolated mouse flick, uniform panning and
    # constant-speed traversal. The result is a review score, not a kill.
    if moving<.7 or complex_motion<.45 or variation<.18:return 0.
    return round(min(100.,40*moving+35*complex_motion+25*min(1.,variation/.65)),1)

def select_windows(windows,max_count,excluded=()):
    if max_count<=0:return []
    selected=[]
    for row in sorted(windows,key=lambda x:x['movimento_score'],reverse=True):
        if row['movimento_score']<65:continue
        if any(min(row['fim'],x['fim'])-max(row['inicio'],x['inicio'])>2 for x in excluded):continue
        if any(abs(row['instante']-x['instante'])<45 for x in selected):continue
        selected.append(row)
        if len(selected)>=max_count:break
    return sorted(selected,key=lambda x:x['instante'])

def scan(j,src,duration,folder,cfg,excluded=()):
    anchors=confirmed_context(excluded)
    if not anchors:
        j.say('Movimentação: nenhum abate ou vitória confirmado; movimento isolado não será exportado como destaque.')
        return []
    max_count=min(3,max(1,int(cfg.get('max_clipes_por_live',12))//3))
    timeline_path=folder/'gameplay_timeline.json'
    if not timeline_path.is_file():
        j.say('Movimentação: sem linha de estados validada; nenhum candidato visual será criado.')
        return []
    timeline=json.loads(timeline_path.read_text(encoding='utf-8'))
    rows=timeline['samples'];times=[r['sec'] for r in rows]
    def state(sec):
        i=bisect.bisect_right(times,sec)-1
        if i<0:return None
        row=rows[i]
        return row if row['alive'] and 0<=sec-row['sec']<=2.0 else None
    stamp={'version':VERSION,'timeline':timeline['signature'],'size':src.stat().st_size,'mtime':src.stat().st_mtime_ns,
           'anchors':[[r['instante'],r.get('match_floor',0)] for r in anchors]}
    cache=folder/'movement_candidates.json'
    if cache.is_file():
        try:
            saved=json.loads(cache.read_text(encoding='utf-8'))
            if saved.get('stamp')==stamp:return select_windows(saved['windows'],max_count,excluded)
        except (ValueError,KeyError,OSError):pass
    previous=None;previous_sec=-1.;samples=deque(maxlen=16);windows=[];last_log=time.monotonic()
    # Two tiny frames/s, no OCR in this pass. At most sixteen feature rows
    # and one previous frame are retained, independent of VOD duration.
    for sec,frame in j.capture_stream_frames(src,.5,160,duration):
        valid=state(sec)
        if not valid:
            previous=None;samples.clear();continue
        if previous is not None and sec-previous_sec<=.6:
            f=features(previous,frame);samples.append({'sec':sec,**f})
            if f['cut']:samples.clear()
            if len(samples)==16:
                score=window_score(list(samples))
                start=max(valid['floor'],samples[0]['sec']-1.5);end=min(duration,sec+2.)
                # Validate the lead-in and follow-through too, so a good
                # burst cannot carry lobby or spectator footage into a cut.
                context=np.arange(start,end+.01,.5)
                if score>=65 and leads_to_result(start,end,valid['floor'],anchors) and all(state(float(t)) is not None and state(float(t))['floor']==valid['floor'] for t in context):
                    peak=max(samples,key=lambda x:x['speed'])['sec']
                    windows.append({'tipo':'MOVIMENTACAO','inicio':round(start,2),'fim':round(end,2),
                        'instante':peak,'kills':0,'combate':0,'movimento_score':score,
                        'match_floor':valid['floor'],'ocr':'','evidencias':[],
                        'motivo':f'Movimentação anterior a resultado confirmado ({score:.0f}/100); não confirma abate adicional.'})
        previous=frame.copy();previous_sec=sec
        if time.monotonic()-last_log>=10:
            j.say(f'Movimentação: {100*sec/max(1,duration):.1f}% | {j.seconds(sec)}/{j.seconds(duration)} | {len(windows)} janelas candidatas')
            last_log=time.monotonic()
    cache.write_text(json.dumps({'stamp':stamp,'windows':windows}),encoding='utf-8')
    selected=select_windows(windows,max_count,excluded)
    j.say(f'Movimentação: {len(selected)} candidatos para revisão; abates permanecem separados.')
    return selected

