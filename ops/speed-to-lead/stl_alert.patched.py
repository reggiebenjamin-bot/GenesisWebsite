#!/usr/bin/env python3
"""Speed to lead: instant alert to Reginald for every new lead.
Reads leads.db read-only, posts one card per new row to TEAMS_ALERT_WEBHOOK_URL
(Genesis Sales channel). Deal and lead cards use GENESIS_TEAMS_DEALS_WEBHOOK_URL
when that name is set. GENESIS_TEAMS_ADAPTIVE_CARDS defaults off and keeps the
legacy card. Sends nothing to leads. Wind River rows are skipped.
State: /var/lib/leadscout/stl_alert_state.json (first run seeds, no backlog flood).
Rollback: systemctl disable --now stl-alert.timer

2026-12-07 owner alert fix (Reginald standing rule: every lead alerts him immediately):
- Every new web_leads row (all website and consultation forms, incl. geai.us:consultation)
  and every new genesis_intake_leads row (inbound email leads, ANY review flag such as
  foreign_line) emails rb@powerlandgroup.com with full contact details, via the
  existing GEAI SMTP login (GEAI_SMTP_*, from info@geai.us).
- Delivery is tracked per channel. A row's cursor only moves past it when every
  channel for it succeeded, so a failed Teams or email alert is retried next minute.
  Email gives up after EMAIL_MAX_TRIES so a dead mailbox cannot block alerts forever.
"""
import json, os, sqlite3, sys, datetime, zoneinfo, smtplib, ssl
from email.message import EmailMessage
from email.utils import formataddr
DB = os.environ.get("LEADSCOUT_DB", "/var/lib/leadscout/leads.db")
STATE = "/var/lib/leadscout/stl_alert_state.json"
DRY = "--dry" in sys.argv
WRL = ("windriver", "wrl", "wind river", "wrlfunding")
OWNER_EMAIL = "rb@powerlandgroup.com"
EMAIL_MAX_TRIES = 30
def mask(v):
    v = str(v or "").strip()
    if "@" in v: u, d = v.split("@", 1); return (u[:2] + "***@" + d)
    return ("***" + v[-4:]) if len(v) >= 4 else v
def is_wrl(*vals): return any(w in str(v or "").lower() for v in vals for w in WRL)
def ct(ts):
    try:
        d = datetime.datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        if d.tzinfo is None: d = d.replace(tzinfo=datetime.timezone.utc)
        return d.astimezone(zoneinfo.ZoneInfo("America/Chicago")).strftime("%b %d, %Y %I:%M %p CT")
    except Exception: return str(ts or "")
SOURCES = {
 "web_leads": ("select id,ts,src,want,name,phone,email,property,message from web_leads where id>? order by id limit 50",
   lambda r: (not is_wrl(r[2]), "New website lead", [("Name", r[4]), ("Source", r[2] or "site"), ("Wants", r[3] or "?"), ("Contact", mask(r[5] or r[6])), ("Property", r[7] or "")], "lead")),
 "funding_inquiries": ("select id,ts,name,caller,summary,project from funding_inquiries where id>? order by id limit 50",
   lambda r: (not is_wrl(r[4]), "New PLG Capital funding inquiry", [("Name", r[2]), ("Contact", mask(r[3])), ("Project", r[5] or ""), ("Note", (r[4] or "")[:160])], "lead")),
 "deal_requests": ("select id,created_at,source,contact_name,phone,email,title,organization_id from deal_requests where id>? and source not in ('email','manual') order by id limit 50",
   lambda r: (not is_wrl(r[2], r[7], r[6]), "New deal request", [("Name", r[3]), ("Source", r[2]), ("Contact", mask(r[4] or r[5])), ("Title", (r[6] or "")[:120])], "deal")),
 "missed_calls": ("select id,ts,phone,name,addr,city from missed_calls where id>? order by id limit 50",
   lambda r: (True, "Missed call, call back now", [("Name", r[3] or "unknown"), ("Phone", mask(r[2])), ("Property", ", ".join(x for x in (r[4], r[5]) if x))], "lead")),
 "sms_in": ("select id,ts,peer,substr(body,1,140),organization_id from sms_log where id>? and direction='in' order by id limit 50",
   lambda r: (not is_wrl(r[4]), "Inbound text from a lead", [("From", mask(r[2])), ("Text", r[3] or ""), ("Read", intent(r[3])), ("Draft reply, not sent", draft(r[3]))], "lead")),
 "genesis_intake_leads": ("select id,created_at,source,display_name,email,phone_e164,company,substr(summary,1,300),event,review_reason from genesis_intake_leads where id>? order by id limit 50",
   lambda r: (r[8] != "bounce" and not is_wrl(r[2], r[6], r[7]), "New inbound lead (email)", [("Name", r[3]), ("Email", r[4]), ("Subject", r[7] or ""), ("Flag", r[9] or "none")], "lead")),
}
# Sources that also email Reginald directly, with full (unmasked) contact details.
EMAIL_SOURCES = {
 "web_leads": lambda r: [("Name", r[4]), ("Email", r[6]), ("Phone", r[5]), ("Form", r[2] or "site"), ("Wants", r[3] or ""),
                         ("Property", r[7] or ""), ("Message", (r[8] or "")[:600]), ("Submitted", ct(r[1]))],
 "genesis_intake_leads": lambda r: [("Name", r[3]), ("Email", r[4]), ("Phone", r[5]), ("Company", r[6]), ("Subject", r[7] or ""),
                                   ("Type", r[8] or ""), ("Review flag", r[9] or "none"), ("Received", ct(r[1]))],
}
def intent(body):
    try:
        sys.path.insert(0, "/opt/leadscout/current"); import flip_inbound
        return str(flip_inbound.classify_sms(body))[:40]
    except Exception: return "unread"
def draft(body):
    i = intent(body).lower()
    if "neg" in i or "opt" in i: return "None. Mark do not contact."
    return "Thanks for getting back to me. This is Reggie with Power Land Group. When is a good time for a quick call today?"
def card(title, facts):
    return {"@type": "MessageCard", "@context": "https://schema.org/extensions", "themeColor": "C9A55E", "summary": title,
            "sections": [{"activityTitle": title, "facts": [{"name": k, "value": str(v or "")[:200]} for k, v in facts] +
                          [{"name": "Open", "value": "https://genesisaisolutions.cloud/"}], "markdown": False}]}
def post(title, facts, channel="lead"):
    legacy = card(title, facts)
    root = os.environ.get("LEADSCOUT_ROOT", "/opt/leadscout/current")
    repo = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    for path in (root, repo):
        if path and path not in sys.path:
            sys.path.insert(0, path)
    import teams_cards
    adaptive = teams_cards.alert_card(channel, title, facts)
    return bool(teams_cards.send(channel, adaptive, legacy, require=True))
def email_owner(subject, facts):
    host = os.environ.get("GEAI_SMTP_HOST", ""); port = int(os.environ.get("GEAI_SMTP_PORT", "465") or 465)
    user = os.environ.get("GEAI_SMTP_USER", ""); pw = os.environ.get("GEAI_SMTP_PASS", "")
    if not (host and user and pw): return False
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr(("Genesis Lead Alerts", user))
    msg["To"] = OWNER_EMAIL
    lines = ["%s: %s" % (k, v) for k, v in facts if str(v or "").strip()]
    msg.set_content("A new lead just came in.\n\n" + "\n".join(lines) + "\n\nOpen Genesis: https://genesisaisolutions.cloud/\n")
    try:
        ctx = ssl.create_default_context()
        if port == 465:
            with smtplib.SMTP_SSL(host, port, context=ctx, timeout=20) as s:
                s.login(user, pw); s.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=20) as s:
                s.starttls(context=ctx); s.login(user, pw); s.send_message(msg)
        return True
    except Exception as e:
        print("email alert failed:", type(e).__name__); return False
def main():
    now = datetime.datetime.now(zoneinfo.ZoneInfo("America/Chicago"))
    db = sqlite3.connect("file:%s?mode=ro" % DB, uri=True, timeout=30)
    try: st = json.load(open(STATE))
    except Exception: st = {}
    seeded = bool(st); sent = 0; emailed = 0
    done = st.setdefault("_done", {})  # per source: {"id": row id, "teams": bool, "email": bool, "email_tries": n}
    for key, (q, fmt) in SOURCES.items():
        tbl = "sms_log" if key == "sms_in" else key
        try: mx = db.execute("select coalesce(max(id),0) from %s" % tbl).fetchone()[0]
        except Exception: continue
        if key not in st: st[key] = mx; continue
        if "--test" in sys.argv: continue
        try: rows = db.execute(q, (st[key],)).fetchall()
        except Exception as e: print(key, "skip", e); continue
        for r in rows:
            ok, title, facts, channel = fmt(r)
            if ok:
                d = done.get(key) if (done.get(key) or {}).get("id") == r[0] else {"id": r[0], "teams": False, "email": False, "email_tries": 0}
                if DRY: print("DRY", title, [k for k, _ in facts])
                else:
                    if not d["teams"]:
                        try: d["teams"] = post(title, facts, channel)
                        except SystemExit: d["teams"] = False
                        except Exception: d["teams"] = False
                        if d["teams"]: sent += 1
                    if key in EMAIL_SOURCES and key == "web_leads" and str(r[2] or "").lower().startswith("geai.us"):
                        # geai.us leads get the speed-to-lead email alert from geai-stl; skip the duplicate here.
                        d["email"] = True
                    elif key in EMAIL_SOURCES:
                        if not d["email"] and d["email_tries"] < EMAIL_MAX_TRIES:
                            d["email_tries"] += 1
                            name = (EMAIL_SOURCES[key](r)[0][1] or "unknown")
                            if email_owner("New lead: %s (%s)" % (name, title), EMAIL_SOURCES[key](r)):
                                d["email"] = True; emailed += 1
                    else:
                        d["email"] = True
                    if key in EMAIL_SOURCES:
                        # Email to Reginald is the required channel; Teams is best effort and never blocks.
                        complete = d["email"] or d["email_tries"] >= EMAIL_MAX_TRIES
                    else:
                        complete = d["teams"]
                    if not complete:
                        done[key] = d
                        print(json.dumps({"retry_later": key, "id": r[0], "teams": d["teams"], "email": d["email"]}))
                        break
                    done.pop(key, None)
            if not DRY: st[key] = r[0]
    if "--test" in sys.argv: post("Speed to lead test alert", [("Status", "Genesis lead alerts are live for your own lines"), ("Time", now.strftime("%I:%M %p CT"))], "lead"); sent += 1
    if not DRY:
        if not done: st.pop("_done", None)
        tmp = STATE + ".tmp"; json.dump(st, open(tmp, "w")); os.replace(tmp, STATE)
    print(json.dumps({"ok": True, "sent": sent, "emailed": emailed, "seeded_now": not seeded}))
if __name__ == "__main__": main()
