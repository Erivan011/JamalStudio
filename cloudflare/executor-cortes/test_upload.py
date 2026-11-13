import tempfile,unittest
from pathlib import Path
from conector import Api

class UploadTest(unittest.TestCase):
 def test_bounded_confirmed_parts_then_complete(self):
  api=Api({});calls=[];progress=[]
  def request(path,data,headers,**kwargs):
   part=headers['X-Jamal-Part'];calls.append((part,len(data)))
   return {'id':'fixture','complete':True} if part=='complete' else {'id':'fixture','part':int(part),'size':len(data)}
  api.request=request
  with tempfile.TemporaryDirectory() as folder:
   path=Path(folder)/'clip.mp4';path.write_bytes(b'x'*500000)
   self.assertTrue(api.upload(path,{'id':'fixture'},lambda sent,total:progress.append((sent,total)))['complete'])
  self.assertEqual(calls,[('0',196608),('1',196608),('2',106784),('complete',0)])
  self.assertEqual(progress[-1],(500000,500000))
 def test_already_stored_does_not_upload_again(self):
  api=Api({});calls=[]
  def request(*args,**kwargs):calls.append(args);return {'id':'fixture','alreadyStored':True}
  api.request=request
  with tempfile.TemporaryDirectory() as folder:
   path=Path(folder)/'clip.mp4';path.write_bytes(b'x'*500000)
   self.assertTrue(api.upload(path,{'id':'fixture'})['alreadyStored'])
  self.assertEqual(len(calls),1)
 def test_wrong_acknowledgement_never_commits(self):
  api=Api({});api.request=lambda *args,**kwargs:{'id':'fixture','part':999,'size':196608}
  with tempfile.TemporaryDirectory() as folder:
   path=Path(folder)/'clip.mp4';path.write_bytes(b'x'*500000)
   with self.assertRaises(RuntimeError):api.upload(path,{'id':'fixture'})

if __name__=='__main__':unittest.main()
