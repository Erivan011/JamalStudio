import unittest,json
from pathlib import Path
from hd_validation import judge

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

if __name__=='__main__':unittest.main()
