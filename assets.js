// assets.js — ready-made sprites and backdrops for every game.
// Most are drawn here as SVG. Some (kenneyArt.…) are PNG art by Kenney
// (kenney.nl), which is CC0: free for anyone to use. See art.js.
//
// In Scratch: hover the "Choose a Sprite" button (bottom right) and pick
// "Upload Sprite", or hover "Choose a Backdrop" and pick "Upload Backdrop".
//
// Colors that the tutorials check with "touching color" are exact:
//   maze walls #0000ff, platformer ground #00aa00, race-track grass #00aa00,
//   Pong's bottom line #ff0000.
// Backdrops are 480 x 360, the size of the Scratch stage.

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

// A star shape (used for the maze goal and the space backdrop).
function star(cx, cy, r, fill) {
  let pts = "";
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    pts += `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)} `;
  }
  return `<polygon points="${pts.trim()}" fill="${fill}"/>`;
}

// A simple arrow button for the platformer's phone controls.
function arrowButton(label, path) {
  return svg(70, 70, `<circle cx="35" cy="35" r="32" fill="#ffffff" stroke="#4c97ff" stroke-width="5"/>
    <path d="${path}" fill="#4c97ff"/><title>${label}</title>`);
}

// A glowing neon bar: soft see-through outlines around a bright core.
// w and h are the size of the solid core; the glow adds 14 pixels on each side.
function neonBar(w, h, color, light) {
  const pad = 14, r = Math.min(w, h) / 2;
  const layer = (grow, opacity, fill) =>
    `<rect x="${pad - grow}" y="${pad - grow}" width="${w + grow * 2}" height="${h + grow * 2}" rx="${r + grow}" fill="${fill}" opacity="${opacity}"/>`;
  const core = `<rect x="${pad + 2}" y="${pad + 2}" width="${w - 4}" height="${h - 4}" rx="${r - 2}" fill="${light}"/>`;
  return svg(w + pad * 2, h + pad * 2, layer(13, 0.07, color) + layer(9, 0.12, color) + layer(5, 0.24, color) + layer(2, 0.5, color) + layer(0, 1, color) + core);
}

// A glowing neon ball with a white-hot middle.
function neonBall(r, color, light) {
  const c = r + 14;
  const ring = (grow, opacity, fill) => `<circle cx="${c}" cy="${c}" r="${r + grow}" fill="${fill}" opacity="${opacity}"/>`;
  return svg(c * 2, c * 2, ring(13, 0.08, color) + ring(9, 0.14, color) + ring(5, 0.28, color) + ring(2, 0.5, color) + ring(0, 1, color) +
    ring(-3, 1, light) + `<circle cx="${c}" cy="${c}" r="${r / 3}" fill="#ffffff"/>`);
}

const assets = {
  "Pong": {
    sprites: {
      // Neon style. The tutorial uses "Paddle" and "Ball"; the other colors are extras —
      // if you use one, rename the sprite to "Paddle" in Scratch.
      "Paddle": neonBar(106, 10, "#2cff52", "#dcffe2"),
      "Ball": neonBall(9, "#ffad1f", "#fff0c4"),
      "Pink Paddle": neonBar(106, 10, "#ff36ec", "#ffe0fb"),
      "Red Paddle": neonBar(10, 106, "#ff3b3b", "#ffdcdc"),
      "Blue Paddle": neonBar(10, 106, "#4a58ff", "#e0e3ff"),
    },
    backdrops: {
      "Pong Court": svg(480, 360, `<rect width="480" height="360" fill="#0b0b1e"/>
        <line x1="240" y1="0" x2="240" y2="340" stroke="#2a2a5c" stroke-width="4" stroke-dasharray="14 12"/>
        <circle cx="240" cy="170" r="50" fill="none" stroke="#2a2a5c" stroke-width="4"/>
        <rect x="0" y="338" width="480" height="22" fill="#ff0000" opacity="0.18"/>
        <rect x="0" y="348" width="480" height="12" fill="#ff0000"/>`),
    },
  },

  "Flappy Flyer": {
    sprites: {
      "Bird": kenneyArt.parrot,
      // Top pipe + gap + bottom pipe in one sprite, tall enough to cover the stage.
      "Pipe": svg(84, 760, `<g fill="#2bb673" stroke="#1f8a56" stroke-width="4">
        <rect x="10" y="0" width="64" height="300"/><rect x="2" y="276" width="80" height="34" rx="4"/>
        <rect x="10" y="460" width="64" height="300"/><rect x="2" y="450" width="80" height="34" rx="4"/></g>`),
    },
    backdrops: {
      "Sky": svg(480, 360, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6ff"/><stop offset="1" stop-color="#d6f0ff"/></linearGradient></defs>
        <rect width="480" height="360" fill="url(#s)"/>
        <g fill="#ffffff" opacity="0.9"><ellipse cx="90" cy="70" rx="46" ry="18"/><ellipse cx="120" cy="60" rx="30" ry="18"/>
        <ellipse cx="360" cy="110" rx="54" ry="20"/><ellipse cx="390" cy="98" rx="32" ry="18"/></g>
        <path d="M0 330 Q60 300 120 330 T240 330 T360 330 T480 330 V360 H0 Z" fill="#8fd18f"/>`),
    },
  },

  "Donut Clicker": {
    sprites: {
      "Donut": svg(160, 160, `<circle cx="80" cy="80" r="74" fill="#d9a066" stroke="#a8743f" stroke-width="5"/>
        <path d="M80 14 C120 14 150 40 148 80 C150 100 136 106 126 98 C116 112 100 104 96 116 C84 126 70 112 60 120 C46 124 40 108 28 108 C14 104 12 90 12 80 C12 40 42 14 80 14 Z" fill="#ff5fa2"/>
        <circle cx="80" cy="80" r="24" fill="#ffffff" stroke="#a8743f" stroke-width="5"/>
        <g stroke-width="5" stroke-linecap="round"><line x1="50" y1="40" x2="60" y2="36" stroke="#ffbf00"/><line x1="100" y1="34" x2="110" y2="40" stroke="#4c97ff"/>
        <line x1="120" y1="64" x2="126" y2="74" stroke="#2bb673"/><line x1="36" y1="66" x2="40" y2="76" stroke="#ffffff"/><line x1="70" y1="50" x2="80" y2="48" stroke="#9966ff"/></g>`),
      "Upgrade": svg(150, 56, `<rect x="3" y="3" width="144" height="50" rx="16" fill="#2bb673" stroke="#1f8a56" stroke-width="4"/>
        <text x="75" y="36" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle">UPGRADE</text>`),
    },
    backdrops: {
      "Bakery": svg(480, 360, `<rect width="480" height="360" fill="#ffe6f2"/>
        <g fill="#ffd1e6"><rect x="0" y="0" width="40" height="260"/><rect x="80" y="0" width="40" height="260"/><rect x="160" y="0" width="40" height="260"/>
        <rect x="240" y="0" width="40" height="260"/><rect x="320" y="0" width="40" height="260"/><rect x="400" y="0" width="40" height="260"/></g>
        <rect x="0" y="260" width="480" height="100" fill="#b07a4a"/><rect x="0" y="256" width="480" height="10" fill="#8a5a33"/>`),
    },
  },

  "Maze": {
    sprites: {
      "Player": kenneyArt.chick,
      "Goal": kenneyArt.star,
    },
    backdrops: {
      // Walls are exactly #0000ff. Start top-left (x: -200, y: 150), goal bottom-right.
      "Maze": svg(480, 360, `<rect width="480" height="360" fill="#f4f1ff"/>
        <g fill="#0000ff">
        <rect x="0" y="0" width="480" height="10"/><rect x="0" y="350" width="480" height="10"/>
        <rect x="0" y="0" width="10" height="360"/><rect x="470" y="0" width="10" height="360"/>
        <rect x="95" y="0" width="10" height="270"/><rect x="195" y="90" width="10" height="270"/>
        <rect x="295" y="0" width="10" height="270"/><rect x="395" y="90" width="10" height="270"/>
        <rect x="105" y="175" width="50" height="10"/><rect x="345" y="175" width="50" height="10"/>
        <rect x="10" y="175" width="40" height="10"/><rect x="245" y="175" width="50" height="10"/></g>
        <text x="20" y="62" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#2bb673">START</text>
        <text x="418" y="300" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#e8455d">GOAL</text>`),
    },
  },

  "Platformer": {
    sprites: {
      "Player": kenneyArt.alien,
      "Coin": kenneyArt.coin,
      "Flag": kenneyArt.flag,
      "Left button": arrowButton("Left", "M44 18 L22 35 L44 52 Z"),
      "Right button": arrowButton("Right", "M26 18 L48 35 L26 52 Z"),
      "Jump button": arrowButton("Jump", "M18 44 L35 22 L52 44 Z"),
    },
    backdrops: {
      // Ground and platforms are exactly #00aa00. Mind the gap!
      "Level 1": kenneyArt.level1,
    },
  },

  "Catch the Fruit": {
    sprites: {
      "Basket": svg(110, 60, `<path d="M6 14 H104 L92 56 H18 Z" fill="#c98b4a" stroke="#8a5a33" stroke-width="4"/>
        <g stroke="#8a5a33" stroke-width="3"><line x1="12" y1="28" x2="98" y2="28"/><line x1="16" y1="42" x2="94" y2="42"/>
        <line x1="40" y1="14" x2="44" y2="56"/><line x1="70" y1="14" x2="66" y2="56"/></g>`),
      "Apple": svg(40, 44, `<path d="M20 12 C8 4 0 16 3 28 C6 40 14 44 20 40 C26 44 34 40 37 28 C40 16 32 4 20 12 Z" fill="#e8455d" stroke="#b02a3f" stroke-width="3"/>
        <path d="M20 12 Q21 5 25 2" fill="none" stroke="#6b4a2b" stroke-width="3"/><path d="M22 8 Q30 2 34 8 Q28 12 22 8 Z" fill="#2bb673"/>`),
    },
    backdrops: {
      "Orchard": svg(480, 360, `<rect width="480" height="360" fill="#e6f7ff"/>
        <rect x="0" y="290" width="480" height="70" fill="#7ccf6b"/>
        <g fill="#2f9e4f"><circle cx="70" cy="200" r="60"/><circle cx="410" cy="190" r="66"/></g>
        <g fill="#8a5a33"><rect x="62" y="240" width="16" height="60"/><rect x="402" y="236" width="16" height="64"/></g>
        <g fill="#e8455d"><circle cx="50" cy="190" r="7"/><circle cx="90" cy="214" r="7"/><circle cx="390" cy="170" r="7"/><circle cx="430" cy="206" r="7"/></g>`),
    },
  },

  "Whack-a-Mole": {
    sprites: {
      "Mole": svg(80, 80, `<ellipse cx="40" cy="70" rx="36" ry="9" fill="#5a3a1e"/>
        <path d="M10 70 C10 30 22 10 40 10 C58 10 70 30 70 70 Z" fill="#8b5e3c" stroke="#5a3a1e" stroke-width="3"/>
        <circle cx="31" cy="34" r="4" fill="#222"/><circle cx="49" cy="34" r="4" fill="#222"/>
        <ellipse cx="40" cy="46" rx="9" ry="6" fill="#ff8fb5"/><rect x="35" y="52" width="10" height="7" fill="#fff"/>`),
    },
    backdrops: {
      "Grass": svg(480, 360, `<rect width="480" height="360" fill="#7ccf6b"/>
        <g fill="#5fb84f"><circle cx="40" cy="40" r="6"/><circle cx="200" cy="90" r="5"/><circle cx="420" cy="60" r="6"/><circle cx="300" cy="300" r="5"/><circle cx="90" cy="300" r="6"/></g>
        <g fill="#5a3a1e"><ellipse cx="100" cy="110" rx="44" ry="14"/><ellipse cx="240" cy="110" rx="44" ry="14"/><ellipse cx="380" cy="110" rx="44" ry="14"/>
        <ellipse cx="100" cy="250" rx="44" ry="14"/><ellipse cx="240" cy="250" rx="44" ry="14"/><ellipse cx="380" cy="250" rx="44" ry="14"/></g>`),
      "Game Over": svg(480, 360, `<rect width="480" height="360" fill="#2d2a4a"/>
        <text x="240" y="170" font-family="Arial, sans-serif" font-size="56" font-weight="bold" fill="#ffbf00" text-anchor="middle">GAME OVER</text>
        <text x="240" y="220" font-family="Arial, sans-serif" font-size="22" fill="#ffffff" text-anchor="middle">Click the green flag to play again</text>`),
    },
  },

  "Quiz Game": {
    sprites: {
      "Host": kenneyArt.owl,
    },
    backdrops: {
      "Quiz Show": svg(480, 360, `<rect width="480" height="360" fill="#3b2a6b"/>
        <g fill="#ffbf00" opacity="0.25"><path d="M240 360 L0 0 H80 Z"/><path d="M240 360 L160 0 H240 Z"/><path d="M240 360 L320 0 H400 Z"/><path d="M240 360 L480 60 V0 H460 Z"/></g>
        <rect x="140" y="250" width="200" height="110" rx="10" fill="#9966ff" stroke="#ffbf00" stroke-width="5"/>
        <text x="240" y="315" font-family="Arial, sans-serif" font-size="34" font-weight="bold" fill="#ffbf00" text-anchor="middle">QUIZ</text>`),
    },
  },

  "Space Shooter": {
    sprites: {
      "Ship": kenneyArt.ship,
      "Laser": kenneyArt.laser,
      "Asteroid": kenneyArt.meteor,
    },
    backdrops: {
      "Space": kenneyArt.space,
    },
  },

  "Car Racer": {
    sprites: {
      // Points right, like the tutorial expects.
      "Car": kenneyArt.car,
      // A checkered stripe to lay across the track.
      "Finish": svg(16, 90, `<rect width="16" height="90" fill="#ffffff"/>
        <g fill="#222">${Array.from({ length: 9 }, (_, i) => `<rect x="${i % 2 ? 8 : 0}" y="${i * 10}" width="8" height="10"/>`).join("")}</g>`),
    },
    backdrops: {
      // Everything that isn't road is exactly #00aa00 grass.
      "Race Track": svg(480, 360, `<rect width="480" height="360" fill="#00aa00"/>
        <rect x="65" y="55" width="350" height="250" rx="115" fill="none" stroke="#7a7a7a" stroke-width="96"/>
        <rect x="65" y="55" width="350" height="250" rx="115" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="16 14"/>`),
    },
  },
};

// ---------- Showing and downloading them ----------

// A picture is either SVG text or a ready-made PNG ("data:image/png;base64,...").
function assetUrl(art) {
  if (art.startsWith("data:")) return art;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(art);
}

// Save an SVG file. In the artifact this asks the viewer first; on the plain
// website it's a normal download link.
async function downloadAsset(name, art) {
  const isPng = art.startsWith("data:image/png");
  const filename = name.replace(/[^A-Za-z0-9 _-]/g, "") + (isPng ? ".png" : ".svg");
  // PNGs are stored as base64 text; turn them back into the file's bytes.
  const data = isPng ? Uint8Array.from(atob(art.split(",")[1]), (c) => c.charCodeAt(0)) : art;
  const type = isPng ? "image/png" : "image/svg+xml";
  const dl = window.claude ? await window.claude.use("downloads") : null;
  if (dl) {
    try { await dl.save({ filename, data }); } catch (e) { /* declined or unavailable */ }
    return;
  }
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function assetCard(name, kind, svgText) {
  return `
    <div class="asset-card">
      <div class="asset-preview ${kind === "Backdrop" ? "wide" : ""}"><img src="${assetUrl(svgText)}" alt="${name}"></div>
      <span class="asset-name">${name}</span>
      <span class="asset-kind">${kind}</span>
      <button class="small-button asset-download" data-asset="${name}">⬇ Download</button>
    </div>`;
}

// The full list for a game, shown in the "Sprites & backdrops" panel.
function assetsPanel(gameName) {
  const set = assets[gameName];
  if (!set) return "";
  const cards = [
    ...Object.entries(set.sprites || {}).map(([n, s]) => assetCard(n, "Sprite", s)),
    ...Object.entries(set.backdrops || {}).map(([n, s]) => assetCard(n, "Backdrop", s)),
  ].join("");
  return `
    <p class="asset-help">Download these and add them in Scratch: hover the <strong>Choose a Sprite</strong> button (bottom right) and pick
    <strong>Upload Sprite</strong>. For backdrops, hover <strong>Choose a Backdrop</strong> and pick <strong>Upload Backdrop</strong>.
    Or paint your own!</p>
    <div class="asset-grid">${cards}</div>`;
}

// The sprite (or backdrops, for the Stage) that one step is about.
function assetsForStep(gameName, spriteName) {
  const set = assets[gameName];
  if (!set) return [];
  if (spriteName === "Stage") return Object.entries(set.backdrops || {}).map(([n, s]) => [n, "Backdrop", s]);
  if (spriteName === "Buttons") {
    return Object.entries(set.sprites || {}).filter(([n]) => n.endsWith("button")).map(([n, s]) => [n, "Sprite", s]);
  }
  const s = (set.sprites || {})[spriteName];
  return s ? [[spriteName, "Sprite", s]] : [];
}

// Clicks on any Download button.
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-asset]");
  if (!button || !currentGame) return;
  const set = assets[currentGame.name] || {};
  const name = button.dataset.asset;
  const text = (set.sprites || {})[name] || (set.backdrops || {})[name];
  if (text) downloadAsset(name, text);
});
