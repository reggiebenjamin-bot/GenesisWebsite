import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geai_stl as g


class FeedReconcile(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp()
        g.FEED = os.path.join(d, "ours.jsonl")
        g.BACKFILL = os.path.join(d, "back.jsonl")
        self.larry = os.path.join(d, "larry.jsonl")
        os.environ["LARRY_FEED"] = self.larry
        open(self.larry, "w").write('{"received_at":"x","subject":"reply"}\n')
        open(g.BACKFILL, "w").write(json.dumps({"source": "geai.us backfill", "web_lead_id": 21, "name": "Holly Dean"}) + "\n")
        open(g.FEED, "w").write(json.dumps({"source": "geai.us", "web_lead_id": 307, "name": "A"}) + "\n")

    def test_restores_missing_lines_once(self):
        self.assertEqual(g.reconcile_feeds(), 2)
        self.assertEqual(g.reconcile_feeds(), 0)
        lines = open(self.larry).read().splitlines()
        self.assertEqual(len(lines), 3)
        self.assertTrue(any("Holly Dean" in l for l in lines))


class AssessmentAnswers(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp()
        g.ASSESSMENTS = os.path.join(d, "a.jsonl")
        g._Q_LABELS = {"persona": "Which best describes your business", "growth_breakpoint": "What would break first"}
        with open(g.ASSESSMENTS, "w") as fh:
            fh.write(json.dumps({"email": "L@x.com", "received_at": "2026-12-08T23:26:32Z",
                                 "growth_breakpoint": "Manual follow up"}) + "\n")

    def test_answers_added_from_intake_record(self):
        msg = g.with_assessment_answers("2026-12-08 23:26:32", "l@x.com", "Company: Test Co\nAssessment completed.")
        self.assertIn("What would break first: Manual follow up", msg)

    def test_other_lead_not_matched(self):
        msg = g.with_assessment_answers("2026-12-08 23:26:32", "other@x.com", "Assessment completed.")
        self.assertEqual(msg, "Assessment completed.")
        msg = g.with_assessment_answers("2026-12-09 23:26:32", "l@x.com", "Assessment completed.")
        self.assertEqual(msg, "Assessment completed.")


if __name__ == "__main__":
    unittest.main()
