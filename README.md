# Scratch Game Tutorials

A colorful website for learning to build Scratch games one step at a time.

Open `index.html` in a web browser to use it (it needs an internet connection
to load the scratchblocks library, which draws the Scratch blocks).

## Files

- `index.html` — the layout of the page
- `style.css` — the colors, fonts and phone-friendly layout
- `games.js` — all the tutorial content (games and their steps). Edit this to add or change tutorials.
- `app.js` — the code that shows the cards and the Next/Back buttons
- `demos.js` — playable "Try it" versions of all 10 games. Each one copies its tutorial's finished Scratch blocks exactly (same numbers, 30 frames a second, Scratch coordinates)
- `art.js` and `art/` — game art by [Kenney](https://kenney.nl) (CC0, free for any use), resized for the games
- `helper-config.js` — where Blip's own server is, for the website version (see `worker/README.md`)
- `worker/` — Blip's server: a Cloudflare Worker that keeps a Groq API key secret and asks Groq for answers
- `helper.js` — Blip, the AI buddy: ask about the tutorial you're on, or add your own `.sb3` project so Blip can check your code (uses Claude in the artifact, or your own Groq server on the website)
- `assets.js` — ready-made sprites and backdrops (SVG) for every game, with Download buttons

## Credits

Some sprites and backdrops are from Kenney's free CC0 packs (Animal Pack Redux, Platformer Pack Redux,
Space Shooter Redux, Racing Pack, Food Kit, UI Pack, Mobile Controls), downloaded from OpenGameArt.org. See `art/LICENSE-kenney.txt`.
The donut is from the CC0 [Donut Pack](https://opengameart.org/content/donut-pack) by William on OpenGameArt.
The maze walls, platformer ground and Flappy pillars are built from Kenney's tiles; the platformer's box player and its cosmetics are drawn in `assets.js`.
