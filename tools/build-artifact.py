#!/usr/bin/env python3
"""Inline index.html, styles.css, app.js and the icon into one page: artifact/timebank.html.

That single file is what gets published as a claude.ai artifact. Run from the repo root:
    python3 tools/build-artifact.py
"""
import base64
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text()
css = (root / "styles.css").read_text()
js = (root / "app.js").read_text()
icon = (root / "icons/icon.svg").read_text()

assert "</script" not in js.lower(), "app.js must not contain a closing script tag"

icon_uri = "data:image/svg+xml;base64," + base64.b64encode(" ".join(icon.split()).encode()).decode()
body = html.split("<body>", 1)[1].split('<script src="app.js"></script>', 1)[0]
body = body.replace('src="icons/icon.svg"', f'src="{icon_uri}"')
theme_script = re.search(r"<script>(.*?)</script>", html.split("<body>")[0], re.S).group(1)

plan = """/* VOICE everyday: a playful but tidy kids' planner
   IDEA a piggy bank for minutes: points to spend, coins to earn
   PICTURE the day timeline and the big countdown ring
   COLOUR ink-dark or soft white ground, grape accent (swappable themes), gold coin
   TYPE system rounded sans, heavy numerals
   LAYOUT one centred column, sticky points/coins bar on top, tab bar at the bottom */
"""

# The artifact viewer pads :root for safe areas, so the sticky bar sits at the inset instead of padding it.
overrides = """
/* Artifact frame adjustments */
.topbar { top: env(safe-area-inset-top, 0px); padding-top: 10px; }
body::before { content: ""; position: fixed; left: 0; right: 0; top: 0; height: env(safe-area-inset-top, 0px); background: var(--bg); z-index: 21; }
.topbar, main { padding-left: max(5vw, 16px, env(safe-area-inset-left, 0px)); padding-right: max(5vw, 16px, env(safe-area-inset-right, 0px)); }
main { max-width: calc(720px + 10vw); }
body { overflow-x: clip; }
"""

out = f"""<title>TimeBank</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
{plan}
{css}
{overrides}
</style>
<script>{theme_script}</script>
{body.strip()}
<script>
{js}
</script>
"""
(root / "artifact").mkdir(exist_ok=True)
(root / "artifact/timebank.html").write_text(out)
print(f"wrote artifact/timebank.html ({len(out) // 1024} KB)")
