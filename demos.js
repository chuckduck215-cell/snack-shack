// demos.js — playable "Try it" versions of every game.
//
// Each one copies its tutorial's finished Scratch blocks (the "Both" version,
// so it works with touch AND keyboard), using the same numbers and rules:
//   - It runs 30 times a second, like Scratch.
//   - It uses Scratch's coordinates: x from -240 (left) to 240 (right),
//     y from -180 (bottom) to 180 (top), and directions where 90 = right.
//   - Speech bubbles and variable boxes look like Scratch's.
// The comment above each game shows the blocks it copies.
//
// Every demo has:  help (a line about controls), start() (green flag),
// update(s) (one Scratch frame) and draw(ctx, s).
// Setting s.over ends the game (like "stop all").

const W = 480, H = 360, FPS = 30;
const input = { keys: {}, x: W / 2, y: H / 2, down: false, tapped: false, pressed: null };

// ---------- Scratch-like helpers ----------

const toScreenX = (x) => x + 240;           // Scratch x -> canvas x
const toScreenY = (y) => 180 - y;           // Scratch y -> canvas y (canvas y goes down)
const mouseX = () => Math.round(input.x - 240);
const mouseY = () => Math.round(180 - input.y);
const mouseDown = () => input.down;
const key = (name) => !!input.keys[name];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seconds = (n) => Math.round(n * FPS);  // "wait n seconds" in frames

// Scratch's "pick random": whole numbers if both ends are whole, otherwise decimals.
function pickRandom(a, b) {
  if (Number.isInteger(a) && Number.isInteger(b)) return a + Math.floor(Math.random() * (b - a + 1));
  return a + Math.random() * (b - a);
}

// "move (n) steps" in the sprite's direction (0 = up, 90 = right).
function move(o, steps) {
  const r = o.dir * Math.PI / 180;
  o.x += steps * Math.sin(r);
  o.y += steps * Math.cos(r);
}

// Keep a direction between -179 and 180, like Scratch does.
function wrapDir(d) {
  d = ((d + 179) % 360 + 360) % 360 - 179;
  return d;
}

// "point towards (mouse-pointer)"
function pointTowardsMouse(o) {
  const dx = mouseX() - o.x, dy = mouseY() - o.y;
  if (dx === 0 && dy === 0) return;
  o.dir = wrapDir(90 - Math.atan2(dy, dx) * 180 / Math.PI);
}

// Scratch won't let a sprite leave the stage completely: at least 15 pixels stay on it.
function fence(o, hw, hh) {
  const inset = Math.min(15, Math.floor(Math.min(hw, hh)));
  o.x = clamp(o.x, -240 - hw + inset, 240 + hw - inset);
  o.y = clamp(o.y, -180 - hh + inset, 180 + hh - inset);
}

// "if on edge, bounce" — Scratch's own rule.
function bounceOnEdge(o, hw, hh) {
  const dLeft = Math.max(0, 240 + (o.x - hw)), dRight = Math.max(0, 240 - (o.x + hw));
  const dTop = Math.max(0, 180 - (o.y + hh)), dBottom = Math.max(0, 180 + (o.y - hh));
  let edge = "", min = Infinity;
  if (dLeft < min) { min = dLeft; edge = "left"; }
  if (dTop < min) { min = dTop; edge = "top"; }
  if (dRight < min) { min = dRight; edge = "right"; }
  if (dBottom < min) { min = dBottom; edge = "bottom"; }
  if (min > 0) return;                       // not touching an edge
  const r = (90 - o.dir) * Math.PI / 180;
  let dx = Math.cos(r), dy = -Math.sin(r);
  if (edge === "left") dx = Math.max(0.2, Math.abs(dx));
  if (edge === "top") dy = Math.max(0.2, Math.abs(dy));
  if (edge === "right") dx = -Math.max(0.2, Math.abs(dx));
  if (edge === "bottom") dy = -Math.max(0.2, Math.abs(dy));
  o.dir = wrapDir(Math.atan2(dy, dx) * 180 / Math.PI + 90);
  o.x = clamp(o.x, -240 + hw, 240 - hw);
  o.y = clamp(o.y, -180 + hh, 180 - hh);
}

// Do two boxes touch? A box is {x, y, hw, hh}: center plus half width/height.
function boxesTouch(a, b) {
  return Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < a.hh + b.hh;
}
const box = (o, hw, hh) => ({ x: o.x, y: o.y, hw, hh });

// A speech bubble: say(s, who, text, secs) — secs 0 means "say" forever.
function say(s, who, text, secs) {
  s.bubbles = s.bubbles || {};
  s.bubbles[who] = { text: String(text), t: secs ? seconds(secs) : Infinity };
}
function tickBubbles(s) {
  for (const k in s.bubbles || {}) if (--s.bubbles[k].t <= 0) delete s.bubbles[k];
}

// "say ... for n seconds" then "stop all": freeze, show the bubble, then end.
function sayThenStop(s, who, text, secs) {
  say(s, who, text, secs);
  s.ending = seconds(secs);
  s.endText = text;
}

// ---------- Drawing helpers ----------

const pictureCache = {};
function picture(gameName, name) {
  const k = gameName + "/" + name;
  if (!pictureCache[k]) {
    const set = assets[gameName];
    const img = new Image();
    img.src = assetUrl(set.sprites[name] || set.backdrops[name]);
    pictureCache[k] = img;
  }
  return pictureCache[k];
}

// Draw a sprite at Scratch position (x, y), size w x h, turned to `dir`.
let missingPicture = false;     // true if a picture wasn't loaded yet when drawing
function sprite(ctx, gameName, name, x, y, w, h, dir = 90, flip = false) {
  const img = picture(gameName, name);
  if (!img.complete) { missingPicture = true; return; }
  ctx.save();
  ctx.translate(toScreenX(x), toScreenY(y));
  if (flip) ctx.scale(-1, 1);
  else ctx.rotate((dir - 90) * Math.PI / 180);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function backdrop(ctx, gameName, name) {
  const img = picture(gameName, name);
  if (img.complete) ctx.drawImage(img, 0, 0, W, H); else missingPicture = true;
}

function font(size, bold = true) {
  return `${bold ? "bold " : ""}${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
}

// Variable boxes in the top-left corner, like Scratch's.
function monitors(ctx, list) {
  let y = 6;
  for (const [name, value] of list) {
    ctx.font = font(12);
    const nameW = ctx.measureText(name).width;
    const val = String(Math.round(value * 100) / 100);
    const valW = Math.max(30, ctx.measureText(val).width + 14);
    const w = nameW + valW + 18;
    ctx.fillStyle = "#e6f0ff"; ctx.strokeStyle = "#c4ccd6"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(6, y, w, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#575e75"; ctx.textAlign = "left";
    ctx.fillText(name, 12, y + 15);
    ctx.fillStyle = "#ff8c1a";
    ctx.beginPath(); ctx.roundRect(12 + nameW + 6, y + 3, valW, 16, 4); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
    ctx.fillText(val, 12 + nameW + 6 + valW / 2, y + 15);
    y += 27;
  }
}

// A Scratch-style speech bubble above-right of a sprite whose top is at (x, top).
function bubble(ctx, text, x, top) {
  ctx.font = font(14, false);
  const words = text.split(" "), lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > 150 && line) { lines.push(line); line = w; } else line = test;
  }
  lines.push(line);
  const w = Math.max(50, ...lines.map((l) => ctx.measureText(l).width)) + 20;
  const h = lines.length * 18 + 14;
  let bx = toScreenX(x) + 4, by = toScreenY(top) - h - 14;
  bx = clamp(bx, 2, W - w - 2); by = clamp(by, 2, H - h - 16);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 14, by + h - 1); ctx.lineTo(bx + 8, by + h + 12); ctx.lineTo(bx + 28, by + h - 1);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.fillRect(bx + 13, by + h - 3, 16, 4);
  ctx.fillStyle = "#575e75"; ctx.textAlign = "left";
  lines.forEach((l, i) => ctx.fillText(l, bx + 10, by + 22 + i * 18));
}

function drawBubble(ctx, s, who, x, top) {
  const b = (s.bubbles || {})[who];
  if (b) bubble(ctx, b.text, x, top);
}

// ---------- The games ----------

const demos = {
  /* PONG
     Paddle: go to x:0 y:-150, forever: set x to (mouse x)
     Ball:   go to x:0 y:0, point in direction (pick random 150 to 210)
             forever: move 8 steps, if on edge bounce,
               if touching Paddle: point in direction (pick random -30 to 30), move 10 steps, change score by 1
               if touching color red: say "Game over!" for 1 second, stop all */
  "Pong": {
    help: "Move the paddle with your finger or the mouse.",
    preview() { return { paddle: { x: -30, y: -150 }, ball: { x: 50, y: -40, dir: 200 }, score: 7 }; },
    start() { return { paddle: { x: 0, y: -150 }, ball: { x: 0, y: 0, dir: pickRandom(150, 210) }, score: 0 }; },
    update(s) {
      s.paddle.x = mouseX(); fence(s.paddle, 55, 9);
      const b = s.ball;
      move(b, 8);
      bounceOnEdge(b, 12, 12);
      if (boxesTouch(box(b, 10, 10), box(s.paddle, 54, 8))) {
        b.dir = pickRandom(-30, 30);
        move(b, 10);
        s.score++;
      }
      if (b.y - 10 < -168) sayThenStop(s, "ball", "Game over!", 1);   // the red line
    },
    draw(ctx, s) {
      backdrop(ctx, "Pong", "Pong Court");
      sprite(ctx, "Pong", "Paddle", s.paddle.x, s.paddle.y, 134, 38);
      sprite(ctx, "Pong", "Ball", s.ball.x, s.ball.y, 46, 46);
      drawBubble(ctx, s, "ball", s.ball.x, s.ball.y + 12);
      monitors(ctx, [["score", s.score]]);
    },
  },

  /* FLAPPY FLYER
     Bird:  go to x:-100 y:0, set speed to 0
            forever: change speed by -1, change y by speed, if touching Pipe or edge: stop all
            when space key pressed: set speed to 10
            forever: wait until mouse down, set speed to 10, wait until not mouse down
     Pipe:  set score to 0, hide, forever: create clone, wait 2 seconds
            clone: go to x:240 y:(pick random -100 to 100), show,
                   repeat until x < -230: change x by -4; change score by 1, delete clone */
  "Flappy Flyer": {
    help: "Tap, click or press Space to flap. Fly through the gaps!",
    preview() { return { bird: { x: -100, y: 15 }, speed: 0, pipes: [{ x: -20, y: -10 }, { x: 220, y: 60 }], score: 3 }; },
    start() { return { bird: { x: -100, y: 0 }, speed: 0, pipes: [], wait: 0, score: 0, held: false }; },
    pipeHit(bird, p) {
      const b = box(bird, 19, 19);
      // The solid parts of a pipe: top and bottom pipe, plus their wider caps by the gap.
      const parts = [
        { x: p.x, y: p.y + 225, hw: 32, hh: 155 }, { x: p.x, y: p.y - 225, hw: 32, hh: 155 },
        { x: p.x, y: p.y + 87, hw: 40, hh: 17 }, { x: p.x, y: p.y - 87, hw: 40, hh: 17 },
      ];
      return parts.some((part) => boxesTouch(b, part));
    },
    update(s) {
      if (input.pressed === " ") s.speed = 10;
      if (!s.held && mouseDown()) { s.speed = 10; s.held = true; }
      else if (s.held && !mouseDown()) s.held = false;
      // Pipes
      if (--s.wait <= 0) { s.pipes.push({ x: 240, y: pickRandom(-100, 100) }); s.wait = seconds(2); }
      for (const p of s.pipes) {
        if (p.x < -230) { p.gone = true; s.score++; } else p.x -= 4;
      }
      s.pipes = s.pipes.filter((p) => !p.gone);
      // Bird
      s.speed -= 1;
      s.bird.y += s.speed;
      fence(s.bird, 25, 25);
      const touchingEdge = s.bird.y + 25 >= 180 || s.bird.y - 25 <= -180;
      if (touchingEdge || s.pipes.some((p) => this.pipeHit(s.bird, p))) s.over = "Game over! Score: " + s.score;
    },
    draw(ctx, s) {
      backdrop(ctx, "Flappy Flyer", "Sky");
      for (const p of s.pipes) sprite(ctx, "Flappy Flyer", "Pipe", p.x, p.y, 84, 760);
      sprite(ctx, "Flappy Flyer", "Bird", s.bird.x, s.bird.y, 50, 50);
      monitors(ctx, [["score", s.score]]);
    },
  },

  /* DONUT CLICKER
     Donut:   set donuts to 0, set per click to 1, wait until donuts > 99, say "You win! 🎉" for 3 seconds
              when this sprite clicked: change donuts by (per click), start sound,
                set size to 90%, wait 0.1 seconds, set size to 100%
     Upgrade: when this sprite clicked: if donuts > 9: change donuts by -10, change per click by 1
              else say "You need 10 donuts!" for 1 second */
  "Donut Clicker": {
    help: "Tap the donut! Tap UPGRADE when you have 10 donuts. Get 100 to win.",
    preview() { return { ...this.start(), donuts: 42, perClick: 3 }; },
    start() { return { donuts: 0, perClick: 1, size: 100, shrink: 0, won: false, donut: { x: 0, y: 0 }, upgrade: { x: 0, y: -140 } }; },
    update(s) {
      tickBubbles(s);
      if (s.shrink > 0 && --s.shrink === 0) s.size = 100;
      if (input.tapped) {
        const m = { x: mouseX(), y: mouseY(), hw: 0, hh: 0 };
        if (boxesTouch(m, box(s.upgrade, 73, 23))) {           // Upgrade is in front
          if (s.donuts > 9) { s.donuts -= 10; s.perClick += 1; }
          else say(s, "upgrade", "You need 10 donuts!", 1);
        } else if (Math.hypot(m.x, m.y) < 74 * s.size / 100) {
          s.donuts += s.perClick;
          s.size = 90; s.shrink = seconds(0.1);
        }
      }
      if (!s.won && s.donuts > 99) { s.won = true; say(s, "donut", "You win! 🎉", 3); }
    },
    draw(ctx, s) {
      backdrop(ctx, "Donut Clicker", "Bakery");
      const d = 160 * s.size / 100;
      sprite(ctx, "Donut Clicker", "Donut", 0, 0, d, d);
      sprite(ctx, "Donut Clicker", "Upgrade", s.upgrade.x, s.upgrade.y, 150, 50);
      drawBubble(ctx, s, "donut", 30, 75);
      drawBubble(ctx, s, "upgrade", 40, -112);
      monitors(ctx, [["donuts", s.donuts], ["per click", s.perClick]]);
    },
  },

  /* MAZE  (Player at 40% size, rotation style "don't rotate")
     go to x:-200 y:150, reset timer, forever:
       if key right: change x by 3, if touching blue: change x by -3   (same for left, up, down)
       if mouse down: point towards mouse-pointer, move 3 steps, if touching blue: move -3 steps
       if touching Goal: say (join "Your time: " (round timer)) for 3 seconds, stop all */
  "Maze": {
    help: "Use the arrow keys, or hold your finger where you want to go. Walls stop you!",
    preview() { return { ...this.start(), p: { x: -90, y: -60, dir: 90 } }; },
    walls: [[0, 0, 480, 10], [0, 350, 480, 10], [0, 0, 10, 360], [470, 0, 10, 360],
      [95, 0, 10, 270], [195, 90, 10, 270], [295, 0, 10, 270], [395, 90, 10, 270],
      [105, 175, 50, 10], [345, 175, 50, 10], [10, 175, 40, 10], [245, 175, 50, 10]],
    touchingBlue(p) {
      const cx = toScreenX(p.x), cy = toScreenY(p.y);
      return this.walls.some(([x, y, w, h]) => Math.hypot(cx - clamp(cx, x, x + w), cy - clamp(cy, y, y + h)) < 7);
    },
    start() { return { p: { x: -200, y: 150, dir: 90 }, goal: { x: 200, y: -140 }, frames: 0 }; },
    update(s) {
      s.frames++;
      const p = s.p;
      if (key("ArrowRight")) { p.x += 3; if (this.touchingBlue(p)) p.x -= 3; }
      if (key("ArrowLeft")) { p.x -= 3; if (this.touchingBlue(p)) p.x += 3; }
      if (key("ArrowUp")) { p.y += 3; if (this.touchingBlue(p)) p.y -= 3; }
      if (key("ArrowDown")) { p.y -= 3; if (this.touchingBlue(p)) p.y += 3; }
      if (mouseDown()) {
        pointTowardsMouse(p);
        move(p, 3);
        if (this.touchingBlue(p)) move(p, -3);
      }
      if (boxesTouch(box(p, 7, 7), box(s.goal, 18, 18))) {
        sayThenStop(s, "player", "Your time: " + Math.round(s.frames / FPS), 3);
      }
    },
    draw(ctx, s) {
      backdrop(ctx, "Maze", "Maze");
      sprite(ctx, "Maze", "Goal", s.goal.x, s.goal.y, 50, 50);
      sprite(ctx, "Maze", "Player", s.p.x, s.p.y, 16, 16);
      drawBubble(ctx, s, "player", s.p.x, s.p.y + 8);
    },
  },

  /* PLATFORMER
     Buttons (Left/Right/Jump): forever: if mouse down and touching mouse-pointer: set var to 1, else 0
     Player: rotation style left-right, go to x:-180 y:0, set y speed to 0, forever:
       change y speed by -1, change y by y speed
       if touching green: change y by (0 - y speed), set y speed to 0,
         if key up or jump = 1: set y speed to 12
       if key right or right = 1: point in direction 90, change x by 5, if touching green: change x by -5
       if key left or left = 1: point in direction -90, change x by -5, if touching green: change x by 5
       if y position < -170: go to x:-180 y:0, set y speed to 0
     Coin: show, wait until touching Player, change coins by 1, start sound, hide
     Flag: wait until touching Player, say (join "You win with " coins " coins!") for 2 seconds, stop all */
  "Platformer": {
    help: "← → to run and ↑ to jump, or use the round buttons. Grab the coin and reach the flag! Pick a cosmetic below.",
    options: { label: "Cosmetic", values: ["None", "Cap", "Crown", "Party Hat", "Sunglasses", "Bow"], preview: "Cap" },
    preview() { return { ...this.start(), p: { x: -60, y: -40, dir: 90 } }; },
    // Only the green parts of the backdrop (the brown dirt isn't green).
    green: [[0, 300, 200, 18], [260, 300, 220, 18], [110, 240, 80, 14], [280, 236, 90, 14], [390, 180, 90, 14]],
    buttons: { left: { x: -205, y: -150 }, right: { x: -135, y: -150 }, jump: { x: 205, y: -150 } },
    touchingGreen(p) {
      const l = toScreenX(p.x) - 17, r = toScreenX(p.x) + 17, t = toScreenY(p.y) - 26, b = toScreenY(p.y) + 24;
      return this.green.some(([x, y, w, h]) => l < x + w && r > x && t < y + h && b > y);
    },
    start() {
      return { p: { x: -180, y: 0, dir: 90 }, ys: 0, coins: 0, coin: { x: -10, y: -25, shown: true }, flag: { x: 200, y: 25 } };
    },
    update(s) {
      tickBubbles(s);
      const on = (b) => mouseDown() && Math.hypot(mouseX() - b.x, mouseY() - b.y) < 28 ? 1 : 0;
      const leftVar = on(this.buttons.left), rightVar = on(this.buttons.right), jumpVar = on(this.buttons.jump);
      const p = s.p;
      s.ys -= 1;
      p.y += s.ys; fence(p, 20, 26);
      if (this.touchingGreen(p)) {
        p.y -= s.ys;
        s.ys = 0;
        if (key("ArrowUp") || jumpVar === 1) s.ys = 12;
      }
      if (key("ArrowRight") || rightVar === 1) { p.dir = 90; p.x += 5; if (this.touchingGreen(p)) p.x -= 5; }
      if (key("ArrowLeft") || leftVar === 1) { p.dir = -90; p.x -= 5; if (this.touchingGreen(p)) p.x += 5; }
      fence(p, 20, 26);
      if (p.y < -170) { p.x = -180; p.y = 0; s.ys = 0; }
      const me = box(p, 17, 25);
      if (s.coin.shown && boxesTouch(me, box(s.coin, 13, 13))) { s.coins += 1; s.coin.shown = false; }
      if (boxesTouch(me, box(s.flag, 18, 24))) {
        sayThenStop(s, "flag", "You win with " + s.coins + " coins!", 2);
      }
    },
    draw(ctx, s) {
      backdrop(ctx, "Platformer", "Level 1");
      if (s.coin.shown) sprite(ctx, "Platformer", "Coin", s.coin.x, s.coin.y, 30, 30);
      sprite(ctx, "Platformer", "Flag", s.flag.x, s.flag.y, 50, 50);
      const look = demoChoice("Platformer");
      sprite(ctx, "Platformer", look === "None" ? "Player" : "Player (" + look + ")", s.p.x, s.p.y, 40, 52, 90, s.p.dir < 0);
      sprite(ctx, "Platformer", "Left button", this.buttons.left.x, this.buttons.left.y, 56, 56);
      sprite(ctx, "Platformer", "Right button", this.buttons.right.x, this.buttons.right.y, 56, 56);
      sprite(ctx, "Platformer", "Jump button", this.buttons.jump.x, this.buttons.jump.y, 56, 56);
      drawBubble(ctx, s, "flag", s.flag.x, s.flag.y + 25);
      monitors(ctx, [["coins", s.coins]]);
    },
  },

  /* CATCH THE FRUIT
     Basket: go to x:0 y:-140, set score to 0, set lives to 3, forever:
               if key right: change x by 8; if key left: change x by -8; if mouse down: set x to mouse x
             wait until lives < 1, say (join "Game over! Score: " score) for 2 seconds, stop all
     Apple:  forever: go to x:(pick random -220 to 220) y:180
               repeat until touching Basket or y < -170: change y by (-5 - score / 5)
               if touching Basket: change score by 1, start sound, else change lives by -1 */
  "Catch the Fruit": {
    help: "Use ← → or slide your finger to move the basket. Don't miss 3 apples!",
    preview() { return { basket: { x: 40, y: -140 }, apple: { x: 55, y: 10 }, score: 5, lives: 2 }; },
    start() { return { basket: { x: 0, y: -140 }, apple: { x: pickRandom(-220, 220), y: 180 }, score: 0, lives: 3 }; },
    update(s) {
      const b = s.basket, a = s.apple;
      if (key("ArrowRight")) b.x += 8;
      if (key("ArrowLeft")) b.x -= 8;
      if (mouseDown()) b.x = mouseX();
      fence(b, 55, 30);
      const touching = boxesTouch(box(a, 16, 18), box(b, 50, 24));
      if (touching || a.y < -170) {
        if (touching) s.score += 1; else s.lives -= 1;
        a.x = pickRandom(-220, 220); a.y = 180;
      } else {
        a.y += -5 - s.score / 5;
        fence(a, 20, 22);
      }
      if (s.lives < 1) sayThenStop(s, "basket", "Game over! Score: " + s.score, 2);
    },
    draw(ctx, s) {
      backdrop(ctx, "Catch the Fruit", "Orchard");
      sprite(ctx, "Catch the Fruit", "Apple", s.apple.x, s.apple.y, 43, 44);
      sprite(ctx, "Catch the Fruit", "Basket", s.basket.x, s.basket.y, 110, 60);
      drawBubble(ctx, s, "basket", s.basket.x, s.basket.y + 30);
      monitors(ctx, [["score", s.score], ["lives", s.lives]]);
    },
  },

  /* WHACK-A-MOLE  (3 moles, from the "duplicate" step)
     Each mole: set score to 0, hide, forever:
       go to x:(pick random -180 to 180) y:(pick random -120 to 100), show,
       wait (1 - score / 50) seconds, hide, wait (pick random 0.5 to 1.5) seconds
     when this sprite clicked: change score by 1, start sound, hide
     Stage: switch backdrop to Grass, reset timer, wait until timer > 30,
            switch backdrop to Game Over, stop all */
  "Whack-a-Mole": {
    help: "Tap or click the moles before they hide! You have 30 seconds.",
    preview() {
      return { score: 9, frames: 0, moles: [{ x: -100, y: 40, shown: true }, { x: 110, y: -50, shown: true }, { shown: false }] };
    },
    start() {
      const moles = [0, 1, 2].map(() => ({ x: 0, y: 0, shown: false, phase: "next", t: 0 }));
      return { moles, score: 0, frames: 0 };
    },
    update(s) {
      s.frames++;
      for (const m of s.moles) {
        if (m.phase === "next") {
          m.x = pickRandom(-180, 180); m.y = pickRandom(-120, 100); m.shown = true;
          m.phase = "up"; m.t = Math.max(0, seconds(1 - s.score / 50));
        } else if (--m.t <= 0) {
          if (m.phase === "up") { m.shown = false; m.phase = "down"; m.t = seconds(pickRandom(0.5, 1.5)); }
          else m.phase = "next";
        }
      }
      if (input.tapped) {
        // The front mole (the last one drawn) gets the click.
        for (let i = s.moles.length - 1; i >= 0; i--) {
          const m = s.moles[i];
          if (m.shown && boxesTouch({ x: mouseX(), y: mouseY(), hw: 0, hh: 0 }, { x: m.x, y: m.y + 2, hw: 30, hh: 32 })) {
            s.score += 1; m.shown = false; break;
          }
        }
      }
      if (s.frames / FPS > 30) { s.gameOver = true; s.over = "Time's up! Score: " + s.score; }
    },
    draw(ctx, s) {
      backdrop(ctx, "Whack-a-Mole", s.gameOver ? "Game Over" : "Grass");
      for (const m of s.moles) if (m.shown) sprite(ctx, "Whack-a-Mole", "Mole", m.x, m.y, 80, 80);
      monitors(ctx, [["score", s.score]]);
    },
  },

  /* QUIZ GAME
     Host: set score to 0, say "Welcome to my quiz!" for 2 seconds
           ask "What is 5 + 3?" and wait: if answer = 8: say "Correct!" for 1 second, change score by 1
                                               else say "Oops! It was 8." for 1 second
           (same for the green and spider questions)
           say (join "You got " score " out of 3!") for 3 seconds */
  "Quiz Game": {
    help: "Type your answer in the box under the game and press Enter or ✓.",
    preview() { return { ...this.start(), score: 1, bubbles: { host: { text: "What is 5 + 3?", t: Infinity } } }; },
    script: [
      { say: "Welcome to my quiz!", secs: 2 },
      { ask: "What is 5 + 3?", answer: "8", wrong: "Oops! It was 8." },
      { ask: "What color do you get when you mix blue and yellow?", answer: "green", wrong: "Oops! It was green." },
      { ask: "How many legs does a spider have?", answer: "8", wrong: "Oops! It was 8." },
      { final: true },
    ],
    // Scratch's "=": numbers compare as numbers, words ignore capital letters.
    same(a, b) {
      const na = Number(a), nb = Number(b);
      if (String(a).trim() !== "" && !isNaN(na) && !isNaN(nb)) return na === nb;
      return String(a).toLowerCase() === String(b).toLowerCase();
    },
    start() { return { step: 0, t: 0, score: 0, host: { x: -150, y: -40 }, asking: null }; },
    update(s) {
      tickBubbles(s);
      if (s.t > 0) { s.t--; return; }
      const step = this.script[s.step];
      if (!step) { s.over = "You got " + s.score + " out of 3!"; return; }
      if (step.say) { say(s, "host", step.say, step.secs); s.t = seconds(step.secs); s.step++; }
      else if (step.ask) {
        if (s.asking === null) { s.asking = step.ask; say(s, "host", step.ask, 0); showAsk(true); }
        else if (s.answer !== undefined) {
          const right = this.same(s.answer, step.answer);
          if (right) s.score += 1;
          say(s, "host", right ? "Correct!" : step.wrong, 1);
          s.t = seconds(1); s.asking = null; s.answer = undefined; s.step++;
        }
      } else if (step.final) {
        say(s, "host", "You got " + s.score + " out of 3!", 3);
        s.t = seconds(3); s.step++;
      }
    },
    draw(ctx, s) {
      backdrop(ctx, "Quiz Game", "Quiz Show");
      sprite(ctx, "Quiz Game", "Host", s.host.x, s.host.y, 96, 96);
      drawBubble(ctx, s, "host", s.host.x + 20, s.host.y + 48);
      monitors(ctx, [["score", s.score]]);
    },
  },

  /* SPACE SHOOTER
     Ship:     go to x:0 y:-150, set score to 0, forever:
                 if key right: change x by 7; if key left: change x by -7; if mouse down: set x to mouse x
               forever: if key space or mouse down: create clone of Laser, wait 0.3 seconds
               wait until touching Asteroid, say "Boom! 💥" for 1 second, stop all
     Laser:    clone: go to Ship, show, repeat until y > 170: change y by 10; delete clone
     Asteroid: hide, forever: create clone, wait 1 second
               clone: go to x:(pick random -220 to 220) y:180, show,
                 repeat until y < -170: change y by -3, if touching Laser: change score by 1, delete clone */
  "Space Shooter": {
    help: "Use ← → or slide your finger to fly. Press Space or hold your finger down to fire!",
    preview() {
      return { ship: { x: -20, y: -150 }, lasers: [{ x: -20, y: -60 }, { x: -20, y: 20 }],
        rocks: [{ x: -20, y: 110 }, { x: 130, y: 40 }, { x: -160, y: -10 }], score: 4 };
    },
    start() { return { ship: { x: 0, y: -150 }, lasers: [], rocks: [], fireWait: 0, rockWait: 0, score: 0 }; },
    update(s) {
      tickBubbles(s);
      const ship = s.ship;
      if (key("ArrowRight")) ship.x += 7;
      if (key("ArrowLeft")) ship.x -= 7;
      if (mouseDown()) ship.x = mouseX();
      fence(ship, 32, 24);
      if (s.fireWait > 0) s.fireWait--;
      else if (key(" ") || mouseDown()) { s.lasers.push({ x: ship.x, y: ship.y }); s.fireWait = seconds(0.3); }
      if (--s.rockWait <= 0) { s.rocks.push({ x: pickRandom(-220, 220), y: 180 }); s.rockWait = seconds(1); }
      for (const l of s.lasers) { if (l.y > 170) l.gone = true; else l.y += 10; }
      for (const r of s.rocks) {
        if (r.y < -170) { r.gone = true; continue; }
        r.y -= 3;
        if (s.lasers.some((l) => !l.gone && boxesTouch(box(l, 3, 17), box(r, 25, 21)))) { s.score += 1; r.gone = true; }
      }
      s.lasers = s.lasers.filter((l) => !l.gone);
      s.rocks = s.rocks.filter((r) => !r.gone);
      if (s.rocks.some((r) => boxesTouch(box(ship, 26, 20), box(r, 25, 21)))) sayThenStop(s, "ship", "Boom! 💥", 1);
    },
    draw(ctx, s) {
      backdrop(ctx, "Space Shooter", "Space");
      for (const l of s.lasers) sprite(ctx, "Space Shooter", "Laser", l.x, l.y, 6, 34);
      for (const r of s.rocks) sprite(ctx, "Space Shooter", "Asteroid", r.x, r.y, 56, 47);
      sprite(ctx, "Space Shooter", "Ship", s.ship.x, s.ship.y, 63, 48);
      drawBubble(ctx, s, "ship", s.ship.x, s.ship.y + 24);
      monitors(ctx, [["score", s.score]]);
    },
  },

  /* CAR RACER
     Car:    go to x:0 y:-130, point in direction 90, set speed to 0, forever:
               if key up or mouse down: change speed by 0.5
               set speed to (speed * 0.95), move (speed) steps
               if key right: turn right 5 degrees; if key left: turn left 5 degrees
               if mouse down: point towards mouse-pointer
               if touching green: set speed to (speed * 0.8)
     Finish: set laps to 0, forever: wait until touching Car, change laps by 1, wait until not touching Car
             reset timer, wait until laps = 3,
             say (join "3 laps in " (round timer) " seconds!") for 3 seconds, stop all */
  "Car Racer": {
    help: "↑ for gas, ← → to steer. On a phone, hold your finger where you want to drive. Cross the line 3 times!",
    preview() { return { ...this.start(), car: { x: -60, y: -130, dir: 90 }, laps: 1 }; },
    // The road is the band around this rounded rectangle (see the Race Track backdrop).
    onRoad(sx, sy) {
      const qx = Math.abs(sx - 240) - (175 - 115), qy = Math.abs(sy - 180) - (125 - 115);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 115;
      return Math.abs(d) < 48;
    },
    // "touching green": any corner of the car off the road.
    touchingGreen(c) {
      const r = (c.dir - 90) * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
      return [[-22, -12], [22, -12], [22, 12], [-22, 12]].some(([dx, dy]) =>
        !this.onRoad(toScreenX(c.x) + dx * cos - dy * sin, toScreenY(c.y) + dx * sin + dy * cos));
    },
    start() {
      return { car: { x: 0, y: -130, dir: 90 }, speed: 0, finish: { x: 60, y: -125 }, laps: 0, onLine: false, frames: 0 };
    },
    update(s) {
      tickBubbles(s);
      s.frames++;
      const c = s.car;
      if (key("ArrowUp") || mouseDown()) s.speed += 0.5;
      s.speed *= 0.95;
      move(c, s.speed); fence(c, 24, 14);
      if (key("ArrowRight")) c.dir = wrapDir(c.dir + 5);
      if (key("ArrowLeft")) c.dir = wrapDir(c.dir - 5);
      if (mouseDown()) pointTowardsMouse(c);
      if (this.touchingGreen(c)) s.speed *= 0.8;
      // The finish line counts each time the car drives onto it.
      const touching = boxesTouch(box(c, 16, 10), box(s.finish, 7, 45));
      if (!s.onLine && touching) { s.laps += 1; s.onLine = true; }
      else if (s.onLine && !touching) s.onLine = false;
      if (s.laps === 3) sayThenStop(s, "finish", "3 laps in " + Math.round(s.frames / FPS) + " seconds!", 3);
    },
    draw(ctx, s) {
      backdrop(ctx, "Car Racer", "Race Track");
      sprite(ctx, "Car Racer", "Finish", s.finish.x, s.finish.y, 16, 90);
      sprite(ctx, "Car Racer", "Car", s.car.x, s.car.y, 48, 26, s.car.dir);
      drawBubble(ctx, s, "finish", s.finish.x, s.finish.y + 45);
      monitors(ctx, [["laps", s.laps]]);
    },
  },
};

// ---------- Choices (like the platformer's cosmetics) ----------

const demoChoices = {};
function demoChoice(gameName) {
  const opt = demos[gameName].options;
  if (!opt) return null;
  if (thumbnailMode) return opt.preview || opt.values[0];
  if (!(gameName in demoChoices)) {
    let saved = null;
    try { saved = localStorage.getItem("choice:" + gameName); } catch (e) {}
    demoChoices[gameName] = opt.values.includes(saved) ? saved : opt.values[0];
  }
  return demoChoices[gameName];
}

function showOptions(gameName) {
  const box = $("demo-options");
  const opt = demos[gameName].options;
  box.hidden = !opt;
  if (!opt) return;
  box.innerHTML = `<span class="demo-options-label">${opt.label}:</span>` +
    opt.values.map((v) => `<button class="demo-option ${v === demoChoice(gameName) ? "on" : ""}" data-value="${v}">${v}</button>`).join("");
  for (const b of box.querySelectorAll(".demo-option")) {
    b.addEventListener("click", () => {
      demoChoices[gameName] = b.dataset.value;
      try { localStorage.setItem("choice:" + gameName, b.dataset.value); } catch (e) {}
      showOptions(gameName);
      canvas.focus();
    });
  }
}

// ---------- Running a demo ----------

let demoGame = null, demoState = null, demoFrame = 0, demoLast = 0, demoExtra = 0;

function showAsk(on) {
  $("demo-ask").hidden = !on;
  if (on) { $("demo-answer").value = ""; $("demo-answer").focus(); }
}

function openDemo(game) {
  if (!demos[game.name]) return;
  demoGame = game.name;
  $("demo-title").textContent = "🎮 " + game.name;
  $("demo-help").textContent = demos[game.name].help;
  showOptions(game.name);
  $("demo").hidden = false;
  document.body.classList.add("demo-open");
  restartDemo();
  demoLast = performance.now();
  cancelAnimationFrame(demoFrame);
  demoFrame = requestAnimationFrame(tick);
  canvas.focus();          // so Space and arrows go to the game, not a button
}

function closeDemo() {
  $("demo").hidden = true;
  document.body.classList.remove("demo-open");
  cancelAnimationFrame(demoFrame);
  demoGame = null;
  input.keys = {};
  showAsk(false);
}

// The green flag.
function restartDemo() {
  if (document.activeElement && document.activeElement.id === "demo-restart") canvas.focus();
  showAsk(false);
  input.x = W / 2; input.y = H / 2;          // the mouse starts in the middle (0, 0)
  demoState = demos[demoGame].start();
}

// Runs 30 Scratch frames a second, however fast the screen refreshes.
function tick(now) {
  if (!demoGame) return;
  demoExtra += Math.min(now - demoLast, 200);
  demoLast = now;
  const demo = demos[demoGame], s = demoState;
  while (demoExtra >= 1000 / FPS) {
    demoExtra -= 1000 / FPS;
    if (s.over) {
      if (input.tapped || input.pressed === " ") { restartDemo(); break; }
    } else if (s.ending > 0) {
      if (--s.ending === 0) s.over = s.endText;          // "stop all" after the bubble
    } else {
      demo.update(s);
    }
    input.tapped = false;
    input.pressed = null;
  }
  const ctx = $("demo-canvas").getContext("2d");
  ctx.clearRect(0, 0, W, H);
  demo.draw(ctx, demoState);
  if (demoState.over) {
    ctx.fillStyle = "rgba(20, 16, 40, 0.6)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff"; ctx.font = font(26);
    ctx.fillText(demoState.over, W / 2, 165);
    ctx.fillStyle = "#ffd977"; ctx.font = font(16);
    ctx.fillText("Tap or press Space to play again", W / 2, 200);
  }
  demoFrame = requestAnimationFrame(tick);
}

// ---------- Touch, mouse and keyboard ----------

function toCanvas(e) {
  const r = $("demo-canvas").getBoundingClientRect();
  input.x = clamp((e.clientX - r.left) / r.width * W, 0, W);
  input.y = clamp((e.clientY - r.top) / r.height * H, 0, H);
}

const canvas = $("demo-canvas");
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  toCanvas(e);
  input.down = true; input.tapped = true;
});
canvas.addEventListener("pointermove", toCanvas);
const lift = () => { input.down = false; };
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);

window.addEventListener("keydown", (e) => {
  if (!demoGame) return;
  if (e.key === "Escape") { closeDemo(); return; }
  if (e.target === $("demo-answer")) return;          // typing an answer
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
  if (!input.keys[e.key]) input.pressed = e.key;      // only the moment it's pressed
  input.keys[e.key] = true;
});
window.addEventListener("keyup", (e) => { input.keys[e.key] = false; });

$("demo-ask").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!demoState) return;
  demoState.answer = $("demo-answer").value;
  showAsk(false);
});
$("demo-close").addEventListener("click", closeDemo);
$("demo-restart").addEventListener("click", restartDemo);
$("demo").addEventListener("click", (e) => { if (e.target === $("demo")) closeDemo(); });

// ---------- Pictures on the game cards ----------
// Each card shows a scene from its game, drawn with the same code as the game.
let thumbnailMode = false;
function drawThumbnails(tries = 0) {
  missingPicture = false;
  thumbnailMode = true;
  for (const c of document.querySelectorAll(".card-thumb")) {
    const demo = demos[c.dataset.game];
    if (!demo) continue;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    demo.draw(ctx, demo.preview());
  }
  thumbnailMode = false;
  // Pictures load a moment later; draw again until they're all there.
  if (missingPicture && tries < 40) setTimeout(() => drawThumbnails(tries + 1), 100);
}
drawThumbnails();
