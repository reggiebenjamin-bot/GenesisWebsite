import sqlite3, json, datetime, zoneinfo
CT = zoneinfo.ZoneInfo("America/Chicago")
db = sqlite3.connect("file:/var/lib/leadscout/leads.db?mode=ro", uri=True, timeout=30)
out = []
for i, ts, src, name, phone, email, msg in db.execute("select id,ts,src,name,phone,email,message from web_leads where id in (21,94) order by id"):
    sub = datetime.datetime.strptime(ts, "%Y-%m-%d %H:%M:%S").replace(tzinfo=datetime.timezone.utc).astimezone(CT)
    out.append({"source": "geai.us backfill", "form": src.split(":", 1)[-1], "name": name, "company": "", "email": email,
                "phone": phone, "message": msg or "(not captured: the consult form message went only to the old GHL webhook)",
                "submitted_at": sub.isoformat(), "web_lead_id": i, "auto_reply_sent": False,
                "note": "old unanswered form, Reginald decides"})
for p in ("/home/grokbot/feeds/geai_form_leads_backfill.jsonl", "/home/grokbot/feeds/genesis_replies.jsonl", "/home/grokbot/feeds/geai_form_leads.jsonl"):
    have = set()
    try:
        for l in open(p):
            try:
                d = json.loads(l); have.add((d.get("source"), d.get("web_lead_id")))
            except Exception:
                pass
    except FileNotFoundError:
        pass
    add = [o for o in out if (o["source"], o["web_lead_id"]) not in have]
    with open(p, "a") as f:
        for o in add:
            f.write(json.dumps(o) + "\n")
    print(p, "added", [o["name"] for o in add])
