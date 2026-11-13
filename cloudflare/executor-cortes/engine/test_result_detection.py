"""Regression tests exercising production functions without OCR model imports."""
import ast,difflib,re,runpy,unicodedata
import numpy as np
from pathlib import Path
from types import SimpleNamespace

folder=Path(__file__).parent
motion=runpy.run_path(str(folder/'test_motion_highlights.py'))
harness=motion['ns']['harness'];j=motion['j'];row=motion['row']

def sequence(values,start=1.5):
    return [row(start+i*1.5,value) for i,value in enumerate(values)]

# A repeated wrong digit must not permanently discard later own kills.
events,timeline=harness(sequence([0]*3+[8]*3+[0]*3+[1]*3),j)
assert len(events)==1 and events[0].kind=='ELIMINACAO'
assert not any(r['alive'] for r in timeline[5:8])
assert timeline[-1]['alive']

# Do not adopt a jumped baseline and then count the watched enemy's next kill.
events,timeline=harness(sequence([0]*3+[8]*3+[9]*3),j)
assert not events and not timeline[-1]['alive']

# Explicit spectator evidence overrides all baseline recovery.
events,timeline=harness(sequence([0]*3)+[row(6,0,spectating=True)]+sequence([0]*3+[1]*3,7.5),j)
assert not events and not timeline[-1]['alive']

def load_functions(path,names,scope):
    tree=ast.parse(path.read_text())
    nodes=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in names]
    exec(compile(ast.fix_missing_locations(ast.Module(body=nodes,type_ignores=[])),str(path),'exec'),scope)

normalize=lambda value:unicodedata.normalize('NFKD',value).encode('ascii','ignore').decode().upper().strip()
scope={'re':re};load_functions(folder/'detector_v8.py',{'classify','clips'},scope)
classify=scope['classify']
assert classify('ATORDOAMENTO!\niPeixinho!',normalize)==('DERRUBADA','knock')
assert classify('KNOCKED DOWN\nOpponent',normalize)==('DERRUBADA','knock')
assert classify('ESCU DO QUEBRADO X2\n+294 EXP',normalize) is None
assert classify('ABRIU RECIPIENTE\n+150 EXP',normalize) is None
assert classify('Colega nocauteou Inimigo com uma espingarda',normalize) is None
assert classify('SPECTATING\nATORDOAMENTO!',normalize) is None

# Knock notices need temporal confirmation; they never inflate kill totals.
notice={'kind':'DERRUBADA','key':'knock','raw':'ATORDOAMENTO!','confidence':.9}
rows=sequence([5]*3)+[dict(row(6,5),found=[notice]),dict(row(6.4,5),found=[notice])]
events,timeline=harness(rows,j)
assert len(events)==1 and events[0].kind=='DERRUBADA'
own_result_then_death,_=harness(rows+[row(7,5,spectating=True)],j)
assert len(own_result_then_death)==1 # Death must not erase confirmed own results.
events_spectated,_=harness(sequence([5]*3)+[row(5,5,spectating=True)]+rows[3:],j)
assert not events_spectated

# End-to-end clip classification preserves the result type and zero kills.
local_scope={'re':re,'np':np,'base_clips':scope['clips']}
load_functions(folder/'detector_local.py',{'clips','source_ev_with_meta','smart_combat_start'},local_scope)
assert local_scope['smart_combat_start'](100,75,np.zeros(150),np.zeros(150),0)==75
assert local_scope['smart_combat_start'](100,75,np.zeros(150),np.zeros(150),80)==80
event=SimpleNamespace(sec=20.,kind='DERRUBADA',ocr='ATORDOAMENTO! [FLOOR:0.0]',combat=0.,evidence='fixture')
auto,review,extra=local_scope['clips'](j,[event],60,{'max_clipes_por_live':12})
assert len(auto+review+extra)==1
cut=(auto+review+extra)[0]
assert cut['tipo']=='DERRUBADA' and cut['kills']==0 and cut['derrubadas']==1
assert cut['motivo'].startswith('Derrubada confirmada em partida ativa')
print('PASS: OCR jump recovery, uncertain enemy counters, explicit death guard, central knock notices, temporal confirmation, zero fake kills and knock clip output.')
