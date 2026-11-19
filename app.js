// app.js — the code that makes the page work.
// The tutorial content itself lives in games.js.

const $ = (id) => document.getElementById(id);

const modeNames = {
  mobile: "Phone or tablet",
  pc: "Computer",
  both: "Both",
};

let currentGame = null;  // the game we're building
let currentMode = null;  // "mobile", "pc" or "both"
let steps = [];          // that game's steps for the chosen mode
let currentStep = 0;

// Show only one page at a time: "game-list", "mode-picker" or "tutorial".
function showPage(id) {
  for (const page of ["game-list", "mode-picker", "tutorial"]) {
    $(page).hidden = page !== id;
  }
  window.scrollTo({ top: 0 });
}

// ---------- Page 1: a card for every game ----------
function showGameCards() {
  for (const game of games) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-top">
        <canvas class="card-thumb" width="480" height="360" data-game="${game.name}" aria-label="Picture of ${game.name}"></canvas>
      </div>
      <div class="card-body">
        <h2>${game.name}</h2>
        <div class="meta"><span class="level ${game.level}">${game.level}</span></div>
        <p>${game.description}</p>
        <div class="card-buttons">
          <button class="try-small">Play it</button>
          <button class="start-tutorial">Start Tutorial</button>
        </div>
      </div>`;
    card.querySelector(".try-small").addEventListener("click", () => openDemo(game));
    card.querySelector(".start-tutorial").addEventListener("click", () => askMode(game));
    $("game-list").appendChild(card);
  }
}

// ---------- Page 2: phone, computer, or both? ----------
function askMode(game) {
  currentGame = game;
  $("picker-title").textContent = game.name;
  showPage("mode-picker");
}

// Build the list of steps for the chosen mode.
// A step can have its own pc / mobile / both version (see games.js).
function stepsFor(game, mode) {
  const list = [];
  for (const step of game.steps) {
    if (step[mode] === null) continue;            // this step is skipped for this mode
    list.push({ ...step, ...(step[mode] || {}) }); // use the special version if there is one
  }
  return list;
}

function startTutorial(mode) {
  if (typeof helperReset === "function") helperReset();   // a new tutorial starts a new helper chat
  currentMode = mode;
  steps = stepsFor(currentGame, mode);
  currentStep = 0;
  $("tutorial-title").textContent = currentGame.name;
  $("mode-chip").textContent = "Playing on: " + modeNames[mode] + " · Change";
  // Ready-made sprites and backdrops (from assets.js).
  $("assets-panel").innerHTML = assetsPanel(currentGame.name);
  $("assets-panel").hidden = true;
  $("assets-button").hidden = !assets[currentGame.name];
  showPage("tutorial");
  showStep();
}

// ---------- Page 3: the tutorial ----------
function showStep() {
  const step = steps[currentStep];
  const total = steps.length;
  $("step-box").hidden = false;
  $("nav-buttons").hidden = false;
  $("done").hidden = true;

  $("step-count").textContent = `Step ${currentStep + 1} of ${total}`;
  $("progress-fill").style.width = ((currentStep + 1) / total) * 100 + "%";
  $("step-sprite").textContent = step.sprite === "Stage" ? "On the Stage" : "Sprite: " + step.sprite;
  $("step-text").textContent = step.text;

  // The sprite or backdrop this step is about, ready to download.
  const stepAssets = assetsForStep(currentGame.name, step.sprite);
  $("step-assets").innerHTML = stepAssets.length
    ? `<div class="step-assets"><span class="step-assets-label">Use ${stepAssets.length > 1 ? "these" : "this"}:</span>${stepAssets
        .map(([name, kind, svgText]) => `<span class="mini-asset"><img src="${assetUrl(svgText)}" alt="">${name}<button class="plain-button" data-asset="${name}">Download</button></span>`)
        .join("")}</div>`
    : "";

  // Put the block text on the page, then ask scratchblocks to draw it.
  const box = $("step-code");
  box.innerHTML = "";
  const pre = document.createElement("pre");
  pre.className = "blocks";
  pre.textContent = step.code;
  box.appendChild(pre);
  if (window.scratchblocks) {
    scratchblocks.renderMatching("#step-code pre.blocks", {
      style: "scratch3",
      languages: ["en"],
      scale: window.innerWidth < 600 ? 0.65 : 1, // smaller blocks on phones
    });
  }

  $("back-button").disabled = currentStep === 0;
  $("next-button").textContent = currentStep === total - 1 ? "Finish" : "Next →";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showDone() {
  $("step-box").hidden = true;
  $("nav-buttons").hidden = true;
  $("done").hidden = false;
  $("step-count").textContent = "All done!";
  $("done-title").textContent = "You built " + currentGame.name + "!";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- Buttons ----------
$("next-button").addEventListener("click", () => {
  if (currentStep < steps.length - 1) { currentStep++; showStep(); }
  else showDone();
});
$("back-button").addEventListener("click", () => {
  if (currentStep > 0) { currentStep--; showStep(); }
});
for (const button of document.querySelectorAll(".mode-options button")) {
  button.addEventListener("click", () => startTutorial(button.dataset.mode));
}
$("mode-chip").addEventListener("click", () => askMode(currentGame));
$("try-button").addEventListener("click", () => openDemo(currentGame));
$("assets-button").addEventListener("click", () => { $("assets-panel").hidden = !$("assets-panel").hidden; });
$("home-button").addEventListener("click", () => showPage("game-list"));
$("picker-home-button").addEventListener("click", () => showPage("game-list"));
$("again-button").addEventListener("click", () => showPage("game-list"));

showGameCards();
