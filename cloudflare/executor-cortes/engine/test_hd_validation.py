import unittest,json,sys
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path
from hd_validation import judge,verify

class HdValidationTest(unittest.TestCase):
 def test_observations_from_four_downloaded_actual_clips(self):
  fixture=json.loads(Path(__file__).with_name('hd_validation_fixtures.json').read_text())
  for row in fixture['cases']:
   with self.subTest(row['case']):
    self.assertEqual(judge(row['samples'],row['instant'],row['kind'])['ok'],row['expected'])
 def rows(self,before,after):
  return [dict(sec=s,counter=before if s<22 else after) for s in range(17,34)]
 def test_real_recorded_false_candidate_unchanged_five(self):
  self.assertFalse(judge(self.rows(5,5),25,'ELIMINACAO')['ok'])
 def test_real_recorded_counter_three_to_four(self):
  proof=judge(self.rows(3,4),25,'ELIMINACAO')
  self.assertTrue(proof['ok']);self.assertEqual(proof['kills'],1)
 def test_one_wrong_digit_does_not_create_a_kill(self):
  rows=self.rows(5,5);rows[2]['counter']=4
  self.assertFalse(judge(rows,25,'ELIMINACAO')['ok'])
 def test_missing_or_unstable_counter_is_not_a_result(self):
  self.assertFalse(judge(self.rows(None,4),25,'ELIMINACAO')['ok'])
 def test_spectated_players_counter_cannot_confirm_a_kill(self):
  rows=self.rows(3,4);rows[6]['spectating']=True
  self.assertFalse(judge(rows,25,'ELIMINACAO')['ok'])
 def test_central_knock_is_distinct_from_elimination(self):
  rows=self.rows(5,5);rows[8]['notice']='DERRUBADA';rows[9]['notice']='DERRUBADA'
  proof=judge(rows,25,'DERRUBADA');self.assertTrue(proof['ok']);self.assertEqual(proof['kind'],'DERRUBADA')
  self.assertFalse(judge(rows,25,'ELIMINACAO')['ok'])
 def test_counter_change_cannot_be_called_a_victory(self):
  self.assertFalse(judge(self.rows(3,4),25,'VITORIA')['ok'])
 def test_future_spectator_frames_cannot_supply_counter_proof(self):
  rows=self.rows(3,3)
  for row in rows:
   if row['sec']>=26:row['counter']=4
  rows[9]['spectating']=True
  self.assertFalse(judge(rows,25,'ELIMINACAO')['ok'])
 def test_death_after_confirmed_result_preserves_the_kill(self):
  rows=self.rows(3,4);rows[13]['spectating']=True
  self.assertTrue(judge(rows,25,'ELIMINACAO')['ok'])
 def test_verify_checks_hud2_on_every_original_frame(self):
  calls=[]
  cap=SimpleNamespace(isOpened=lambda:True,get=lambda prop:60 if prop==1 else 1,
   set=lambda *a:None,read=lambda:(True,object()),release=lambda:None)
  reader=SimpleNamespace(icon_scores=lambda frame:(.1,.9),
   state=lambda frame,scores,check_text:(calls.append(check_text) or 'ESPECTADOR_ICONE'),
   counter=lambda *a:4,read=lambda *a:[])
  modules={'cv2':SimpleNamespace(VideoCapture=lambda path:cap,CAP_PROP_FRAME_COUNT=1,
   CAP_PROP_FPS=2,CAP_PROP_POS_MSEC=3),
   'detector_local':SimpleNamespace(Reader=lambda:reader,PRE_MATCH_KEYWORDS=('WAITING',),
    SPECTATOR_OR_DEAD_KEYWORDS=('SPECTATING',)),
   'detector_v8':SimpleNamespace(classify=lambda *a:('ELIMINACAO',1))}
  with patch.dict(sys.modules,modules):proof=verify('unused.mp4',25,'ELIMINACAO',str.upper,reader)
  self.assertEqual(len(calls),17)
  self.assertTrue(all(calls))
  self.assertTrue(all(row['spectating'] for row in proof['samples']))
  self.assertFalse(proof['ok'])

if __name__=='__main__':unittest.main()

