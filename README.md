# Hypecast: a fake live-streaming app

Press **Go Live**, your camera turns on, and a giant crowd of totally fake, totally friendly fans shows up:
hype chat, a viewer count that wanders and sometimes rockets up (raids!), floating hearts and gift animations.
Press **End Stream** to see your stats: total viewers, peak, likes, new followers, gifts and top fans.

Everything is fake and free: no sign-up, no payments, no server. The video never leaves your computer.

## How to run it (on localhost, with your camera)

You need Python, which the start files use to run a tiny local web server.
Macs and Linux usually have it already. On Windows, get it free from https://www.python.org/downloads/ or the Microsoft Store.

1. Download this repo: on GitHub, press **Code**, then **Download ZIP**, and unzip it. Or use `git clone`.
2. Start it:
   - **Mac:** double-click `start-mac.command`. If macOS says it can't be opened, right-click it, choose **Open**, then **Open** again.
   - **Windows:** double-click `start-windows.bat`. If a blue "Windows protected your PC" box appears, click **More info**, then **Run anyway**.
   - **Any computer, by hand:** open a terminal in this folder and run `python3 -m http.server 8000` (on Windows: `py -m http.server 8000`), then open http://localhost:8000.
3. Your browser opens http://localhost:8000. Type your name, press **Go Live**, and click **Allow** for the camera.
4. Leave the black terminal window open while you stream. Close it (or press Ctrl+C) to stop the server.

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
