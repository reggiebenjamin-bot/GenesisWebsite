import json, os, sqlite3, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geai_stl as g


class MailBuild(unittest.TestCase):
    def test_autoreply_copy(self):
        m = g.build_autoreply("holly DEAN", "h@acme.com", "info@geai.us")
        self.assertEqual(m["Subject"], "Got your request, Holly")
        body = m.get_body(("plain",)).get_content()
        self.assertTrue(body.startswith("Hi Holly, thanks for reaching out to Genesis AI. I've got your request."))
        self.assertIn(g.BOOKING, body)
        self.assertIn("Or reply with a good number and time, and we'll call you.", body)
        self.assertNotIn("Larry", body)
        self.assertIn('Reggie Benjamin, Genesis AI, 508 Pat Booker Rd, Universal City, TX 78148.\nReply "remove" to opt out.', body)
        self.assertNotIn("Genesis is software. We do not lend, place or arrange funding.", body)
        self.assertEqual(m["To"], "h@acme.com")

    def test_first_name_fallback(self):
        for n in ("", "   ", "123", "TEST"):
            self.assertEqual(g.first_name(n), "there")
        self.assertEqual(g.build_autoreply("", "a@b.co", "info@geai.us")["Subject"], "Got your request, there")
        self.assertEqual(g.first_name("DAvid"), "DAvid")

    def test_alert_subject_and_tags(self):
        lead = {"name": "Jane Roe", "company": "Acme", "email": "j@acme.com", "phone": "2105550199",
                "message": "need help", "form": "consultation", "submitted_ct": "x"}
        self.assertEqual(g.build_alert(lead, "info@geai.us", [], "sent")["Subject"], "New Genesis lead: Jane Roe (Acme)")
        self.assertTrue(g.build_alert(lead, "info@geai.us", ["fake phone"], "x")["Subject"].startswith("[JUNK] "))
        lead["name"] = "[TEST] Jane"
        self.assertTrue(g.build_alert(lead, "info@geai.us", [], "x")["Subject"].startswith("[TEST] "))
        self.assertEqual(g.build_alert(lead, "info@geai.us", [], "x")["To"], "rb@powerlandgroup.com")

    def test_split_company(self):
        self.assertEqual(g.split_message("Company: Acme\nhello"), ("Acme", "hello"))
        self.assertEqual(g.split_message("hello"), ("", "hello"))

    def test_sms_copy(self):
        t = g.build_sms("Sam Jones")
        self.assertTrue(t.startswith("Hi Sam, it's Larry with Genesis AI."))
        self.assertTrue(t.endswith("Reply STOP to opt out."))


class Junk(unittest.TestCase):
    def test_fake_numbers(self):
        self.assertTrue(g.fake_phone("+44 4444 444444"))
        self.assertTrue(g.fake_phone("+44 444 123 4567"))
        self.assertTrue(g.fake_phone("1111111111"))
        self.assertTrue(g.fake_phone("123-456-7890"))
        self.assertFalse(g.fake_phone("(210) 867-4421"))
        self.assertFalse(g.fake_phone(""))

    def test_disposable_empty(self):
        self.assertIn("disposable email, empty message", g.junk_reasons("A B", "x@mailinator.com", "", ""))
        self.assertEqual(g.junk_reasons("A B", "x@mailinator.com", "", "real question"), [])
        self.assertEqual(g.junk_reasons("Jane", "j@acme.com", "2108674421", ""), [])

    def test_email_validity(self):
        self.assertTrue(g.email_ok("j@acme.com"))
        for bad in ("", "nope", "a@b", "x@example.com", "lead@test.example.invalid"):
            self.assertFalse(g.email_ok(bad))


class WrlGuard(unittest.TestCase):
    def test_never_wrl_number(self):
        for n in ("(361) 454-1110", "3614541110", "+1 361 454 1110", "13614541110"):
            self.assertTrue(g.is_wrl_number(n))
            self.assertFalse(g.sms_from_allowed(n))
        self.assertTrue(g.sms_from_allowed("+12105559343"))
        self.assertFalse(g.sms_from_allowed(""))

    def test_wrl_rows(self):
        self.assertTrue(g.is_wrl_row("wrlfunding.com:apply"))
        self.assertFalse(g.is_wrl_row("geai.us:consultation"))


class Worker(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.db = os.path.join(self.d, "l.db")
        c = sqlite3.connect(self.db)
        c.execute("create table web_leads(id integer primary key, ts text, src text, want text, name text, phone text, email text, property text, message text)")
        c.execute("insert into web_leads(ts,src,name,phone,email,message) values('2026-12-08 23:00:00','geai.us:consultation','Old Lead','2108674421','old@acme.com','')")
        c.commit(); c.close()
        g.DB, g.STATE, g.FEED = self.db, os.path.join(self.d, "s.json"), os.path.join(self.d, "feed.jsonl")
        self.sent = []
        g.smtp_send = lambda msg, cfg: self.sent.append(msg)
        g.opted_out = lambda db, email: False
        g.env = lambda k, d="": {"GEAI_SMTP_USER": "info@geai.us"}.get(k, d)

    def add(self, **kw):
        c = sqlite3.connect(self.db)
        c.execute("insert into web_leads(ts,src,name,phone,email,message) values('2026-12-08 23:05:00',?,?,?,?,?)",
                  (kw.get("src", "geai.us:consultation"), kw["name"], kw.get("phone", ""), kw.get("email", ""), kw.get("message", "")))
        c.commit(); c.close()

    def test_seed_then_flag_off_alerts_and_logs(self):
        os.environ.pop("SPEED_TO_LEAD_AUTOREPLY", None)
        g.main([])  # seeds; old lead is never touched
        self.assertEqual(self.sent, [])
        self.add(name="Jane Roe", email="j@acme.com", phone="2108674421", message="Company: Acme\nCall me")
        self.add(name="Other", src="plg.capital:intake", email="o@x.com")
        g.main([])
        self.assertEqual([m["To"] for m in self.sent], ["rb@powerlandgroup.com"])
        line = json.loads(open(g.FEED).read().splitlines()[-1])
        self.assertEqual((line["name"], line["company"], line["auto_reply_sent"]), ("Jane Roe", "Acme", False))

    def test_flag_on_replies_once_and_skips_junk(self):
        g.main([])
        os.environ["SPEED_TO_LEAD_AUTOREPLY"] = "on"
        try:
            self.add(name="Jane Roe", email="j@acme.com", message="hi")
            self.add(name="Spam", email="s@mailinator.com", phone="+44 4444 444444")
            g.main([]); g.main([])
        finally:
            os.environ.pop("SPEED_TO_LEAD_AUTOREPLY", None)
        subjects = [m["Subject"] for m in self.sent]
        self.assertEqual(subjects.count("Got your request, Jane"), 1)
        self.assertEqual(len(self.sent), 3)
        self.assertTrue(any(s.startswith("[JUNK] ") for s in subjects))


if __name__ == "__main__":
    unittest.main()


class FollowUpFixes(unittest.TestCase):
    def test_bracket_tag_stripped_before_first_name(self):
        self.assertEqual(g.first_name("[TEST] Larry Speed Check"), "Larry")
        self.assertEqual(g.first_name("[test] holly dean"), "Holly")
        self.assertEqual(g.first_name("[TEST]"), "there")
        self.assertEqual(g.build_autoreply("[TEST] Larry Speed Check", "a@b.co", "info@geai.us")["Subject"],
                         "Got your request, Larry")

    def test_footer_address_and_optout_unchanged(self):
        body = g.build_autoreply("Jane", "j@acme.com", "info@geai.us").get_body(("plain",)).get_content()
        self.assertTrue(body.rstrip().endswith(
            'Reggie Benjamin, Genesis AI, 508 Pat Booker Rd, Universal City, TX 78148.\nReply "remove" to opt out.'))

    def test_test_alert_tag_present(self):
        lead = {"name": "[TEST] Jane", "company": "Acme", "email": "j@acme.com", "phone": "",
                "message": "", "form": "assessment", "submitted_ct": "x"}
        self.assertEqual(g.build_alert(lead, "info@geai.us", [], "x")["Subject"],
                         "[TEST] New Genesis lead: [TEST] Jane (Acme)")
        self.assertEqual(g.junk_reasons("[TEST] Jane", "j@acme.com", "", ""), [], "test leads still get the auto reply")

    def test_assessment_answers_extracted(self):
        msg = "Assessment completed.\nResults: Follow-Up Dependency\nWhich best describes your business: Brokerage"
        self.assertEqual(g.answer_lines(msg), ["Which best describes your business: Brokerage"])

    def test_feed_is_our_own_file(self):
        self.assertTrue(g.FEED.endswith("geai_form_leads.jsonl"))


class AutoReplyCopyV2(unittest.TestCase):
    def parts(self, name="Jane Roe"):
        m = g.build_autoreply(name, "j@acme.com", "info@geai.us")
        plain = m.get_body(("plain",)).get_content()
        html_part = m.get_body(("html",))
        return m, plain, (html_part.get_content() if html_part else "")

    def test_one_signer(self):
        m, plain, htm = self.parts()
        self.assertNotIn("Larry", plain)
        self.assertNotIn("Larry", htm)
        self.assertEqual(plain.count("Reggie Benjamin, Genesis AI"), 1)

    def test_pick_a_time_link(self):
        m, plain, htm = self.parts()
        self.assertIn('<a href="%s">Pick a time</a>' % g.BOOKING.replace("&", "&amp;"), htm)
        self.assertIn("Pick a time (%s)" % g.BOOKING, plain)
        self.assertNotIn("slot here: https://", plain)

    def test_disclaimer_absent_from_email(self):
        m, plain, htm = self.parts()
        self.assertFalse(g.INCLUDE_SOFTWARE_DISCLAIMER)
        self.assertNotIn("Genesis is software. We do not lend, place or arrange funding.", plain)
        self.assertNotIn("Genesis is software. We do not lend, place or arrange funding.", htm)
        self.assertTrue(plain.rstrip().endswith(
            'Reggie Benjamin, Genesis AI, 508 Pat Booker Rd, Universal City, TX 78148.\nReply "remove" to opt out.'))

    def test_new_booking_sentence_in_both_parts(self):
        m, plain, htm = self.parts()
        self.assertIn("The fastest way to get time with me is to pick a time here: Pick a time (", plain)
        self.assertIn('The fastest way to get time with me is to pick a time here: <a href=', htm)
        self.assertNotIn("pick a slot here", plain)
        self.assertNotIn("pick a slot here", htm)

    def test_disclaimer_flag_can_turn_back_on(self):
        old = g.INCLUDE_SOFTWARE_DISCLAIMER
        try:
            g.INCLUDE_SOFTWARE_DISCLAIMER = True
            self.assertIn("Genesis is software. We do not lend, place or arrange funding.", g.footer_text())
        finally:
            g.INCLUDE_SOFTWARE_DISCLAIMER = old

    def test_no_dash_punctuation_or_pricing(self):
        m, plain, htm = self.parts()
        body = plain.split("Pick a time (")[0] + plain.split(g.BOOKING + ")")[-1]
        for bad in (" - ", " — ", "$", "price", "pricing"):
            self.assertNotIn(bad, body)
