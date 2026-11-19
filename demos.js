// demos.js — playable "Try it" versions of every game, so you can see what
// you're about to build. They use the same sprites and backdrops as the
// tutorials (from assets.js) and work with touch, mouse and keyboard.
//
// Every demo has the same shape:
//   help:   one line explaining the controls
//   start() resets the game
//   update() moves things one step (60 times a second)
//   draw()  paints the picture
// Set s.over to a message to end the game.

const W = 480, H = 360;          // the same size as the Scratch stage
const input = { keys: {}, x: W / 2, y: H / 2, down: false, tapped: false, moved: false };

// ---------- Helpers ----------

const pictureCache = {};
function picture(gameName, name) {
  const key = gameName + "/" + name;
  if (!pictureCache[key]) {
    const set = assets[gameName];
    const img = new Image();
    img.src = assetUrl(set.sprites[name] || set.backdrops[name]);
    pictureCache[key] = img;
  }
  return pictureCache[key];
}

// Draw a picture centered on (x, y), optionally turned by `angle`.
function drawPicture(ctx, gameName, name, x, y, w, h, angle = 0) {
  const img = picture(gameName, name);
  if (!img.complete) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function backdrop(ctx, gameName, name) {
  const img = picture(gameName, name);
  if (img.complete) ctx.drawImage(img, 0, 0, W, H);
}

function label(ctx, text, x, y, size = 22, color = "#ffffff", align = "left") {
  ctx.font = `bold ${size}px "Baloo 2", "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const left = () => input.keys.ArrowLeft || input.keys.a;
const right = () => input.keys.ArrowRight || input.keys.d;
const up = () => input.keys.ArrowUp || input.keys.w;
const downKey = () => input.keys.ArrowDown || input.keys.s;
const space = () => input.keys[" "];

// Does a circle touch a rectangle [x, y, w, h]?
function circleHitsRect(cx, cy, r, [x, y, w, h]) {
  const nx = clamp(cx, x, x + w), ny = clamp(cy, y, y + h);
  return dist(cx, cy, nx, ny) < r;
}

// ---------- The games ----------

const demos = {
  "Pong": {
    help: "Move the paddle with your finger, the mouse, or the ← → keys.",
    start() { return { px: 240, bx: 240, by: 120, vx: rand(-3, 3), vy: 4, score: 0 }; },
    update(s) {
      if (input.moved) s.px = input.x;
      if (left()) s.px -= 8;
      if (right()) s.px += 8;
      s.px = clamp(s.px, 55, W - 55);
      s.bx += s.vx; s.by += s.vy;
      if (s.bx < 12 || s.bx > W - 12) s.vx *= -1;
      if (s.by < 12) s.vy = Math.abs(s.vy);
      if (s.vy > 0 && s.by > 314 && s.by < 336 && Math.abs(s.bx - s.px) < 62) {
        s.vy = -Math.abs(s.vy) * 1.04;          // a little faster every hit
        s.vx += (s.bx - s.px) / 18;
        s.score++;
      }
      if (s.by > 346) s.over = "Game over! Score: " + s.score;
    },
    draw(ctx, s) {
      backdrop(ctx, "Pong", "Pong Court");
      drawPicture(ctx, "Pong", "Paddle", s.px, 330, 110, 18);
      drawPicture(ctx, "Pong", "Ball", s.bx, s.by, 24, 24);
      label(ctx, "Score: " + s.score, 14, 30);
    },
  },

  "Flappy Flyer": {
    help: "Tap, click or press Space to flap. Fly through the gaps!",
    start() { return { y: 170, vy: 0, pipes: [], t: 0, score: 0 }; },
    update(s) {
      if (input.tapped || input.pressed === " ") s.vy = -7.5;
      s.vy += 0.45; s.y += s.vy;
      if (s.t++ % 95 === 0) s.pipes.push({ x: W + 40, gap: rand(110, 250), passed: false });
      for (const p of s.pipes) {
        p.x -= 3;
        if (!p.passed && p.x < 120) { p.passed = true; s.score++; }
        const hit = Math.abs(p.x - 120) < 32 + 14 && Math.abs(s.y - p.gap) > 70 - 14;
        if (hit) s.over = "Crash! Score: " + s.score;
      }
      s.pipes = s.pipes.filter((p) => p.x > -60);
      if (s.y > H - 10 || s.y < 0) s.over = "Crash! Score: " + s.score;
    },
    draw(ctx, s) {
      backdrop(ctx, "Flappy Flyer", "Sky");
      for (const p of s.pipes) drawPicture(ctx, "Flappy Flyer", "Pipe", p.x, p.gap, 84, 760);
      drawPicture(ctx, "Flappy Flyer", "Bird", 120, s.y, 56, 44, clamp(s.vy / 15, -0.5, 0.8));
      label(ctx, "Score: " + s.score, 14, 30);
    },
  },

  "Donut Clicker": {
    help: "Tap the donut! Tap UPGRADE (10 donuts) to earn more per tap. Get 100 to win.",
    start() { return { donuts: 0, perClick: 1, squish: 0, msg: "", msgT: 0 }; },
    update(s) {
      if (s.squish > 0) s.squish--;
      if (s.msgT > 0) s.msgT--;
      if (!input.tapped) return;
      if (dist(input.x, input.y, 240, 160) < 75) {
        s.donuts += s.perClick;
        s.squish = 6;
      } else if (Math.abs(input.x - 240) < 75 && Math.abs(input.y - 318) < 28) {
        if (s.donuts >= 10) { s.donuts -= 10; s.perClick++; s.msg = "Each tap now gives " + s.perClick + "!"; }
        else s.msg = "You need 10 donuts!";
        s.msgT = 70;
      }
      if (s.donuts >= 100) s.over = "You win! 🎉";
    },
    draw(ctx, s) {
      backdrop(ctx, "Donut Clicker", "Bakery");
      const size = s.squish ? 140 : 156;
      drawPicture(ctx, "Donut Clicker", "Donut", 240, 160, size, size);
      drawPicture(ctx, "Donut Clicker", "Upgrade", 240, 318, 150, 56);
      label(ctx, "Donuts: " + s.donuts, 14, 30, 22, "#ff5fa2");
      label(ctx, "Per tap: " + s.perClick, 14, 58, 18);
      if (s.msgT) label(ctx, s.msg, 240, 262, 20, "#ffffff", "center");
    },
  },

  "Maze": {
    help: "Use the arrow keys, or hold your finger where you want to go. Don't touch the walls!",
    walls: [[0, 0, 480, 10], [0, 350, 480, 10], [0, 0, 10, 360], [470, 0, 10, 360],
      [95, 0, 10, 270], [195, 90, 10, 270], [295, 0, 10, 270], [395, 90, 10, 270],
      [105, 175, 50, 10], [345, 175, 50, 10], [10, 175, 40, 10], [245, 175, 50, 10]],
    start() { return { x: 40, y: 30, t: 0 }; },
    update(s) {
      let dx = 0, dy = 0;
      if (left()) dx -= 2.5;
      if (right()) dx += 2.5;
      if (up()) dy -= 2.5;
      if (downKey()) dy += 2.5;
      if (input.down) {
        const d = dist(input.x, input.y, s.x, s.y);
        if (d > 4) { dx = (input.x - s.x) / d * 2.5; dy = (input.y - s.y) / d * 2.5; }
      }
      // Move one direction at a time, and step back if we hit a wall.
      s.x += dx; if (this.walls.some((w) => circleHitsRect(s.x, s.y, 8, w))) s.x -= dx;
      s.y += dy; if (this.walls.some((w) => circleHitsRect(s.x, s.y, 8, w))) s.y -= dy;
      s.t++;
      if (dist(s.x, s.y, 440, 322) < 20) s.over = "You escaped in " + Math.round(s.t / 60) + " seconds! 🎉";
    },
    draw(ctx, s) {
      backdrop(ctx, "Maze", "Maze");
      drawPicture(ctx, "Maze", "Goal", 440, 322, 30, 30);
      drawPicture(ctx, "Maze", "Player", s.x, s.y, 18, 18);
      label(ctx, "Time: " + Math.round(s.t / 60), W - 120, 36, 18, "#2d2a4a");
    },
  },

  "Platformer": {
    help: "← → to run and ↑ or Space to jump, or use the round buttons. Grab the coin and reach the flag!",
    ground: [[0, 300, 200, 60], [260, 300, 220, 60], [110, 240, 80, 14], [280, 236, 90, 14], [390, 180, 90, 14]],
    buttons: { left: [40, 326], right: [108, 326], jump: [440, 326] },
    start() { return { x: 60, y: 200, vy: 0, onGround: false, face: 1, coin: true, coins: 0 }; },
    pressed(name) {
      if (!input.down) return false;
      const [bx, by] = this.buttons[name];
      return dist(input.x, input.y, bx, by) < 32;
    },
    update(s) {
      const w = 24, h = 34;
      let dx = 0;
      if (left() || this.pressed("left")) { dx = -3.5; s.face = -1; }
      if (right() || this.pressed("right")) { dx = 3.5; s.face = 1; }
      s.x = clamp(s.x + dx, w / 2, W - w / 2);
      // Walking into the side of a platform pushes you back.
      for (const [rx, ry, rw, rh] of this.ground) {
        if (s.y > ry && s.y - h < ry + rh && Math.abs(s.x - (rx + rw / 2)) < rw / 2 + w / 2) s.x -= dx;
      }
      // Gravity, and landing on top of the green ground.
      const before = s.y;
      s.vy += 0.6; s.y += s.vy; s.onGround = false;
      for (const [rx, ry, rw] of this.ground) {
        const over = s.x + w / 2 > rx && s.x - w / 2 < rx + rw;
        if (over && s.vy >= 0 && before <= ry && s.y >= ry) { s.y = ry; s.vy = 0; s.onGround = true; }
      }
      if (s.onGround && (up() || space() || this.pressed("jump"))) s.vy = -11;
      if (s.y > H + 40) { s.x = 60; s.y = 200; s.vy = 0; }          // fell off: back to the start
      if (s.coin && dist(s.x, s.y - h / 2, 230, 205) < 24) { s.coin = false; s.coins++; }
      if (dist(s.x, s.y - h / 2, 440, 148) < 30) s.over = "You win with " + s.coins + " coin" + (s.coins === 1 ? "" : "s") + "! 🎉";
    },
    draw(ctx, s) {
      backdrop(ctx, "Platformer", "Level 1");
      if (s.coin) drawPicture(ctx, "Platformer", "Coin", 230, 205, 26, 26);
      drawPicture(ctx, "Platformer", "Flag", 440, 145, 36, 64);
      ctx.save();
      ctx.translate(s.x, s.y - 18);
      ctx.scale(s.face, 1);                        // face left or right
      drawPicture(ctx, "Platformer", "Player", 0, 0, 27, 36);
      ctx.restore();
      ctx.globalAlpha = 0.75;
      drawPicture(ctx, "Platformer", "Left button", ...this.buttons.left, 54, 54);
      drawPicture(ctx, "Platformer", "Right button", ...this.buttons.right, 54, 54);
      drawPicture(ctx, "Platformer", "Jump button", ...this.buttons.jump, 54, 54);
      ctx.globalAlpha = 1;
      label(ctx, "Coins: " + s.coins, 14, 30, 20, "#2d2a4a");
    },
  },

  "Catch the Fruit": {
    help: "Move the basket with your finger, the mouse, or the ← → keys. Don't miss 3 apples!",
    start() { return { bx: 240, ax: rand(30, 450), ay: -20, score: 0, lives: 3 }; },
    update(s) {
      if (input.moved) s.bx = input.x;
      if (left()) s.bx -= 8;
      if (right()) s.bx += 8;
      s.bx = clamp(s.bx, 50, W - 50);
      s.ay += 4 + s.score / 5;                      // faster as your score goes up
      const reset = () => { s.ax = rand(30, 450); s.ay = -20; };
      if (s.ay > 296 && s.ay < 330 && Math.abs(s.ax - s.bx) < 50) { s.score++; reset(); }
      else if (s.ay > H + 20) { s.lives--; reset(); }
      if (s.lives <= 0) s.over = "Game over! Score: " + s.score;
    },
    draw(ctx, s) {
      backdrop(ctx, "Catch the Fruit", "Orchard");
      drawPicture(ctx, "Catch the Fruit", "Apple", s.ax, s.ay, 36, 40);
      drawPicture(ctx, "Catch the Fruit", "Basket", s.bx, 320, 110, 60);
      label(ctx, "Score: " + s.score, 14, 30, 22, "#e8455d");
      label(ctx, "❤".repeat(s.lives), W - 14, 30, 22, "#e8455d", "right");
    },
  },

  "Whack-a-Mole": {
    help: "Tap or click the mole before it hides! You have 30 seconds.",
    holes: [[100, 110], [240, 110], [380, 110], [100, 250], [240, 250], [380, 250]],
    start() { return { hole: -1, wait: 40, show: 0, score: 0, t: 30 * 60, bonk: 0 }; },
    update(s) {
      if (--s.t <= 0) { s.over = "Time's up! You whacked " + s.score + " moles."; return; }
      if (s.bonk > 0) s.bonk--;
      if (s.hole < 0) {
        if (--s.wait <= 0) { s.hole = Math.floor(rand(0, 6)); s.show = Math.max(30, 70 - s.score * 2); }
      } else {
        const [hx, hy] = this.holes[s.hole];
        if (input.tapped && dist(input.x, input.y, hx, hy - 25) < 42) {
          s.score++; s.bonk = 12; s.bonkAt = [hx, hy];
          s.hole = -1; s.wait = rand(15, 45);
        } else if (--s.show <= 0) { s.hole = -1; s.wait = rand(15, 45); }
      }
    },
    draw(ctx, s) {
      backdrop(ctx, "Whack-a-Mole", "Grass");
      if (s.hole >= 0) {
        const [hx, hy] = this.holes[s.hole];
        drawPicture(ctx, "Whack-a-Mole", "Mole", hx, hy - 28, 76, 76);
      }
      if (s.bonk) label(ctx, "BONK!", s.bonkAt[0], s.bonkAt[1] - 50, 26, "#ffbf00", "center");
      label(ctx, "Score: " + s.score, 14, 30);
      label(ctx, "Time: " + Math.ceil(s.t / 60), W - 14, 30, 22, "#ffffff", "right");
    },
  },

  "Quiz Game": {
    help: "Tap the right answer, or press 1, 2 or 3. Five questions!",
    start() { const s = { n: 0, score: 0, feedback: 0 }; this.next(s); return s; },
    next(s) {
      s.a = Math.floor(rand(1, 11)); s.b = Math.floor(rand(1, 11));
      const right = s.a + s.b;
      const choices = new Set([right]);
      while (choices.size < 3) choices.add(clamp(right + Math.floor(rand(-4, 5)), 0, 30));
      s.choices = [...choices].sort(() => Math.random() - 0.5);
    },
    update(s) {
      if (s.feedback > 0) {
        if (--s.feedback === 0) {
          if (++s.n >= 5) s.over = "You got " + s.score + " out of 5! " + (s.score >= 4 ? "🎉" : "");
          else this.next(s);
        }
        return;
      }
      let pick = -1;
      if (["1", "2", "3"].includes(input.pressed)) pick = Number(input.pressed) - 1;
      if (input.tapped) s.choices.forEach((c, i) => { if (Math.abs(input.x - (110 + i * 130)) < 58 && Math.abs(input.y - 280) < 32) pick = i; });
      if (pick >= 0) {
        s.correct = s.choices[pick] === s.a + s.b;
        if (s.correct) s.score++;
        s.feedback = 60;
      }
    },
    draw(ctx, s) {
      backdrop(ctx, "Quiz Game", "Quiz Show");
      drawPicture(ctx, "Quiz Game", "Host", 60, 140, 80, 106);
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath(); ctx.roundRect(120, 70, 330, 90, 16); ctx.fill();
      label(ctx, `What is ${s.a} + ${s.b}?`, 285, 128, 30, "#3b2a6b", "center");
      s.choices.forEach((c, i) => {
        ctx.fillStyle = "#ffbf00";
        ctx.beginPath(); ctx.roundRect(52 + i * 130, 248, 116, 64, 14); ctx.fill();
        label(ctx, String(c), 110 + i * 130, 293, 30, "#ffffff", "center");
      });
      if (s.feedback) label(ctx, s.correct ? "Correct! ✔" : `Oops! It was ${s.a + s.b}`, 240, 214, 26, s.correct ? "#7CFC8A" : "#ff8fb5", "center");
      label(ctx, `Question ${s.n + 1} of 5`, 14, 30, 18);
      label(ctx, "Score: " + s.score, W - 14, 30, 18, "#ffffff", "right");
    },
  },

  "Space Shooter": {
    help: "Move with your finger, the mouse, or ← →. Hold your finger down or press Space to fire!",
    start() { return { x: 240, lasers: [], rocks: [], t: 0, cool: 0, score: 0 }; },
    update(s) {
      if (input.moved) s.x = input.x;
      if (left()) s.x -= 7;
      if (right()) s.x += 7;
      s.x = clamp(s.x, 30, W - 30);
      if (s.cool > 0) s.cool--;
      if ((input.down || space()) && s.cool === 0) { s.lasers.push({ x: s.x, y: 290 }); s.cool = 16; }
      if (s.t++ % 50 === 0) s.rocks.push({ x: rand(30, 450), y: -30, spin: rand(-0.05, 0.05), a: 0 });
      for (const l of s.lasers) l.y -= 10;
      for (const r of s.rocks) {
        r.y += 2.5 + s.score / 20; r.a += r.spin;
        for (const l of s.lasers) if (!l.gone && dist(l.x, l.y, r.x, r.y) < 28) { l.gone = r.gone = true; s.score++; }
        if (!r.gone && dist(r.x, r.y, s.x, 320) < 34) s.over = "Boom! 💥 Score: " + s.score;
      }
      s.lasers = s.lasers.filter((l) => !l.gone && l.y > -20);
      s.rocks = s.rocks.filter((r) => !r.gone && r.y < H + 40);
    },
    draw(ctx, s) {
      backdrop(ctx, "Space Shooter", "Space");
      for (const l of s.lasers) drawPicture(ctx, "Space Shooter", "Laser", l.x, l.y, 8, 26);
      for (const r of s.rocks) drawPicture(ctx, "Space Shooter", "Asteroid", r.x, r.y, 52, 48, r.a);
      drawPicture(ctx, "Space Shooter", "Ship", s.x, 320, 52, 60);
      label(ctx, "Score: " + s.score, 14, 30);
    },
  },

  "Car Racer": {
    help: "↑ for gas, ← → to steer. On a phone, hold your finger where you want to drive. Do 3 laps!",
    // The road is the band around this rounded rectangle (see the Race Track backdrop).
    onRoad(x, y) {
      const qx = Math.abs(x - 240) - (175 - 115), qy = Math.abs(y - 180) - (125 - 115);
      const sdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 115;
      return Math.abs(sdf) < 48;
    },
    start() { return { x: 240, y: 305, a: 0, speed: 0, laps: 0, halfway: false, t: 0 }; },
    update(s) {
      s.t++;
      const gas = up() || input.down;
      if (gas) s.speed += 0.25;
      if (left()) s.a -= 0.065;
      if (right()) s.a += 0.065;
      if (input.down) {
        // Turn smoothly toward the finger.
        let diff = Math.atan2(input.y - s.y, input.x - s.x) - s.a;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        s.a += clamp(diff, -0.07, 0.07);
      }
      s.speed *= 0.96;                                   // friction
      if (!this.onRoad(s.x, s.y)) s.speed *= 0.86;       // grass is slippery
      const oldX = s.x;
      s.x = clamp(s.x + Math.cos(s.a) * s.speed, 10, W - 10);
      s.y = clamp(s.y + Math.sin(s.a) * s.speed, 10, H - 10);
      if (s.y < 110) s.halfway = true;                    // reached the far side
      if (s.halfway && oldX < 300 && s.x >= 300 && s.y > 250) {
        s.laps++; s.halfway = false;
        if (s.laps >= 3) s.over = "3 laps in " + Math.round(s.t / 60) + " seconds! 🏁";
      }
    },
    draw(ctx, s) {
      backdrop(ctx, "Car Racer", "Race Track");
      drawPicture(ctx, "Car Racer", "Finish", 300, 305, 14, 92);
      drawPicture(ctx, "Car Racer", "Car", s.x, s.y, 40, 24, s.a);
      label(ctx, "Lap " + Math.min(s.laps + 1, 3) + " of 3", 14, 30);
      label(ctx, "Time: " + Math.round(s.t / 60), W - 14, 30, 22, "#ffffff", "right");
    },
  },
};

// ---------- Running a demo ----------

let demoGame = null, demoState = null, demoFrame = 0, demoLast = 0, demoExtra = 0;

function openDemo(game) {
  const demo = demos[game.name];
  if (!demo) return;
  demoGame = game.name;
  $("demo-title").textContent = "🎮 " + game.name;
  $("demo-help").textContent = demo.help;
  $("demo").hidden = false;
  document.body.classList.add("demo-open");
  restartDemo();
  demoLast = performance.now();
  cancelAnimationFrame(demoFrame);
  demoFrame = requestAnimationFrame(tick);
  $("demo-close").focus();
}

function closeDemo() {
  $("demo").hidden = true;
  document.body.classList.remove("demo-open");
  cancelAnimationFrame(demoFrame);
  demoGame = null;
  input.keys = {};
}

function restartDemo() {
  demoState = demos[demoGame].start();
  input.moved = false;
}

// Runs 60 game steps a second, however fast the screen refreshes.
function tick(now) {
  if (!demoGame) return;
  demoExtra += Math.min(now - demoLast, 100);
  demoLast = now;
  const demo = demos[demoGame];
  while (demoExtra >= 1000 / 60) {
    demoExtra -= 1000 / 60;
    if (demoState.over) {
      if (input.tapped || input.pressed === " ") restartDemo();
    } else {
      demo.update(demoState);
    }
    input.tapped = false;
    input.pressed = null;
  }
  const ctx = $("demo-canvas").getContext("2d");
  ctx.clearRect(0, 0, W, H);
  demo.draw(ctx, demoState);
  if (demoState.over) {
    ctx.fillStyle = "rgba(20, 16, 40, 0.65)";
    ctx.fillRect(0, 0, W, H);
    label(ctx, demoState.over, W / 2, 165, 28, "#ffffff", "center");
    label(ctx, "Tap or press Space to play again", W / 2, 205, 18, "#ffd977", "center");
  }
  demoFrame = requestAnimationFrame(tick);
}

// ---------- Touch, mouse and keyboard ----------

function toGame(e) {
  const r = $("demo-canvas").getBoundingClientRect();
  input.x = (e.clientX - r.left) / r.width * W;
  input.y = (e.clientY - r.top) / r.height * H;
}

const canvas = $("demo-canvas");
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  toGame(e);
  input.down = true; input.tapped = true; input.moved = true;
});
canvas.addEventListener("pointermove", (e) => { toGame(e); input.moved = true; });
const lift = () => { input.down = false; };
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);

window.addEventListener("keydown", (e) => {
  if (!demoGame) return;
  if (e.key === "Escape") { closeDemo(); return; }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
  if (!input.keys[e.key]) input.pressed = e.key;      // only the moment it's pressed
  input.keys[e.key] = true;
});
window.addEventListener("keyup", (e) => { input.keys[e.key] = false; });

$("demo-close").addEventListener("click", closeDemo);
$("demo-restart").addEventListener("click", restartDemo);
$("demo").addEventListener("click", (e) => { if (e.target === $("demo")) closeDemo(); });
