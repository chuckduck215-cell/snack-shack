// app.js — the code that makes the page work.
// The tutorial content itself lives in games.js.

// Grab the parts of the page we need to change.
const gameList     = document.getElementById("game-list");
const tutorialPage = document.getElementById("tutorial");
const titleText    = document.getElementById("tutorial-title");
const stepCount    = document.getElementById("step-count");
const progressFill = document.getElementById("progress-fill");
const spriteTag    = document.getElementById("step-sprite");
const stepText     = document.getElementById("step-text");
const stepCode     = document.getElementById("step-code");
const backButton   = document.getElementById("back-button");
const nextButton   = document.getElementById("next-button");
const homeButton   = document.getElementById("home-button");

// Which game and which step we're on right now.
let currentGame = null;
let currentStep = 0;

// ---------- Page 1: show a card for every game ----------
function showGameCards() {
  for (const game of games) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-top" style="background:${game.color}">${game.emoji}</div>
      <div class="card-body">
        <h2>${game.name}</h2>
        <span class="level ${game.level}">${game.level}</span>
        <p>${game.description}</p>
        <button>Start Tutorial</button>
      </div>
    `;
    card.querySelector("button").addEventListener("click", () => startTutorial(game));
    gameList.appendChild(card);
  }
}

// ---------- Page 2: the tutorial ----------
function startTutorial(game) {
  currentGame = game;
  currentStep = 0;
  gameList.hidden = true;
  tutorialPage.hidden = false;
  titleText.textContent = game.emoji + " " + game.name;
  showStep();
}

function showStep() {
  const step = currentGame.steps[currentStep];
  const total = currentGame.steps.length;

  stepCount.textContent = `Step ${currentStep + 1} of ${total}`;
  progressFill.style.width = ((currentStep + 1) / total) * 100 + "%";
  spriteTag.textContent = "🎭 " + step.sprite;
  stepText.textContent = step.text;

  // Put the block text on the page, then ask scratchblocks to draw it.
  stepCode.innerHTML = "";
  const pre = document.createElement("pre");
  pre.className = "blocks";
  pre.textContent = step.code;
  stepCode.appendChild(pre);
  scratchblocks.renderMatching("#step-code pre.blocks", {
    style: "scratch3",
    languages: ["en"],
    scale: window.innerWidth < 600 ? 0.65 : 1, // smaller blocks on phones
  });

  // Turn the buttons on/off depending on where we are.
  backButton.disabled = currentStep === 0;
  nextButton.textContent = currentStep === total - 1 ? "Finish 🎉" : "Next ▶";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function goHome() {
  tutorialPage.hidden = true;
  gameList.hidden = false;
  window.scrollTo({ top: 0 });
}

// ---------- Buttons ----------
nextButton.addEventListener("click", () => {
  if (currentStep < currentGame.steps.length - 1) {
    currentStep++;
    showStep();
  } else {
    alert("🎉 You built " + currentGame.name + "! Click the green flag and play!");
    goHome();
  }
});

backButton.addEventListener("click", () => {
  if (currentStep > 0) {
    currentStep--;
    showStep();
  }
});

homeButton.addEventListener("click", goHome);

// Start!
showGameCards();
