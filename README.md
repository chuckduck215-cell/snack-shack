# Snack Shack

Scroll through YouTube Shorts one at a time, like TikTok. Everything is in `index.html`.

## Add your own Shorts

Open `index.html` and edit the `SHORTS` list near the top:

```js
const SHORTS = [
  "https://www.youtube.com/shorts/VIDEO_ID",
  "https://youtu.be/VIDEO_ID",
  "VIDEO_ID",
];
```

Shorts links, `youtu.be` links, normal `watch?v=` links and bare 11-character IDs all work.
The video ID is pulled out of each link for you.

## Run it on your computer

YouTube won't play videos from a page opened straight from disk (`file://`), so serve the folder:

```bash
cd snack-shack
python3 -m http.server 8000
```

Then open <http://localhost:8000>. (No Python? `npx serve` works too.)

## Run it on your iPhone

**Same Wi-Fi:** start the server as above, find your computer's local IP address
(Mac: System Settings → Wi-Fi → Details; Windows: `ipconfig`), and open
`http://YOUR-IP:8000` in Safari on the iPhone.

**From anywhere:** put `index.html` on any free static host, for example GitHub Pages
(repo Settings → Pages → deploy from branch), Netlify Drop or Cloudflare Pages, and open that link.

Tip: in Safari, tap Share → **Add to Home Screen** to open it full screen like an app.

## How to use it

| Action | What it does |
| --- | --- |
| Swipe / scroll up or down | Next or previous Short |
| First tap | Turns the sound on (it stays on for the next Shorts) |
| Tap again | Pause / play |
| ↑ / ↓ / Space (computer) | Previous / next / pause |

The Short on screen plays and loops; the others are paused. If a Short can't be played
(deleted, private, or the owner blocked embedding), the app shows a message and skips to the next one.

Note: on iPhone, Safari sometimes won't start a new video with sound when you swipe to it.
When that happens it plays muted and shows "Tap for sound" again; one tap fixes it.
