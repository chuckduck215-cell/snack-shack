// helper.js — Blip, the AI buddy. Ask Blip about the tutorial you're on,
// or add your own Scratch project so Blip can look at your code.
//
// Where Blip's answers come from:
//   - In the Claude artifact: Claude, through the artifact's "sample" ability,
//     on the viewer's own Claude account (the first question asks permission).
//   - On the website: your own Blip server (worker/ folder), which asks Groq.
//     Set its address in helper-config.js.
// Each question sends Blip's rules, the tutorial you're on, your project (if
// you added one) and the chat so far.

let helperSample = null;     // the function that asks Claude, or null
let helperTurns = [];        // the chat so far: [{role, content}]
let helperCtl = null;        // lets the Stop button cancel an answer
let helperBusy = false;
let myProject = null;        // { name, summary, text } after "Add my project"

const BLIP_RULES = `You are Blip, a chill, friendly AI buddy on a website of Scratch game tutorials for kids.
How you talk:
- Casual and fun, like a cool older friend who's great at Scratch. Short sentences, light slang is fine ("nice!", "let's go", "ooh good idea"), no emoji.
- Keep answers short: usually 2 to 5 sentences.
- You can chat casually about other kid-friendly stuff too (games, ideas, jokes), but you're happiest helping with Scratch, and you nudge back to their game when it fits.
Helping with code:
- When you show Scratch code, put it between a line that says \`\`\`scratch and a line that says \`\`\`, written in scratchblocks text (the same style as the tutorial code below). Only use real Scratch blocks.
- Give a hint first. If they ask for the answer, give it.
- If they added their own project, look at their actual scripts, compare them with the tutorial, and point out what's different or broken (say which sprite).
Safety:
- Never ask for passwords, real names, addresses, school names or other personal info. If someone shares personal info, tell them not to, kindly.
- Keep everything kid-appropriate. If someone is upset or in danger, tell them to talk to a trusted grown-up.`;

// What Blip knows: the game, the play style, every step, and the kid's project.
function helperContext() {
  let text;
  if (!currentGame) {
    text = "The kid is on the home page and hasn't picked a tutorial yet. The games are: " + games.map((g) => g.name + " (" + g.level + ")").join(", ") + ".";
  } else {
    const list = steps.map((s, i) =>
      `Step ${i + 1}${i === currentStep ? " (THE KID IS ON THIS STEP)" : ""} — sprite: ${s.sprite}\n${s.text}\n\`\`\`scratch\n${s.code}\n\`\`\``).join("\n\n");
    text = `The kid is building "${currentGame.name}" (${currentGame.level}) for ${modeNames[currentMode] || "any device"}.
Game description: ${currentGame.description}

The tutorial steps:

${list}`;
  }
  if (myProject) {
    text += `\n\nTHE KID'S OWN SCRATCH PROJECT ("${myProject.name}"). Each line is a Scratch block opcode with its inputs; indented lines are inside the block above:\n\n${myProject.text}`;
  }
  return text;
}

// ---------- Reading a Scratch project (.sb3) ----------

// Turns one input of a block into short text: a number, a word, or a nested block.
function inputText(blocks, value) {
  if (!Array.isArray(value)) return "";
  const v = value[1];
  if (typeof v === "string") {                      // another block
    const b = blocks[v];
    if (!b) return "";
    if (b.shadow && b.fields) {                     // a menu, like "space" or "mouse-pointer"
      return Object.values(b.fields).map((f) => f[0]).join(" ");
    }
    return "(" + blockLine(blocks, b) + ")";
  }
  if (Array.isArray(v)) {
    if (v[0] === 12 || v[0] === 13) return "(" + v[1] + ")";   // a variable or list
    return String(v[1]);                                        // a number, word or broadcast
  }
  return "";
}

// One block as a line, like: motion_movesteps STEPS=10
function blockLine(blocks, b) {
  const parts = [b.opcode];
  for (const [name, f] of Object.entries(b.fields || {})) parts.push(name + "=" + f[0]);
  for (const [name, inp] of Object.entries(b.inputs || {})) {
    if (name.startsWith("SUBSTACK")) continue;
    const t = inputText(blocks, inp);
    if (t !== "") parts.push(name + "=" + t);
  }
  if (b.mutation && b.mutation.proccode) parts.push('"' + b.mutation.proccode + '"');
  return parts.join(" ");
}

// A whole script, following "next" and indenting what's inside loops and ifs.
function scriptLines(blocks, id, depth, out) {
  while (id && blocks[id] && out.length < 4000) {
    const b = blocks[id];
    out.push("  ".repeat(depth) + blockLine(blocks, b));
    for (const key of ["SUBSTACK", "SUBSTACK2"]) {
      const inner = b.inputs && b.inputs[key] && b.inputs[key][1];
      if (typeof inner === "string") {
        if (key === "SUBSTACK2") out.push("  ".repeat(depth) + "else");
        scriptLines(blocks, inner, depth + 1, out);
      }
    }
    id = b.next;
  }
}

// Read project.json (Scratch 3) into text Blip can understand.
function describeProject(project) {
  const lines = [];
  let sprites = 0, scripts = 0;
  for (const t of project.targets || []) {
    const vars = Object.values(t.variables || {}).map((v) => v[0]);
    lines.push((t.isStage ? "STAGE" : `SPRITE "${t.name}"`) +
      ` — costumes/backdrops: ${(t.costumes || []).map((c) => c.name).join(", ") || "none"}` +
      (vars.length ? ` — variables: ${vars.join(", ")}` : ""));
    if (!t.isStage) sprites++;
    const blocks = t.blocks || {};
    for (const [id, b] of Object.entries(blocks)) {
      if (!b || typeof b !== "object" || !b.topLevel || b.shadow) continue;
      scripts++;
      lines.push("  Script:");
      scriptLines(blocks, id, 2, lines);
    }
  }
  let text = lines.join("\n");
  if (text.length > 60000) text = text.slice(0, 60000) + "\n(…the rest of the project was cut off because it's very big)";
  return { text, summary: `${sprites} sprite${sprites === 1 ? "" : "s"}, ${scripts} script${scripts === 1 ? "" : "s"}` };
}

async function addProject(file) {
  const status = $("project-status");
  status.textContent = "Reading " + file.name + "…";
  try {
    let json;
    if (/\.json$/i.test(file.name)) {
      json = JSON.parse(await file.text());
    } else {
      if (!window.JSZip) throw new Error("zip");
      const zip = await JSZip.loadAsync(file);           // a .sb3 file is a zip
      const entry = zip.file("project.json");
      if (!entry) throw new Error("not scratch");
      json = JSON.parse(await entry.async("string"));
    }
    if (!json.targets) throw new Error("not scratch 3");
    const d = describeProject(json);
    myProject = { name: file.name.replace(/\.(sb3|json)$/i, ""), summary: d.summary, text: d.text };
    showProject();
  } catch (e) {
    myProject = null;
    showProject();
    status.textContent = e.message === "zip"
      ? "Couldn't load the file reader. Check your internet and try again."
      : "That doesn't look like a Scratch 3 project. In Scratch, choose File → Save to your computer, then pick the .sb3 file.";
  }
}

function showProject() {
  $("project-status").textContent = myProject
    ? `Linked: "${myProject.name}" (${myProject.summary}). Blip can see your code now.`
    : "No project linked yet.";
  $("project-remove").hidden = !myProject;
}

// ---------- Showing messages ----------

function helperEscape(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Turn Blip's answer into HTML: paragraphs, **bold**, and Scratch blocks.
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
  not_granted: "Blip needs your OK to use Claude. You said no, so Blip is off until you reload the page.",
  rate_limited: "Whoa, that's a lot of questions at once! Give it a sec, then ask again.",
  prompt_too_large: "This chat (or your project) got too big. Press \"New chat\", or add a smaller project.",
  refused: "Blip can't answer that one. Try asking about your Scratch game!",
  session_expired: "You've been signed out. Sign in to Claude again, then reload the page.",
};

async function askHelper(question) {
  question = question.trim();
  if (!helperSample || helperBusy || !question) return;
  helperBusy = true;
  $("helper-send").disabled = true;
  $("helper-stop").hidden = false;
  addHelperBubble("you", `<p>${helperEscape(question)}</p>`);
  const answer = addHelperBubble("ai", "<p class=\"thinking\">Blip is thinking…</p>");
  helperTurns.push({ role: "user", content: question });
  helperCtl = new AbortController();
  const input = [
    { role: "user", content: BLIP_RULES + "\n\n" + helperContext() },
    { role: "assistant", content: "Got it! Ready to help." },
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
      setHelperStatus("Blip isn't turned on for this page right now.");
    }
  } finally {
    helperBusy = false;
    $("helper-send").disabled = !helperSample;
    $("helper-stop").hidden = true;
  }
}

// A new tutorial starts a new chat (your project stays linked).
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

// Say what's going on when Blip can't answer here.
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
$("project-add").addEventListener("click", () => $("project-file").click());
$("project-file").addEventListener("change", () => {
  const file = $("project-file").files[0];
  if (file) addProject(file);
  $("project-file").value = "";
});
$("project-remove").addEventListener("click", () => { myProject = null; showProject(); });
for (const chip of document.querySelectorAll("[data-ask]")) {
  chip.addEventListener("click", () => {
    const kind = chip.dataset.ask;
    if (kind === "broken") {
      $("helper-input").value = "My code isn't working. Here's what happens: ";
      $("helper-input").focus();
    } else if (kind === "check") {
      askHelper(myProject ? "Can you check my project for bugs?" : "How do I add my project so you can check it?");
    } else if (kind === "explain") {
      askHelper(currentGame ? `Can you explain step ${currentStep + 1} in simple words?` : "Which game should I make first?");
    } else {
      askHelper("Give me one fun idea to make this game cooler, and the blocks to do it.");
    }
  });
}
showProject();

// Ask your own Blip server (it asks Groq). Works like Claude's "sample":
// takes the chat, returns { text }, and fails with { code }.
function serverSample(input, { signal, onText } = {}) {
  return fetch(BLIP_SERVER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: input }),
    signal,
  }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.text) throw { code: data.error || "upstream_error" };
    if (onText) onText({ text: data.text });
    return { text: data.text };
  }, (e) => {
    throw { code: e && e.name === "AbortError" ? "cancelled" : "offline" };
  });
}
helperErrors.offline = "Blip's server didn't answer. Check your internet, or the server address in helper-config.js.";
helperErrors.not_allowed = "Blip's server doesn't allow this website yet. Add its address to ALLOWED_ORIGINS in worker/wrangler.toml.";

// Connect: Claude inside the artifact, otherwise your Blip server.
// The buttons always show; if neither is there, Blip says so.
(async () => {
  helperSample = null;
  setHelperStatus("Connecting to Blip…");
  helperSample = window.claude ? await window.claude.use("sample") : null;
  const serverUrl = typeof BLIP_SERVER_URL === "string" ? BLIP_SERVER_URL.trim() : "";
  if (!helperSample && serverUrl) helperSample = serverSample;
  setHelperStatus(helperSample ? "" :
    "Blip isn't connected here yet. On claude.ai or in the Claude app it uses Claude. On your own website, set up Blip's server (see worker/README.md).");
})();
