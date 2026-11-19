// assets.js — ready-made sprites and backdrops for every game, drawn as SVG.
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
      "Bird": svg(56, 44, `<ellipse cx="26" cy="24" rx="22" ry="18" fill="#ffbf00" stroke="#cc8f00" stroke-width="3"/>
        <ellipse cx="18" cy="28" rx="11" ry="7" fill="#fff1b8" stroke="#cc8f00" stroke-width="2"/>
        <circle cx="34" cy="17" r="7" fill="#fff"/><circle cx="36" cy="17" r="3.5" fill="#222"/>
        <path d="M44 24 L55 28 L44 32 Z" fill="#ff7a1a" stroke="#c75500" stroke-width="2"/>`),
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
      "Player": svg(40, 40, `<circle cx="20" cy="20" r="17" fill="#ff9f1a" stroke="#c97a10" stroke-width="3"/>
        <circle cx="14" cy="16" r="3" fill="#222"/><circle cx="26" cy="16" r="3" fill="#222"/>
        <path d="M12 25 Q20 32 28 25" fill="none" stroke="#222" stroke-width="3" stroke-linecap="round"/>`),
      "Goal": svg(50, 50, star(25, 26, 23, "#ffbf00")),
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
      "Player": svg(36, 48, `<rect x="6" y="14" width="24" height="26" rx="6" fill="#9966ff" stroke="#774dcb" stroke-width="3"/>
        <circle cx="18" cy="12" r="10" fill="#ffd6a8" stroke="#c9946a" stroke-width="3"/>
        <circle cx="22" cy="11" r="2.5" fill="#222"/><rect x="8" y="40" width="8" height="7" rx="2" fill="#333"/><rect x="20" y="40" width="8" height="7" rx="2" fill="#333"/>`),
      "Coin": svg(30, 30, `<circle cx="15" cy="15" r="13" fill="#ffbf00" stroke="#cc8f00" stroke-width="3"/>
        <text x="15" y="21" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#cc8f00" text-anchor="middle">$</text>`),
      "Flag": svg(40, 70, `<rect x="4" y="4" width="5" height="64" fill="#666"/>
        <path d="M9 6 L38 16 L9 28 Z" fill="#e8455d" stroke="#b02a3f" stroke-width="2"/>`),
      "Left button": arrowButton("Left", "M44 18 L22 35 L44 52 Z"),
      "Right button": arrowButton("Right", "M26 18 L48 35 L26 52 Z"),
      "Jump button": arrowButton("Jump", "M18 44 L35 22 L52 44 Z"),
    },
    backdrops: {
      // Ground and platforms are exactly #00aa00. Mind the gap!
      "Level 1": svg(480, 360, `<rect width="480" height="360" fill="#cfeaff"/>
        <g fill="#ffffff" opacity="0.8"><ellipse cx="110" cy="60" rx="40" ry="14"/><ellipse cx="330" cy="50" rx="48" ry="16"/></g>
        <g fill="#00aa00"><rect x="0" y="300" width="200" height="60"/><rect x="260" y="300" width="220" height="60"/>
        <rect x="110" y="240" width="80" height="14"/><rect x="280" y="236" width="90" height="14"/><rect x="390" y="180" width="90" height="14"/></g>
        <rect x="0" y="318" width="200" height="42" fill="#8a5a33"/><rect x="260" y="318" width="220" height="42" fill="#8a5a33"/>`),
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
      "Host": svg(90, 120, `<rect x="20" y="58" width="50" height="56" rx="12" fill="#5cb1d6" stroke="#3a8fb5" stroke-width="3"/>
        <circle cx="45" cy="36" r="26" fill="#ffd6a8" stroke="#c9946a" stroke-width="3"/>
        <path d="M20 30 C22 8 68 8 70 30 C60 20 30 20 20 30 Z" fill="#6b4a2b"/>
        <circle cx="36" cy="38" r="3.5" fill="#222"/><circle cx="54" cy="38" r="3.5" fill="#222"/>
        <path d="M36 48 Q45 56 54 48" fill="none" stroke="#222" stroke-width="3" stroke-linecap="round"/>
        <path d="M40 60 L45 70 L50 60 Z" fill="#e8455d"/>`),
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
      "Ship": svg(60, 70, `<path d="M30 2 C42 14 46 30 44 52 H16 C14 30 18 14 30 2 Z" fill="#e6e9f5" stroke="#8a91b5" stroke-width="3"/>
        <circle cx="30" cy="26" r="8" fill="#5cb1d6" stroke="#3a8fb5" stroke-width="3"/>
        <path d="M16 36 L2 58 L16 54 Z M44 36 L58 58 L44 54 Z" fill="#e8455d" stroke="#b02a3f" stroke-width="2"/>
        <path d="M22 52 L30 68 L38 52 Z" fill="#ffbf00"/>`),
      "Laser": svg(8, 26, `<rect x="1" y="1" width="6" height="24" rx="3" fill="#ff5fa2" stroke="#ffffff" stroke-width="1.5"/>`),
      "Asteroid": svg(56, 52, `<path d="M14 4 L38 2 L54 18 L50 40 L30 50 L8 44 L2 22 Z" fill="#8b7d6b" stroke="#5c5244" stroke-width="3"/>
        <circle cx="20" cy="20" r="6" fill="#6f6455"/><circle cx="36" cy="32" r="8" fill="#6f6455"/><circle cx="40" cy="14" r="4" fill="#6f6455"/>`),
    },
    backdrops: {
      "Space": svg(480, 360, `<rect width="480" height="360" fill="#0b0d2b"/>
        <g fill="#ffffff"><circle cx="30" cy="40" r="1.5"/><circle cx="90" cy="120" r="1"/><circle cx="150" cy="30" r="2"/><circle cx="210" cy="200" r="1.2"/>
        <circle cx="260" cy="80" r="1.5"/><circle cx="330" cy="150" r="1"/><circle cx="380" cy="40" r="2"/><circle cx="440" cy="220" r="1.5"/>
        <circle cx="60" cy="280" r="1.2"/><circle cx="180" cy="320" r="1.5"/><circle cx="300" cy="300" r="1"/><circle cx="420" cy="320" r="2"/></g>
        <circle cx="400" cy="90" r="34" fill="#9966ff"/><ellipse cx="400" cy="90" rx="56" ry="10" fill="none" stroke="#c9b3ff" stroke-width="4"/>
        ${star(80, 200, 6, "#ffbf00")}`),
    },
  },

  "Car Racer": {
    sprites: {
      // Points right, like the tutorial expects.
      "Car": svg(48, 28, `<rect x="2" y="5" width="44" height="18" rx="7" fill="#e8455d" stroke="#b02a3f" stroke-width="3"/>
        <rect x="18" y="8" width="14" height="12" rx="3" fill="#cfeaff"/>
        <g fill="#222"><rect x="6" y="0" width="10" height="6" rx="2"/><rect x="6" y="22" width="10" height="6" rx="2"/>
        <rect x="32" y="0" width="10" height="6" rx="2"/><rect x="32" y="22" width="10" height="6" rx="2"/></g>`),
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

function assetUrl(svgText) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
}

// Save an SVG file. In the artifact this asks the viewer first; on the plain
// website it's a normal download link.
async function downloadAsset(name, svgText) {
  const filename = name.replace(/[^A-Za-z0-9 _-]/g, "") + ".svg";
  const dl = window.claude ? await window.claude.use("downloads") : null;
  if (dl) {
    try { await dl.save({ filename, data: svgText }); } catch (e) { /* declined or unavailable */ }
    return;
  }
  const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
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
