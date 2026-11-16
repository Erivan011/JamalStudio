"""Independent checks on the original HD excerpt, after proxy candidate discovery.

An OCR counter transition in a 640 px proxy is only a candidate. Re-read the
original frames with the cache disabled and require stable evidence on both
sides, or an independently repeated central result notice.
"""
from collections import Counter

def stable_counter(rows):
 values=[r.get('counter') for r in rows if r.get('counter') is not None]
 if len(values)<3:return None
 value,count=Counter(values).most_common(1)[0]
 return value if count>=3 and count/len(values)>=.6 else None

def judge(rows,instant,kind):
 if any(r.get('spectating') for r in rows if instant-8<=r['sec']<=instant):
  return {'ok':False,'reason':'Modo espectador/morte no trecho do evento.'}
 # A death after the event may be legitimate, but later spectator counters
 # and notices cannot supply the missing proof of the player's result.
 death=min((r['sec'] for r in rows if r.get('spectating') and r['sec']>instant),default=float('inf'))
 valid=[r for r in rows if r['sec']<death and not r.get('spectating') and not r.get('pre_match')]
 if len(valid)<6:return {'ok':False,'reason':'Poucos quadros HD legíveis.'}
 expected={'DERRUBADA'} if kind=='DERRUBADA' else {'VITORIA'} if kind=='VITORIA' else {'ELIMINACAO'} if kind=='ELIMINACAO' else {'ELIMINACAO','DERRUBADA','VITORIA'}
 for notice in expected:
  matches=[r for r in valid if instant-4<=r['sec']<=instant+5 and r.get('notice')==notice]
  if any(.2<=b['sec']-a['sec']<=3.1 for a,b in zip(matches,matches[1:])):
   return {'ok':True,'reason':'Aviso central repetido em quadros HD independentes.','kind':notice}
 before=stable_counter([r for r in valid if instant-8<=r['sec']<=instant-4])
 after=stable_counter([r for r in valid if instant<=r['sec']<=instant+5])
 if kind not in ('DERRUBADA','VITORIA') and before is not None and after is not None and 1<=after-before<=2:
  return {'ok':True,'reason':f'Contador pessoal HD estável: {before} -> {after}.','kind':'ELIMINACAO','kills':after-before}
 return {'ok':False,'reason':f'Sem resultado confirmado no HD (contador {before} -> {after}).'}

def verify(path,instant,kind,normalize,reader=None):
 import cv2
 from detector_local import Reader,PRE_MATCH_KEYWORDS,SPECTATOR_OR_DEAD_KEYWORDS
 from detector_v8 import classify
 reader=reader or Reader();cap=cv2.VideoCapture(str(path));rows=[]
 if not cap.isOpened():raise RuntimeError('Não abriu o trecho original para validação HD.')
 duration=cap.get(cv2.CAP_PROP_FRAME_COUNT)/max(1,cap.get(cv2.CAP_PROP_FPS))
 try:
  # Seventeen small crops, not an extra scan of the whole VOD.
  for offset in range(-8,9):
   sec=instant+offset
   if not 0<=sec<duration:continue
   cap.set(cv2.CAP_PROP_POS_MSEC,sec*1000);ok,frame=cap.read()
   if not ok:continue
   # These must be independent recognitions, never repetitions of a cached
   # low-resolution digit counted as several confirmations.
   reader._prev_counter_crop=None
   scores=reader.icon_scores(frame)
   hud_state=normalize(reader.state(frame,scores,check_text=True))
   count=reader.counter(frame,[.802,.025,.825,.065],scores)
   status=normalize(' '.join(t for t,_ in reader.read(frame,[.02,.68,.98,.98])+reader.read(frame,[.26,0,.86,.19])))
   roi=[.18,.06,.86,.42] if kind=='VITORIA' else [.25,.56,.82,.76]
   notice=classify('\n'.join(t for t,_ in reader.read(frame,roi)),normalize)
   pre_match=any(t in status or t in hud_state for t in PRE_MATCH_KEYWORDS)
   spectating=(bool(hud_state) and not pre_match) or any(t in status for t in SPECTATOR_OR_DEAD_KEYWORDS)
   rows.append({'sec':sec,'counter':count,'spectating':spectating,
                'pre_match':pre_match,'hud_state':hud_state,'notice':notice[0] if notice else None})
  return {**judge(rows,instant,kind),'samples':rows}
 finally:cap.release()

