# Scratch Game Tutorials

A colorful website for learning to build Scratch games one step at a time.

Open `index.html` in a web browser to use it (it needs an internet connection
to load the scratchblocks library, which draws the Scratch blocks).

## Files

- `index.html` — the layout of the page
- `style.css` — the colors, fonts and phone-friendly layout
- `games.js` — all the tutorial content (games and their steps). Edit this to add or change tutorials.
- `app.js` — the code that shows the cards and the Next/Back buttons
- `scratch.js` — the "My Scratch" page. It only ever asks for a Scratch **username**, never a password.
- `tools/refresh_scratch.py` — loads a user's public followers and projects from Scratch, for the artifact's "My Scratch" page

## My Scratch page

Scratch only lets its own website load profile data, so the page can't fetch it by itself.
In the artifact version, your username is saved and Claude loads your public followers and projects when you ask
"Refresh my Scratch profile". New followers since the last refresh are highlighted.
