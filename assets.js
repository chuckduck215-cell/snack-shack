// assets.js — ready-made sprites and backdrops for every game.
// Most are drawn here as SVG. Some (kenneyArt.…) are PNG art by Kenney
// (kenney.nl), which is CC0: free for anyone to use. See art.js.
//
// In Scratch: hover the "Choose a Sprite" button (bottom right) and pick
// "Upload Sprite", or hover "Choose a Backdrop" and pick "Upload Backdrop".
//
// Colors that the tutorials check with "touching color" are exact:
//   race-track grass #00aa00 and Pong's bottom line #ff0000.
// The maze walls and the platformer ground are sprites (Walls and Ground).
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

// The platformer player: a rounded box with a face, plus an optional cosmetic.
const cosmetics = ["None", "Cap", "Crown", "Party Hat", "Sunglasses", "Bow"];
function boxPlayer(cosmetic = "None") {
  const body = `<rect x="3" y="16" width="34" height="34" rx="10" fill="#4c97ff" stroke="#2f6fd6" stroke-width="3"/>`;
  const eyes = cosmetic === "Sunglasses"
    ? `<rect x="7" y="25" width="11" height="7" rx="2" fill="#222"/><rect x="22" y="25" width="11" height="7" rx="2" fill="#222"/>
       <rect x="17" y="27" width="6" height="2" fill="#222"/><rect x="9" y="26" width="4" height="2" fill="#fff" opacity="0.7"/>`
    : `<circle cx="14" cy="29" r="4" fill="#fff"/><circle cx="26" cy="29" r="4" fill="#fff"/>
       <circle cx="15" cy="30" r="2" fill="#222"/><circle cx="27" cy="30" r="2" fill="#222"/>`;
  const mouth = `<path d="M14 39 Q20 44 26 39" fill="none" stroke="#222" stroke-width="2.5" stroke-linecap="round"/>`;
  const hats = {
    "Cap": `<path d="M7 18 Q7 5 20 5 Q33 5 33 18 Z" fill="#e8455d" stroke="#b02a3f" stroke-width="2"/>
            <rect x="18" y="15" width="21" height="5" rx="2.5" fill="#b02a3f"/><circle cx="20" cy="5" r="2" fill="#b02a3f"/>`,
    "Crown": `<path d="M8 18 L8 6 L14 12 L20 3 L26 12 L32 6 L32 18 Z" fill="#ffbf00" stroke="#cc8f00" stroke-width="2" stroke-linejoin="round"/>
              <circle cx="20" cy="13" r="2" fill="#e8455d"/>`,
    "Party Hat": `<path d="M12 18 L20 1 L28 18 Z" fill="#9966ff" stroke="#774dcb" stroke-width="2" stroke-linejoin="round"/>
                  <path d="M15.5 12 H24.5 M17.8 7 H22.2" stroke="#ffbf00" stroke-width="2.5"/><circle cx="20" cy="2" r="2.5" fill="#ff5fa2"/>`,
    "Bow": `<path d="M25 11 L17 5 L17 17 Z M25 11 L33 5 L33 17 Z" fill="#ff5fa2" stroke="#c94580" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="25" cy="11" r="3" fill="#c94580"/>`,
  };
  return svg(40, 52, body + eyes + mouth + (hats[cosmetic] || ""));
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
      "Pipe": kenneyArt.pillar,
    },
    backdrops: {
      "Sky": kenneyArt.sky,
    },
  },

  "Donut Clicker": {
    sprites: {
      "Donut": kenneyArt.donut,
      "Upgrade": kenneyArt.upgrade,
    },
    backdrops: {
      "Bakery": kenneyArt.bakery,
    },
  },

  "Maze": {
    sprites: {
      "Player": kenneyArt.chick,
      "Goal": kenneyArt.star,
      "Walls": kenneyArt.walls,
    },
    backdrops: {
      // The old hand-drawn maze is no longer used (the Walls sprite and sandy floor are).
      "Maze": kenneyArt.mazefloor,
    },
  },

  "Platformer": {
    sprites: {
      "Ground": kenneyArt.ground,
      "Player": boxPlayer("None"),
      // Cosmetics: add these as extra costumes of the Player sprite.
      "Player (Cap)": boxPlayer("Cap"),
      "Player (Crown)": boxPlayer("Crown"),
      "Player (Party Hat)": boxPlayer("Party Hat"),
      "Player (Sunglasses)": boxPlayer("Sunglasses"),
      "Player (Bow)": boxPlayer("Bow"),
      "Coin": kenneyArt.coin,
      "Flag": kenneyArt.flag,
      "Left button": kenneyArt.btn_left,
      "Right button": kenneyArt.btn_right,
      "Jump button": kenneyArt.btn_jump,
    },
    backdrops: {
      // Ground and platforms are exactly #00aa00. Mind the gap!
      "Level 1": kenneyArt.level1,
    },
  },

  "Catch the Fruit": {
    sprites: {
      "Basket": kenneyArt.crate,
      "Apple": kenneyArt.apple,
    },
    backdrops: {
      "Orchard": kenneyArt.orchard,
    },
  },

  "Whack-a-Mole": {
    sprites: {
      "Mole": kenneyArt.mouse,
    },
    backdrops: {
      "Grass": kenneyArt.meadow,
      "Game Over": kenneyArt.gameover,
    },
  },

  "Quiz Game": {
    sprites: {
      "Host": kenneyArt.owl,
    },
    backdrops: {
      "Quiz Show": kenneyArt.quiz,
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
      "Race Track": kenneyArt.racetrack,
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
  if (spriteName === "Stage") {
    // Backdrops, plus the Walls or Ground sprite that goes with them.
    const extra = Object.entries(set.sprites || {}).filter(([n]) => n === "Walls" || n === "Ground").map(([n, s]) => [n, "Sprite", s]);
    return [...Object.entries(set.backdrops || {}).map(([n, s]) => [n, "Backdrop", s]), ...extra];
  }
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
