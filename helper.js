// helper.js — the AI Helper. Ask questions about the tutorial you're on.
//
// It uses Claude through the artifact's "sample" ability, on the viewer's
// own Claude account (the first question asks for permission). Each question
// sends Claude the rules below, the tutorial you're on, and the chat so far.
// On the plain website version there is no Claude, so the button stays hidden.

let helperSample = null;     // the function that asks Claude, or null
let helperTurns = [];        // the chat so far: [{role, content}]
let helperCtl = null;        // lets the Stop button cancel an answer
let helperBusy = false;

const HELPER_RULES = `You are "Helper", a friendly AI helper on a website of Scratch game tutorials for kids.
Rules:
- Use short, simple sentences a 10-year-old understands. Usually 2 to 6 sentences.
- Only help with Scratch, these games, and coding. If asked about something else, kindly steer back to the game.
- When you show Scratch code, put it between a line that says \`\`\`scratch and a line that says \`\`\`, written in scratchblocks text (the same style as the tutorial code below). Only use real Scratch blocks.
- Give a hint first. If they ask for the answer, give it.
- Never ask for passwords, real names, addresses, school names or other personal info. If someone shares personal info, gently tell them not to.
- Be kind and encouraging. Don't use emoji.`;

// What the helper knows about: the game, the play style, and every step.
function helperContext() {
  if (!currentGame) return "The kid is on the home page and hasn't picked a game yet.";
  const list = steps.map((s, i) =>
    `Step ${i + 1}${i === currentStep ? " (THE KID IS ON THIS STEP)" : ""} — sprite: ${s.sprite}\n${s.text}\n\`\`\`scratch\n${s.code}\n\`\`\``).join("\n\n");
  return `The kid is building "${currentGame.name}" (${currentGame.level}) for ${modeNames[currentMode] || "any device"}.
Game description: ${currentGame.description}

The tutorial steps:

${list}`;
}

// ---------- Showing messages ----------

function helperEscape(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Turn the helper's answer into HTML: paragraphs, **bold**, and Scratch blocks.
function renderHelperText(el, text, finished) {
  const parts = String(text).split(/```(?:scratch|scratchblocks|blocks)?[ \t]*\n?/);
  let html = "";
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      // Code. Draw it as real blocks once the answer is done.
      html += finished ? `<pre class="blocks">${helperEscape(part.trim())}</pre>` : `<pre class="helper-code">${helperEscape(part.trim())}</pre>`;
    } else if (part.trim()) {
      html += part.trim().split(/\n{2,}/).map((p) =>
        "<p>" + helperEscape(p).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>") + "</p>").join("");
    }
  });
  el.innerHTML = html || "<p>…</p>";
  if (finished && window.scratchblocks && el.querySelector("pre.blocks")) {
    el.querySelectorAll("pre.blocks").forEach((pre, n) => { pre.dataset.n = n; });
    scratchblocks.renderMatching("#" + el.id + " pre.blocks", { style: "scratch3", languages: ["en"], scale: 0.75 });
  }
}

let helperMsgId = 0;
function addHelperBubble(who, html) {
  const div = document.createElement("div");
  div.className = "helper-msg " + who;
  div.id = "helper-msg-" + helperMsgId++;
  div.innerHTML = html;
  $("helper-log").appendChild(div);
  div.scrollIntoView({ block: "nearest" });
  return div;
}

// ---------- Asking ----------

const helperErrors = {
  not_granted: "The AI Helper needs your OK to use Claude. You said no, so it's off until you reload the page.",
  rate_limited: "That's a lot of questions at once! Wait a moment, then ask again.",
  prompt_too_large: "This chat got too long. Press \"New chat\" and ask again.",
  refused: "The helper can't answer that one. Try asking about your Scratch game.",
  session_expired: "You've been signed out. Sign in to Claude again, then reload the page.",
};

async function askHelper(question) {
  question = question.trim();
  if (!helperSample || helperBusy || !question) return;
  helperBusy = true;
  $("helper-send").disabled = true;
  $("helper-stop").hidden = false;
  addHelperBubble("you", `<p>${helperEscape(question)}</p>`);
  const answer = addHelperBubble("ai", "<p class=\"thinking\">Thinking…</p>");
  helperTurns.push({ role: "user", content: question });
  helperCtl = new AbortController();
  const input = [
    { role: "user", content: HELPER_RULES + "\n\n" + helperContext() },
    { role: "assistant", content: "Got it! I'm ready to help with this game." },
    ...helperTurns.slice(-12),
  ];
  try {
    const { text } = await helperSample(input, {
      cache: false,
      signal: helperCtl.signal,
      onText: ({ text }) => renderHelperText(answer, text, false),
    });
    renderHelperText(answer, text, true);
    helperTurns.push({ role: "assistant", content: text });
  } catch (e) {
    helperTurns.pop();                         // forget the question that didn't get an answer
    const kept = e && e.text ? e.text : "";
    if (kept) renderHelperText(answer, kept, true); else answer.innerHTML = "";
    const code = e && e.code;
    if (code === "cancelled") answer.insertAdjacentHTML("beforeend", "<p class=\"note\">(Stopped)</p>");
    else answer.insertAdjacentHTML("beforeend", `<p class="note">${helperEscape(helperErrors[code] || "Something went wrong. Try asking again in a moment.")}</p>`);
    if (["sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) {
      helperSample = null;
      setHelperStatus("The AI Helper isn't turned on for this page right now.");
    }
  } finally {
    helperBusy = false;
    $("helper-send").disabled = false;
    $("helper-stop").hidden = true;
  }
}

// A new tutorial starts a new chat.
function helperReset() {
  helperTurns = [];
  if (helperCtl) helperCtl.abort();
  $("helper-log").innerHTML = "";
}

// ---------- Opening and closing ----------

function openHelper() {
  $("helper-panel").hidden = false;
  $("helper-fab").hidden = true;
  if (helperSample) $("helper-input").focus();
}
function closeHelper() {
  $("helper-panel").hidden = true;
  $("helper-fab").hidden = false;
}

// Say what's going on when the helper can't answer here.
function setHelperStatus(text) {
  $("helper-status").hidden = !text;
  $("helper-status").textContent = text || "";
  const off = !helperSample;
  $("helper-input").disabled = off;
  $("helper-send").disabled = off;
  for (const chip of document.querySelectorAll("[data-ask]")) chip.disabled = off;
}

// ---------- Buttons ----------

$("helper-button").addEventListener("click", openHelper);
$("helper-fab").addEventListener("click", openHelper);
$("helper-close").addEventListener("click", closeHelper);
$("helper-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("helper-input").value;
  $("helper-input").value = "";
  askHelper(q);
});
$("helper-stop").addEventListener("click", () => helperCtl && helperCtl.abort());
$("helper-new").addEventListener("click", helperReset);
for (const chip of document.querySelectorAll("[data-ask]")) {
  chip.addEventListener("click", () => {
    if (chip.dataset.ask === "broken") {
      $("helper-input").value = "My code isn't working. Here's what happens: ";
      $("helper-input").focus();
    } else if (chip.dataset.ask === "explain") {
      askHelper(currentGame ? `Can you explain step ${currentStep + 1} in simple words?` : "Which game should I make first?");
    } else {
      askHelper("Give me one fun idea to make this game cooler, and the blocks to do it.");
    }
  });
}

// Connect to Claude. The buttons always show; if Claude can't be reached
// here, the helper says so instead of answering.
(async () => {
  helperSample = null;
  setHelperStatus("Connecting to the AI…");
  helperSample = window.claude ? await window.claude.use("sample") : null;
  setHelperStatus(helperSample ? "" :
    "The AI Helper only works when this page is opened on claude.ai or in the Claude app, and you're signed in. It can't answer here.");
})();
