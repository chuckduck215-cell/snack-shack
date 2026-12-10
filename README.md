# Hypecast: a fake live-streaming app

Press **Go Live**, your camera turns on, and a giant crowd of totally fake, totally friendly fans shows up:
hype chat, a viewer count that wanders and sometimes rockets up (raids!), floating hearts and gift animations.
Press **End Stream** to see your stats: total viewers, peak, likes, new followers, gifts and top fans.

Everything is fake and free: no sign-up, no payments, no server. The video never leaves your computer.

## How to run it

It's a single file, `index.html`. No installs needed.

**Option A: double-click**
1. Download or clone this repo.
2. Double-click `index.html` to open it in Chrome, Edge or Firefox.
3. Type your name, press **Go Live**, and click **Allow** when the browser asks for the camera.

**Option B: tiny local server** (use this if the camera doesn't turn on with option A)
1. Open a terminal in this folder.
2. Run `python3 -m http.server 8000` (on Windows: `py -m http.server 8000`).
3. Open http://localhost:8000 in your browser.
4. Press **Go Live** and allow the camera. Press Ctrl+C in the terminal to stop the server.

Browsers only allow the camera on `localhost`, local files or `https://` pages.
If the camera is blocked, the app lets you stream with a photo or video from your device, or in "camera shy" mode.

## Things to try
- Type in the chat box: fans react to what you say (end with `?` and they answer).
- Tap the screen or the heart button to send a burst of hearts.
- Stay live a while: raids, big gifts (rocket, crown, unicorn) and follower waves show up more as viewers climb.
- Turn your sound up: gifts go *ding-ding*, big gifts play a sparkly fanfare, and raids sound a siren. The speaker button in the bottom bar mutes them.

## Change it
The sounds are made in code (no sound files) in the `sfx` function inside `index.html`.
All the fake chat lines are in the `MSGS` list inside `index.html`, gifts in `GIFTS`, username parts in `PRE`, `CORE` and `SUF`.
