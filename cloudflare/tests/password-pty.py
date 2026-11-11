import os,pty,subprocess,select,time
from pathlib import Path
module=str(Path(__file__).resolve().parents[1]/'senha-terminal.mjs')
fixture='Teste1234!'

def case(name,steps):
 master,slave=pty.openpty()
 code=f"import {{confirmedPassword}} from '{module}'; const value=await confirmedPassword(); console.log(value==={fixture!r}?'MATCH':'BAD');"
 p=subprocess.Popen(['node','--input-type=module','-e',code],stdin=slave,stdout=slave,stderr=slave,close_fds=True,env={**os.environ,"TERM":"xterm-256color"});os.close(slave)
 buf=b''
 def waitfor(target):
  nonlocal buf
  limit=time.monotonic()+5
  while target not in buf:
   if time.monotonic()>limit:raise Exception(name+' timeout '+repr(buf))
   ready,_,_=select.select([master],[],[],0.2)
   if ready:
    try:buf+=os.read(master,8192)
    except OSError:break
  if target not in buf:raise Exception(name+' missing expected output')
  buf=buf.split(target,1)[1]
 try:
  for target,data in steps:
   waitfor(target.encode());
   if isinstance(data,list):
    for part in data:os.write(master,part);time.sleep(0.03)
   else:os.write(master,data)
  waitfor(b'MATCH');p.wait(timeout=3)
  assert p.returncode==0
  print(name+': PASS')
 finally:
  if p.poll() is None:p.kill();p.wait()
  os.close(master)
case('10 caracteres e Enter', [('entrada oculta): ',b'Teste1234!\r'),('Repita exatamente a senha: ',b'Teste1234!\r')])
case('Enter Windows CRLF', [('entrada oculta): ',b'Teste1234!\r\n'),('Repita exatamente a senha: ',b'Teste1234!\r\n')])
case('Colagem protegida do terminal', [('entrada oculta): ',b'\x1b[200~Teste1234!\x1b[201~\r'),('Repita exatamente a senha: ',b'\x1b[200~Teste1234!\x1b[201~\r')])
case('Confirmacao errada e nova tentativa', [('entrada oculta): ',b'Teste1234!\r'),('Repita exatamente a senha: ',b'Outra1234!\r'),('Repita exatamente a senha: ',b'Teste1234!\r')])
case('9 caracteres rejeitados e correcao', [('entrada oculta): ',b'Teste123!\r'),('entrada oculta): ',b'Teste1234!\r'),('Repita exatamente a senha: ',b'Teste1234!\r')])
case('Backspace', [('entrada oculta): ',[b'Teste1234?',b'\x7f',b'!',b'\r']),('Repita exatamente a senha: ',b'Teste1234!\r')])
