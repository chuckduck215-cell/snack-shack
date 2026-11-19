# Scratch Game Tutorials

A colorful website for learning to build Scratch games one step at a time.

Open `index.html` in a web browser to use it (it needs an internet connection
to load the scratchblocks library, which draws the Scratch blocks).

## Files

- `index.html` — the layout of the page
- `style.css` — the colors, fonts and phone-friendly layout
- `games.js` — all the tutorial content (games and their steps). Edit this to add or change tutorials.
- `app.js` — the code that shows the cards and the Next/Back buttons
- `assets.js` — ready-made sprites and backdrops (SVG) for every game, with Download buttons
- `scratch.js` — the "My Scratch" page. It only ever asks for a Scratch **username**, never a password.
- `tools/refresh_scratch.py` — loads a user's public followers and projects from Scratch, for the artifact's "My Scratch" page

## My Scratch page

Link up to 5 Scratch accounts by **username only** (never a password). Scratch only lets its own website load
profile data, so Claude checks Scratch every minute while asked to ("Refresh my Scratch profile every minute")
and saves followers, projects, profile pictures and project thumbnails into the artifact.

Notifications (new followers, unfollows, new loves and favorites, new projects) show in a list on the page,
as pop-ups while the page is open, as a count on the "My Scratch" button, and as phone notifications for new
followers and loves. Pictures are shrunk and saved inside the artifact, because artifacts can't load images
from other websites.
