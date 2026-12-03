# TimeBank ⏳🪙

A time budgeting app: you get a daily budget of **time points** (1 point = 1 minute), plan your day in blocks, time each block, and earn coins for staying on plan.

## Features

- **Time points:** set your daily points in Settings. The header always shows how many points you have left today.
- **Day planner:** a timeline of your day. Add blocks like "Homework 30 min" or "Gaming 45 min". Each block uses points, and TimeBank won't let you plan more than you have. You can also plan ahead for tomorrow.
- **Timer:** start a timer on any block. It counts down, tells you when time's up, and shows whether you stayed on plan or went over. Going over uses extra points.
- **Passing time:** when you finish a block, a countdown gives you time to wrap up before the next one (5–10 minutes, default 7). The planner also keeps that gap between blocks.
- **Coins and shop:** finish a block on time to earn 1 coin per 5 minutes, plus +5 for every 3 on-plan blocks in a row. Spend coins on color themes, badges, bonus points for today, or rewards you make up yourself.
- **Light/dark mode** (or follow your device), sounds, and optional notifications.
- **Saved on your device:** everything is stored in the browser's local storage and works offline. Use *Export backup* in Settings to keep a copy or move to another device.

## Run it

It's plain HTML/CSS/JS with no build step or dependencies.

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

To put it online, turn on **GitHub Pages** for this repo (Settings → Pages → deploy from branch, root folder). On a phone, open the page and choose **Add to Home Screen** to install it like an app.

## Claude artifact version

TimeBank also runs as a claude.ai artifact. `python3 tools/build-artifact.py` inlines everything into `artifact/timebank.html`, which is the page that gets published. When it runs inside claude.ai, each person's data is saved privately to their own Claude account (and kept in browser storage as a cache), so it follows them across devices. The same `app.js` detects which mode it's in.

## Files

- `index.html`: app shell
- `styles.css`: design, light/dark tokens, color themes
- `app.js`: all app logic (state, planner, timer, shop, settings)
- `sw.js`: service worker for offline use
- `manifest.webmanifest`, `icons/`: install metadata and icons
- `tools/build-artifact.py`, `artifact/timebank.html`: single-file build for the claude.ai artifact
