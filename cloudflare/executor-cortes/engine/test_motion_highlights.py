import ast,importlib.util,json,tempfile
from pathlib import Path
from types import SimpleNamespace
from collections import deque
import cv2,numpy as np
spec=importlib.util.spec_from_file_location('motion',Path(__file__).with_name('motion_highlights.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
still=np.zeros((90,160,3),np.uint8)
assert m.window_score([m.features(still,still)]*16)==0
uniform={'cut':False,'speed':3.,'detail':.2,'active':.95,'coherence':.99}
assert m.window_score([uniform]*16)==0
burst=[{**uniform,'detail':2.,'coherence':.5,'speed':2.+(i%4)*1.5} for i in range(16)]
assert m.window_score(burst)>=65
assert m.window_score([{**uniform,'speed':20.,'cut':True}]+burst[1:])==0
assert m.window_score([m.features(still,still)]*15+burst[:1])==0
win=lambda t,s:{'inicio':t-4,'fim':t+4,'instante':t,'movimento_score':s}
selected=m.select_windows([win(20,80),win(25,90),win(90,75)],3,excluded=[{'inicio':88,'fim':100}])
assert [x['instante'] for x in selected]==[25]
assert m.select_windows([win(20,80)],0)==[]

from unittest.mock import patch
anchor={'tipo':'ELIMINACAO','kills':1,'motivo':'Abate confirmado em partida ativa (0/100)',
        'inicio':24.,'fim':30.,'instante':24.,'match_floor':0.}
assert m.confirmed_context([])==[]
assert m.confirmed_context([{'tipo':'MOVIMENTACAO','kills':0}])==[]
assert m.confirmed_context([anchor])==[anchor]
assert m.leads_to_result(10,15,0,[anchor])
assert not m.leads_to_result(25,30,0,[anchor]) # Loot after the result is not action context.
assert not m.leads_to_result(1,5,0,[anchor]) # Unrelated earlier movement.
assert not m.leads_to_result(10,15,100,[anchor]) # Different match.
with tempfile.TemporaryDirectory() as directory:
 folder=Path(directory);src=folder/'source.mp4';src.write_bytes(b'fixture')
 j_scan=SimpleNamespace(say=lambda *x:None,seconds=str,
     capture_stream_frames=lambda *x:((t/2,still) for t in range(49)))
 for scenario,alive in [('alive',lambda s:True),('spectator',lambda s:False),('death',lambda s:s<8),('no_event',lambda s:True)]:
  (folder/'gameplay_timeline.json').write_text(json.dumps({'signature':scenario,
      'samples':[{'sec':t/2,'alive':alive(t/2),'floor':0.} for t in range(49)]}))
  index=[0]
  def fake_features(*args):
   index[0]+=1;return burst[index[0]%16]
  with patch.object(m,'features',side_effect=fake_features):
   candidates=m.scan(j_scan,src,24,folder,{'max_clipes_por_live':12},excluded=[] if scenario=='no_event' else [anchor])
  if scenario=='alive':
   assert candidates and all(x['tipo']=='MOVIMENTACAO' and x['kills']==0 for x in candidates)
  else:assert not candidates

# Exercise the actual state machine without OCR imports. A spectator switch
# must block both movement eligibility and elimination events.
source=ast.parse(Path(__file__).with_name('detector_local.py').read_text())
scan=next(n for n in source.body if isinstance(n,ast.FunctionDef) and n.name=='scan')
inner=[n for n in scan.body if isinstance(n,ast.FunctionDef) and n.name in ('consume_event','consume')]
module=ast.Module(body=ast.parse('''def harness(rows,j):
 interval=1.5;skip_initial=0.;match_state='PRE_MATCH';match_start_sec=0.;spectating_since=-1.;pre_match_until=0.
 events=[];pending=[];confirmed=[];state_samples=[];base=None;candidate=None;candidate_sec=None;streak=0;last_count_sec=-1.
 zero_streak=0;missing_since=-1.;last_kill_confirmed_sec=-999;db=[];flux=[]
''').body,type_ignores=[])
module.body[0].body+=inner+ast.parse('''for row in rows:consume(row)
return events,state_samples
''').body
import difflib,re
ns={'difflib':difflib,'re':re};exec(compile(ast.fix_missing_locations(module),'state-check','exec'),ns)
event=lambda sec,kind,ocr,combat,evidence:SimpleNamespace(sec=sec,kind=kind,ocr=ocr)
j=SimpleNamespace(say=lambda *x:None,seconds=str,activity_at=lambda *x:0,Event=event)
row=lambda s,c,**kw:{'sec':s,'counter':c,'found':[],**kw}
events,timeline=ns['harness']([row(1.5,0),row(3,0),row(4.5,0),row(6,0),row(7.5,0,spectating=True),row(9,1),row(10.5,1),row(12,1)],j)
assert any(r['alive'] for r in timeline[:4])
assert not any(r['alive'] for r in timeline[4:]) and not events
events,timeline=ns['harness']([row(1.5,0,pre_match=True),row(3,0),row(4.5,0)],j)
assert not any(r['alive'] for r in timeline)
print('PASS: estático, pan uniforme, giro isolado, corte de cena, sequência dinâmica, duplicação, sobreposição com abates, bloqueio de espectador e lobby.')


