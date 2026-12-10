#!/usr/bin/env python3
"""geai.us speed to lead (runs on the Genesis VPS every 30 seconds).

Every geai.us form already mirrors into web_leads through /api/web_lead.
For each new geai.us row this worker:
  1. emails Reginald an alert (always, junk tagged),
  2. emails the lead the auto reply when SPEED_TO_LEAD_AUTOREPLY=on
     (skipped for junk, invalid email, opted out, Wind River rows),
  3. appends one JSON line to Larry's feed.
SMS is not sent: the geai.us forms do not capture text consent yet.
Never sends from the Wind River number. Reads leads.db read only.
First run seeds the cursor, so old leads are never auto replied.
Rollback: systemctl disable --now geai-stl.timer
"""
import datetime as dt
import html
import json
import os
import re
import smtplib
import sqlite3
import ssl
import sys
import zoneinfo
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

DB = os.environ.get("LEADSCOUT_DB", "/var/lib/leadscout/leads.db")
STATE = os.environ.get("GEAI_STL_STATE", "/var/lib/leadscout/geai_stl_state.json")
# Our own file. Larry's replies feed (genesis_replies.jsonl) is rebuilt and atomically
# replaced by /opt/stl/genesis_replies_feed.py after every IMAP poll, which wipes
# appended lines, so geai.us form leads go here instead.
FEED = os.environ.get("GEAI_STL_FEED", "/home/grokbot/feeds/geai_form_leads.jsonl")
# geai.us leads appended to Larry's replies feed before that file was rebuilt (kept as a backup copy).
BACKFILL = os.environ.get("GEAI_STL_BACKFILL", "/home/grokbot/feeds/geai_form_leads_backfill.jsonl")
ASSESSMENTS = os.environ.get("GEAI_STL_ASSESSMENTS", "/var/lib/genesis-intake/assessments.jsonl")
ENV_FILE = os.environ.get("LEADSCOUT_ENV_FILE", "/opt/leadscout/.env")
ALERT_TO = os.environ.get("GEAI_STL_ALERT_TO", "rb@powerlandgroup.com")
CT = zoneinfo.ZoneInfo("America/Chicago")
WRL_NUMBER = "3614541110"
WRL_WORDS = ("windriver", "wind river", "wrl", "wrlfunding")
BOOKING = ("https://bookings.cloud.microsoft/bookwithme/user/9aad5fd73bf342e9a8b09822b37992b7"
           "@powerlandgroup.com/meetingtype/cvb9rpVoQk-7DmTJ8bwGTQ2?anonymous&ismsaljsauthenabled&ep=mcard")
# Pending Reginald's decision. Set to False to drop the disclaimer line from the auto reply footer.
# Dropped from the auto reply email per Reginald, Dec 9 2026 8:34 PM CT. The website copy is unchanged.
INCLUDE_SOFTWARE_DISCLAIMER = False
DISCLAIMER = "Genesis is software. We do not lend, place or arrange funding."
SIGNER = "Reggie Benjamin, Genesis AI"


def footer_text():
    lines = [SIGNER + ", 508 Pat Booker Rd, Universal City, TX 78148."]
    if INCLUDE_SOFTWARE_DISCLAIMER:
        lines.append(DISCLAIMER)
    lines.append('Reply "remove" to opt out.')
    return "\n".join(lines)


FOOTER = footer_text()
LINK_TEXT = "Pick a time"
SMS_TEXT = ("Hi {first_name}, it's Larry with Genesis AI. Got your request. Grab a time with Reggie here: "
            "{booking}, or reply with a good time to call. Reply STOP to opt out.")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$")
DISPOSABLE = {"mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org",
              "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com",
              "maildrop.cc", "fakeinbox.com", "throwawaymail.com", "mailnesia.com", "emailondeck.com"}
TEST_RE = re.compile(r"\[test\]", re.I)


def env(key, default=""):
    if os.environ.get(key):
        return os.environ[key]
    try:
        with open(ENV_FILE, encoding="utf-8") as fh:
            for line in fh:
                if line.strip().startswith(key + "="):
                    return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return default


def autoreply_on():
    return os.environ.get("SPEED_TO_LEAD_AUTOREPLY", "").strip().lower() in ("on", "1", "true", "yes")


def digits(value):
    return "".join(ch for ch in str(value or "") if ch.isdigit())


def is_wrl_number(value):
    d = digits(value)
    return len(d) >= 10 and d[-10:] == WRL_NUMBER


def sms_from_allowed(number):
    """WRL guard: a Genesis text may never leave from the Wind River line."""
    return bool(digits(number)) and not is_wrl_number(number)


def is_wrl_row(src, message=""):
    return any(word in (src or "").lower() for word in WRL_WORDS)


def first_name(name):
    cleaned = re.sub(r"^(\s*\[[^\]]*\])+", "", str(name or ""))
    parts = cleaned.strip().split()
    if not parts:
        return "there"
    first = re.sub(r"[^A-Za-z'\-]", "", parts[0])
    if not first or first.lower() in ("test", "na", "n/a", "none", "x"):
        return "there"
    return first[:1].upper() + first[1:].lower() if first.isupper() or first.islower() else first


def split_message(message):
    """The site puts 'Company: X' on the first line; return (company, rest)."""
    lines = str(message or "").splitlines()
    if lines and lines[0].lower().startswith("company:"):
        return lines[0].split(":", 1)[1].strip(), "\n".join(lines[1:]).strip()
    return "", str(message or "").strip()


def fake_phone(phone):
    d = digits(phone)
    if not d:
        return False
    if d.startswith("44") and d[2:5] == "444":
        return True
    core = d[-10:]
    if len(set(core)) <= 2:
        return True
    if core in ("1234567890", "0123456789", "9876543210") or core[3:6] == "555" and core[6:8] == "01":
        return True
    return False


def junk_reasons(name, email, phone, message):
    reasons = []
    email = str(email or "").strip()
    domain = email.rsplit("@", 1)[-1].lower() if "@" in email else ""
    if fake_phone(phone):
        reasons.append("fake phone")
    if domain in DISPOSABLE and not str(message or "").strip():
        reasons.append("disposable email, empty message")
    if re.search(r"https?://|www\.", str(name or ""), re.I):
        reasons.append("link in name")
    if not str(name or "").strip():
        reasons.append("no name")

    return reasons


def email_ok(email):
    email = str(email or "").strip()
    if not EMAIL_RE.match(email):
        return False
    return not re.search(r"@(example\.(com|org|net)|[^@]*\.invalid)$", email, re.I)


def build_autoreply(name, email, sender):
    fn = first_name(name)
    msg = EmailMessage()
    msg["Subject"] = "Got your request, %s" % fn
    msg["From"] = formataddr(("Genesis AI", sender))
    msg["To"] = email
    msg["Reply-To"] = sender
    msg["Message-ID"] = make_msgid(domain=sender.split("@")[-1] if "@" in sender else "geai.us")
    plain = (
        "Hi %s, thanks for reaching out to Genesis AI. I've got your request. The fastest way to get time "
        "with me is to pick a time here: %s (%s). Or reply with a good number and time, and we'll call you."
        "\n\n%s\n" % (fn, LINK_TEXT, BOOKING, footer_text()))
    msg.set_content(plain)
    esc = html.escape
    footer_html = "<br>".join(esc(line) for line in footer_text().splitlines())
    msg.add_alternative(
        "<p>Hi %s, thanks for reaching out to Genesis AI. I've got your request. The fastest way to get time "
        "with me is to pick a time here: <a href=\"%s\">%s</a>. Or reply with a good number and time, "
        "and we'll call you.</p><p>%s</p>" % (esc(fn), esc(BOOKING, quote=True), esc(LINK_TEXT), footer_html),
        subtype="html")
    return msg


def build_sms(name):
    return SMS_TEXT.format(first_name=first_name(name), booking=BOOKING)


def build_alert(lead, sender, junk, autoreply_status):
    test = bool(TEST_RE.search(lead["name"] or "") or TEST_RE.search(lead["message"] or ""))
    company = lead["company"] or "no company"
    subject = "New Genesis lead: %s (%s)" % (lead["name"] or "no name", company)
    if junk:
        subject = "[JUNK] " + subject
    if test:
        subject = "[TEST] " + subject
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr(("Genesis speed to lead", sender))
    msg["To"] = ALERT_TO
    if lead["email"] and email_ok(lead["email"]):
        msg["Reply-To"] = lead["email"]
    body = [
        "New lead from geai.us. Reach out now.",
        "",
        "Name: %s" % (lead["name"] or ""),
        "Company: %s" % (lead["company"] or ""),
        "Email: %s" % (lead["email"] or ""),
        "Phone: %s" % (lead["phone"] or ""),
        "Form: %s" % lead["form"],
        "Submitted: %s" % lead["submitted_ct"],
        "",
        "Message:",
        lead["message"] or "(none)",
        "",
        "Auto reply: %s" % autoreply_status,
        "Text: not sent (geai.us forms do not capture text consent yet)",
    ]
    if junk:
        body += ["", "Tagged junk: %s" % ", ".join(junk)]
    msg.set_content("\n".join(body) + "\n")
    return msg


def smtp_send(msg, cfg):
    host, port, user, password = cfg
    ctx = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, context=ctx, timeout=20) as s:
            s.login(user, password)
            s.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=20) as s:
            s.starttls(context=ctx)
            s.login(user, password)
            s.send_message(msg)


def opted_out(db, email):
    try:
        root = os.environ.get("LEADSCOUT_ROOT", "/opt/leadscout/current")
        if root not in sys.path:
            sys.path.insert(0, root)
        import optout
        return bool(optout.blocked(db, email=email, where="geai_stl"))
    except Exception:
        return True  # fail closed


_Q_LABELS = None


def assessment_question_labels():
    """Question id -> label, read from the website's assessment question list when staged."""
    global _Q_LABELS
    if _Q_LABELS is None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assessment_questions.json")
        try:
            with open(path) as fh:
                _Q_LABELS = json.load(fh)
        except Exception:
            _Q_LABELS = {}
    return _Q_LABELS


def _utc(ts):
    try:
        return dt.datetime.strptime(str(ts)[:19].replace("T", " "), "%Y-%m-%d %H:%M:%S").replace(tzinfo=dt.timezone.utc)
    except Exception:
        return None


def assessment_record(ts, email):
    """The full assessment submission the Genesis intake saved, matched by email within 10 minutes."""
    want = _utc(ts)
    email = str(email or "").strip().lower()
    if not want or not email:
        return None
    best = None
    try:
        with open(ASSESSMENTS) as fh:
            for raw in fh:
                try:
                    rec = json.loads(raw)
                except Exception:
                    continue
                if str(rec.get("email") or "").strip().lower() != email:
                    continue
                got = _utc(rec.get("received_at") or rec.get("submitted_at"))
                if not got or abs((got - want).total_seconds()) > 600:
                    continue
                best = rec
    except OSError:
        return None
    return best


def with_assessment_answers(ts, email, message):
    labels = assessment_question_labels()
    rec = assessment_record(ts, email)
    if not rec or not labels:
        return message
    have = str(message or "")
    extra = []
    for qid, label in labels.items():
        value = rec.get(qid)
        if isinstance(value, list):
            value = ", ".join(str(v) for v in value)
        value = str(value or "").strip()
        if not value:
            continue
        line = "%s: %s" % (label, value)
        if line not in have:
            extra.append(line)
    return "\n".join([have.rstrip()] + extra) if extra else message


def answer_lines(message):
    """Assessment answer lines look like "<question>: <answer>"."""
    out = []
    for raw in str(message or "").splitlines():
        line = raw.strip()
        if not line or line in ("Assessment completed.", "Asked for a consultation.") or line.startswith("Results:"):
            continue
        out.append(line)
    return out


def to_ct(ts):
    try:
        t = dt.datetime.strptime(ts, "%Y-%m-%d %H:%M:%S").replace(tzinfo=dt.timezone.utc)
        return t.astimezone(CT)
    except Exception:
        return dt.datetime.now(CT)


def load_state():
    try:
        with open(STATE) as fh:
            state = json.load(fh)
    except Exception:
        state = {}
    if state.get("last_id") == -1:
        # Explicit test reset only: reprocess from the start of web_leads.
        state["last_id"] = 0
    return state


def save_state(state):
    tmp = STATE + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(state, fh)
    os.replace(tmp, STATE)


def read_lines(path):
    try:
        with open(path) as fh:
            return [l for l in fh.read().splitlines() if l.strip()]
    except OSError:
        return []


def key_of(line):
    try:
        d = json.loads(line)
    except Exception:
        return None
    return (d.get("source"), d.get("web_lead_id"), str(d.get("name") or "").lower())


def reconcile_feeds():
    """Keep our lines in Larry's replies feed. That file is rebuilt from the database and
    atomically replaced after each IMAP poll, so lines appended to it disappear. We keep a
    durable copy in FEED and re-append any of our lines that went missing."""
    larry = os.environ.get("LARRY_FEED", "/home/grokbot/feeds/genesis_replies.jsonl")
    ours = read_lines(FEED) + read_lines(BACKFILL)
    if not ours:
        return 0
    present = {key_of(l) for l in read_lines(larry)}
    missing, seen = [], set()
    for l in ours:
        k = key_of(l)
        if k and k not in present and k not in seen:
            missing.append(l)
            seen.add(k)
    if missing and os.path.exists(larry):
        with open(larry, "a") as fh:
            for l in missing:
                fh.write(l + "\n")
    return len(missing)


def main(argv):
    dry = "--dry" in argv
    db = sqlite3.connect("file:%s?mode=ro" % DB, uri=True, timeout=30)
    state = load_state()
    top = db.execute("select coalesce(max(id),0) from web_leads").fetchone()[0]
    if "last_id" not in state:
        state = {"last_id": top, "done": {}}
        if not dry:
            save_state(state)
        print(json.dumps({"ok": True, "seeded": top}))
        return 0
    sender = env("GEAI_SMTP_USER") or "info@geai.us"
    cfg = (env("GEAI_SMTP_HOST", "smtp.hostinger.com"), int(env("GEAI_SMTP_PORT", "465") or 465),
           env("GEAI_SMTP_USER"), env("GEAI_SMTP_PASS"))
    rows = db.execute(
        "select id,ts,src,name,phone,email,message from web_leads where id>? and src like 'geai.us%' "
        "order by id limit 25", (state["last_id"],)).fetchall()
    done = state.setdefault("done", {})
    summary = []
    for rid, ts, src, name, phone, email, message in rows:
        key = str(rid)
        rec = done.setdefault(key, {})
        if (src or "").split(":", 1)[-1] == "assessment":
            message = with_assessment_answers(ts, email, message)
        company, text = split_message(message)
        when = to_ct(ts)
        lead = {"name": (name or "").strip(), "company": company, "email": (email or "").strip(),
                "phone": (phone or "").strip(), "message": text, "form": (src or "").split(":", 1)[-1] or "site",
                "submitted_ct": when.strftime("%b %d, %Y %I:%M %p CT")}
        junk = junk_reasons(lead["name"], lead["email"], lead["phone"], lead["message"])
        wrl = is_wrl_row(src)
        # 1. auto reply decision
        if "autoreply" not in rec:
            if not autoreply_on():
                status = "off (switch not on)"
            elif wrl:
                status = "skipped (Wind River row)"
            elif junk:
                status = "skipped (junk)"
            elif not email_ok(lead["email"]):
                status = "skipped (no valid email)"
            elif lead["form"] == "ai-employees-intake":
                status = "skipped (paying customer onboarding)"
            elif opted_out(db, lead["email"]):
                status = "skipped (opted out)"
            elif dry:
                status = "dry run"
            else:
                try:
                    smtp_send(build_autoreply(lead["name"], lead["email"], sender), cfg)
                    status = "sent"
                except Exception as exc:
                    status = "failed (%s)" % type(exc).__name__
            rec["autoreply"] = status
        # 2. alert Reginald (always)
        if not rec.get("alert"):
            if dry:
                rec["alert"] = "dry"
            else:
                try:
                    smtp_send(build_alert(lead, sender, junk, rec["autoreply"]), cfg)
                    rec["alert"] = "sent"
                except Exception as exc:
                    rec["alert_error"] = type(exc).__name__
                    rec["tries"] = rec.get("tries", 0) + 1
        # 3. Larry's feed
        if not rec.get("feed") and not dry:
            line = {"source": "geai.us", "form": lead["form"], "name": lead["name"], "company": company,
                    "email": lead["email"], "phone": lead["phone"], "message": text,
                    "submitted_at": when.isoformat(), "web_lead_id": rid,
                    "auto_reply_sent": rec["autoreply"] == "sent", "auto_reply_status": rec["autoreply"],
                    "alert_sent": rec.get("alert") == "sent", "junk": junk, "sms": "not sent, no text consent on form"}
            answers = answer_lines(text) if lead["form"] == "assessment" else []
            if answers:
                line["answers"] = answers
            with open(FEED, "a") as fh:
                fh.write(json.dumps(line) + "\n")
            rec["feed"] = True
            larry = os.environ.get("LARRY_FEED", "/home/grokbot/feeds/genesis_replies.jsonl")
            if os.path.exists(larry):
                with open(larry, "a") as fh:
                    fh.write(json.dumps(line) + "\n")
        finished = rec.get("feed") and (rec.get("alert") or rec.get("tries", 0) >= 10)
        summary.append({"id": rid, "alert": rec.get("alert", "retry"), "autoreply": rec["autoreply"]})
        if finished or dry:
            state["last_id"] = rid
            done.pop(key, None)
        else:
            break  # retry this row next run, keep order
    if not dry:
        save_state(state)
    restored = 0 if dry else reconcile_feeds()
    print(json.dumps({"ok": True, "rows": summary, "autoreply_switch": autoreply_on(), "larry_feed_restored": restored}))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
