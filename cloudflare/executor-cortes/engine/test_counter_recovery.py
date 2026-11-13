"""Run the real state function without importing OCR/runtime dependencies."""
import ast, difflib, sys
from pathlib import Path
from types import SimpleNamespace

def run(path,rows):
    tree=ast.parse(Path(path).read_text())
    scan=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='scan')
    consume=next(n for n in scan.body if isinstance(n,ast.FunctionDef) and n.name=='consume_event')
    for i,node in enumerate(consume.body):
        if isinstance(node,ast.Nonlocal):consume.body[i]=ast.copy_location(ast.Global(names=node.names),node)
    env=dict(skip_initial=0,interval=1.5,match_state='PRE_MATCH',match_start_sec=0,
        spectating_since=-1,pre_match_until=0,pending=[],base=None,candidate=None,
        candidate_sec=None,streak=0,last_count_sec=-1,zero_streak=0,missing_since=-1,
        last_kill_confirmed_sec=-999,events=[],confirmed=[],db=[],flux=[],difflib=difflib)
    env['j']=SimpleNamespace(say=lambda *a:None,seconds=str,activity_at=lambda *a:0,
        Event=lambda sec,kind,*a:SimpleNamespace(sec=sec,kind=kind))
    exec(compile(ast.fix_missing_locations(ast.Module(body=[consume],type_ignores=[])),'state','exec'),env)
    for sec,value,extra in rows:env['consume_event'](dict(sec=sec,counter=value,found=[],**extra))
    return env['match_state'],len(env['events'])

def readings(start,values):return [(start+i*1.5,v,{}) for i,v in enumerate(values)]

path=sys.argv[1] if len(sys.argv)>1 else Path(__file__).with_name('detector_local.py')
prefix=readings(1.5,[4]*3+[18]*3)
# Return after 40 seconds: the original recovery deadline has expired.
late=prefix+readings(40,[4]*3+[5]*3)
assert run(path,late)==('ALIVE',1),run(path,late)
assert run(path,prefix+readings(40,[18]*3+[19]*3))==('COUNTER_UNCERTAIN',0)
assert run(path,prefix+readings(40,[4,None,4,None,4]))==('COUNTER_UNCERTAIN',0)
dead=prefix+[(20,None,{'spectating':True})]+readings(40,[4]*3+[5]*3)
assert run(path,dead)==('DEAD_SPECTATING',0)
assert run(path,prefix+[(20,None,{'pre_match':True})]+readings(40,[0]*3+[1]*3))==('ALIVE',1)
print('PASS: late recovery, no jumped-baseline kills, consecutive evidence, explicit spectator protection, new match.')
