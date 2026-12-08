# geai.us speed to lead (VPS worker)

Every geai.us form mirrors into Genesis `web_leads` (`/api/web_lead`). This worker runs every 30 seconds on the VPS and, for each new geai.us row:

1. Emails Reginald (rb@powerlandgroup.com) from info@geai.us: `New Genesis lead: {name} ({company})`, tagged `[JUNK]` or `[TEST]` when it applies.
2. Emails the lead the auto reply, only when `SPEED_TO_LEAD_AUTOREPLY=on` in `/etc/default/geai-stl`. Skips junk, invalid email, opted out addresses, Wind River rows and paid onboarding intakes.
3. Appends one JSON line to Larry's feed `/home/grokbot/feeds/genesis_replies.jsonl`.

No texts are sent: the geai.us forms do not capture text consent. The Wind River number (361) 454-1110 is blocked in code.
The first run seeds the cursor, so old leads never get an auto reply.

Install: copy `geai_stl.py` to `/opt/geai-stl/`, the unit and timer to `/etc/systemd/system/`, then `systemctl daemon-reload && systemctl enable --now geai-stl.timer`.
Auto replies on: `sudo sed -i 's/^SPEED_TO_LEAD_AUTOREPLY=.*/SPEED_TO_LEAD_AUTOREPLY=on/' /etc/default/geai-stl` (read on the next run, no restart).
Rollback: `sudo systemctl disable --now geai-stl.timer`.
Tests: `python3 -m unittest ops/speed-to-lead/test_geai_stl.py`.
